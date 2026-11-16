"use client";

import * as React from "react";
import Link from "@/components/common/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { useNow } from "@/hooks/use-now";
import { useScheduleList } from "@/services/schedule";
import { useAircraftList } from "@/services/aircraft";
import { useCrewList } from "@/services/crew";
import { useAllClearances, useHeliportList } from "@/services/heliport";
import { useOpsClearanceList } from "@/services/ops-clearance";
import { useMilitaryPermitList } from "@/services/military-permit";
import { useSettings } from "@/services/settings";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import {
  isDepartureOverdue,
  isArrivalOverdue,
  isConfirmationOverdue,
} from "@/lib/schedule-delay";
import {
  EXPIRY_CRITICAL_DAYS,
  findExpiringAircraft,
  findExpiringCrew,
  findExpiringClearance,
  findExpiringOpsClearance,
  findExpiringMilitaryPermit,
  resolveClearanceAlertDays,
} from "./expiry-helpers";
import { todayInTz } from "./_constants";

type LangMap = { ko: string; en: string };
type Severity = "critical" | "warn";

interface ActionItem {
  id: string;
  severity: Severity;
  label: LangMap;
  chips?: LangMap[];
  href: string;
}

const TITLE: LangMap = { ko: "조치 필요", en: "Action Required" };
const EMPTY_LABEL: LangMap = {
  ko: "조치 필요 없음",
  en: "No action required",
};

// 준비 미비 체크 — CONFIRMED 스케줄에서 누락 항목 묶음
function missingItems(s: {
  crew?: { role?: string | null }[] | null;
  fplId?: string | null;
  wbId?: string | null;
  briefingSheetId?: string | null;
}): LangMap[] {
  const missing: LangMap[] = [];
  const hasPic =
    Array.isArray(s.crew) &&
    s.crew.some(
      (c) => (c.role ?? "").toUpperCase() === "C"
    );
  if (!hasPic) missing.push({ ko: "기장", en: "PIC" });
  if (!s.fplId) missing.push({ ko: "FPL", en: "FPL" });
  if (!s.wbId) missing.push({ ko: "W&B", en: "W&B" });
  if (!s.briefingSheetId)
    missing.push({ ko: "브리핑", en: "Briefing" });
  return missing;
}

export function ActionRequiredPanel() {
  const { t } = useLanguage();
  const today = todayInTz();
  const now = useNow(60_000);

  // 미확정 임박 경고는 D-2(48h) 까지 미리 잡아야 하므로 조회 범위를 오늘+2일로 넓힌다.
  const endDate = format(addDays(parseISO(today), 2), "yyyy-MM-dd");
  const scheduleQuery = useScheduleList({ startDate: today, endDate });
  const aircraftQuery = useAircraftList({});
  const crewQuery = useCrewList({});
  const clearancesQuery = useAllClearances();
  const heliportQuery = useHeliportList({});
  const opsClearanceQuery = useOpsClearanceList({});
  const militaryPermitQuery = useMilitaryPermitList({});
  const settingsQuery = useSettings("SERVER", { skipErrorToast: true });

  const heliportNameById: Record<string, string> = {};
  for (const h of heliportQuery.data ?? []) {
    if (h.heliportCode && h.heliportName) {
      heliportNameById[h.heliportCode] = h.heliportName;
    }
  }
  const clearanceAlertSetting = settingsQuery.data?.find(
    (s) => s.settingKey === "clearanceAlertDays"
  );
  const { warnDays: clearanceWarnDays, criticalDays: clearanceCriticalDays } =
    resolveClearanceAlertDays(clearanceAlertSetting?.settingValue);

  const schedules = scheduleQuery.data ?? [];
  // 출발/도착 미기록·준비 미비 경고는 기존대로 "오늘" 스케줄만 대상으로 한다.
  const todaySchedules = schedules.filter(
    (s) => (s.flightDate ?? today) === today
  );
  const items: ActionItem[] = [];

  // ── 출발 미기록 (critical) ──────────────────────────────────────────────
  for (const s of todaySchedules) {
    if (!isDepartureOverdue(s, now)) continue;
    items.push({
      id: `dep-overdue-${s.id ?? s.scheduleNo}`,
      severity: "critical",
      label: {
        ko: `ATD 미기록 · ${s.scheduleNo ?? "—"} ${s.callsign ?? ""}`.trimEnd(),
        en: `ATD missing · ${s.scheduleNo ?? "—"} ${s.callsign ?? ""}`.trimEnd(),
      },
      href: `/schedule?id=${s.id}&date=${s.flightDate ?? today}`,
    });
  }

  // ── 도착 미기록 (critical) ──────────────────────────────────────────────
  for (const s of todaySchedules) {
    if (!isArrivalOverdue(s, now)) continue;
    items.push({
      id: `arr-overdue-${s.id ?? s.scheduleNo}`,
      severity: "critical",
      label: {
        ko: `ATA 미기록 · ${s.scheduleNo ?? "—"} ${s.callsign ?? ""}`.trimEnd(),
        en: `ATA missing · ${s.scheduleNo ?? "—"} ${s.callsign ?? ""}`.trimEnd(),
      },
      href: `/schedule?id=${s.id}&date=${s.flightDate ?? today}`,
    });
  }

  // ── 확정 준비 미비 (warn) ──────────────────────────────────────────────
  for (const s of todaySchedules) {
    if ((s.status ?? "").toUpperCase() !== "CONFIRMED") continue;
    const missing = missingItems(s);
    if (missing.length === 0) continue;
    const chipKo = missing.map((m) => m.ko).join("·");
    const chipEn = missing.map((m) => m.en).join("·");
    items.push({
      id: `readiness-${s.id ?? s.scheduleNo}`,
      severity: "warn",
      label: {
        ko: `준비 미비(${chipKo}) · ${s.scheduleNo ?? "—"}`,
        en: `Not ready(${chipEn}) · ${s.scheduleNo ?? "—"}`,
      },
      href: `/schedule?id=${s.id}&date=${s.flightDate ?? today}`,
    });
  }

  // ── 미확정 임박 (D-0 critical / D-1·D-2 warn) ─────────────────────────────
  for (const s of schedules) {
    if (!isConfirmationOverdue(s, now)) continue;
    const dDays = s.flightDate
      ? Math.max(
          0,
          differenceInCalendarDays(parseISO(s.flightDate), parseISO(today))
        )
      : 0;
    items.push({
      id: `unconfirmed-${s.id ?? s.scheduleNo}`,
      severity: dDays === 0 ? "critical" : "warn",
      label: {
        ko: `미확정 임박 · ${s.scheduleNo ?? "—"} ${s.callsign ?? ""}`.trimEnd(),
        en: `Not confirmed · ${s.scheduleNo ?? "—"} ${s.callsign ?? ""}`.trimEnd(),
      },
      chips: [{ ko: `D-${dDays}`, en: `D-${dDays}` }],
      href: `/schedule?id=${s.id}&date=${s.flightDate ?? today}`,
    });
  }

  // ── 만료 임박 (≤7일 critical, ≤30일 warn) ─────────────────────────────
  const expiringAircraft = findExpiringAircraft(aircraftQuery.data ?? []);
  for (const a of expiringAircraft) {
    const reasonKo = a.reason === "registration" ? "등록 만료" : "보험 만료";
    const reasonEn =
      a.reason === "registration" ? "Registration" : "Insurance";
    items.push({
      id: `ac-expiry-${a.registrationNo}-${a.reason}`,
      severity: a.daysLeft <= EXPIRY_CRITICAL_DAYS ? "critical" : "warn",
      label: {
        ko: `기체 ${reasonKo} · ${a.registrationNo}`,
        en: `Aircraft ${reasonEn} · ${a.registrationNo}`,
      },
      chips: [{ ko: `D-${a.daysLeft}`, en: `D-${a.daysLeft}` }],
      href: `/resource/fleet?id=${encodeURIComponent(a.registrationNo)}`,
    });
  }

  const expiringCrew = findExpiringCrew(crewQuery.data ?? []);
  for (const c of expiringCrew) {
    const reasonKo = c.reason === "license" ? "면허 만료" : "신검 만료";
    const reasonEn = c.reason === "license" ? "License" : "Medical";
    items.push({
      id: `crew-expiry-${c.employeeNo}-${c.reason}`,
      severity: c.daysLeft <= EXPIRY_CRITICAL_DAYS ? "critical" : "warn",
      label: {
        ko: `승무원 ${reasonKo} · ${c.crewName}`,
        en: `Crew ${reasonEn} · ${c.crewName}`,
      },
      chips: [{ ko: `D-${c.daysLeft}`, en: `D-${c.daysLeft}` }],
      href: `/resource/crew?id=${encodeURIComponent(c.employeeNo)}`,
    });
  }

  // 허가류(헬리포트 허가·부정기 운항허가·군 허가) 만료 임박 — clearanceAlertDays 설정 적용.
  const expiringClearances = findExpiringClearance(
    clearancesQuery.data ?? [],
    clearanceWarnDays,
    heliportNameById
  );
  for (const cl of expiringClearances) {
    const heliportLabel = cl.heliportName ?? cl.heliportId;
    items.push({
      id: `cl-expiry-${cl.clearanceId}`,
      severity: cl.daysLeft <= clearanceCriticalDays ? "critical" : "warn",
      label: {
        ko: `헬리포트 허가 만료 · ${heliportLabel} ${cl.clearanceType}`,
        en: `Heliport Clearance · ${heliportLabel} ${cl.clearanceType}`,
      },
      chips: [{ ko: `D-${cl.daysLeft}`, en: `D-${cl.daysLeft}` }],
      href: `/resource/heliports?id=${encodeURIComponent(cl.heliportId)}`,
    });
  }

  const expiringOpsClearances = findExpiringOpsClearance(
    opsClearanceQuery.data ?? [],
    clearanceWarnDays
  );
  for (const oc of expiringOpsClearances) {
    items.push({
      id: `ops-cl-expiry-${oc.clearanceNo}`,
      severity: oc.daysLeft <= clearanceCriticalDays ? "critical" : "warn",
      label: {
        ko: `부정기 운항허가 만료 · ${oc.clearanceNo}`,
        en: `Ops Clearance · ${oc.clearanceNo}`,
      },
      chips: [{ ko: `D-${oc.daysLeft}`, en: `D-${oc.daysLeft}` }],
      href: `/resource/ops-clearances?id=${encodeURIComponent(oc.clearanceNo)}`,
    });
  }

  const expiringMilitaryPermits = findExpiringMilitaryPermit(
    militaryPermitQuery.data ?? [],
    clearanceWarnDays
  );
  for (const mp of expiringMilitaryPermits) {
    items.push({
      id: `mil-permit-expiry-${mp.permitNo}`,
      severity: mp.daysLeft <= clearanceCriticalDays ? "critical" : "warn",
      label: {
        ko: `군허가 만료 · ${mp.permitNo}`,
        en: `Military Permit · ${mp.permitNo}`,
      },
      chips: [{ ko: `D-${mp.daysLeft}`, en: `D-${mp.daysLeft}` }],
      href: `/resource/military-permits?id=${encodeURIComponent(mp.permitNo)}`,
    });
  }

  // critical → warn 정렬
  items.sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === "critical" ? -1 : 1;
  });

  const criticalCount = items.filter((i) => i.severity === "critical").length;

  return (
    <Card className="flex flex-col gap-0 overflow-hidden">
      <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
        <CardTitle className="text-sm font-semibold">
          {t(TITLE)}
        </CardTitle>
        <div className="flex items-center gap-1.5">
          {criticalCount > 0 && (
            <Badge
              variant="outline"
              className="h-5 border-destructive/20 bg-destructive/10 px-1.5 text-xs text-destructive"
            >
              {criticalCount}
            </Badge>
          )}
          {items.length > 0 && (
            <Badge
              variant="outline"
              className="h-5 px-1.5 text-xs text-muted-foreground"
            >
              {items.length}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 p-0">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 py-6 text-muted-foreground">
            <CheckCircle2 className="h-5 w-5 text-success" />
            <span className="text-xs">{t(EMPTY_LABEL)}</span>
          </div>
        ) : (
          <ScrollArea className="[&>[data-slot=scroll-area-viewport]]:max-h-64">
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <ActionRow key={item.id} item={item} />
              ))}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

function ActionRow({ item }: { item: ActionItem }) {
  const { t } = useLanguage();
  const isCritical = item.severity === "critical";

  return (
    <li>
      <Link
        href={item.href}
        className={cn(
          "flex items-center gap-2 px-4 py-2 text-xs transition-colors hover:bg-muted/50",
          isCritical ? "text-destructive" : "text-warning"
        )}
      >
        <AlertTriangle
          className={cn(
            "h-3.5 w-3.5 shrink-0",
            isCritical ? "text-destructive" : "text-warning"
          )}
        />
        <span className="flex-1 truncate">{t(item.label)}</span>
        {item.chips?.map((chip) => (
          <Badge
            key={t(chip)}
            variant="outline"
            className={cn(
              "h-4 shrink-0 px-1 text-xs",
              isCritical
                ? "border-destructive/20 bg-destructive/10 text-destructive"
                : "border-warning/20 bg-warning/10 text-warning"
            )}
          >
            {t(chip)}
          </Badge>
        ))}
        <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
