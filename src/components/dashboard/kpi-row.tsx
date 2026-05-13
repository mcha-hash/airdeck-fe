"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck,
  Plane,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { useReservationList } from "@/services/reservation";
import { useAircraftList, type Aircraft } from "@/services/aircraft";
import { useCrewList, type Crew } from "@/services/crew";
import { useAllClearances, type Clearance } from "@/services/heliport";
import { DashboardKpiCard } from "./dashboard-kpi-card";
import { localTimeToMinutes, nowMinutesInTz, todayInTz } from "./_constants";

type LangMap = { ko: string; en: string };

const LABEL = {
  todayProgress: { ko: "오늘 운항 진행", en: "Today Progress" } satisfies LangMap,
  nextEtd: { ko: "다음 출발", en: "Next ETD" } satisfies LangMap,
  fleet: { ko: "항공기 가용", en: "Fleet Available" } satisfies LangMap,
  reservations: {
    ko: "활성 예약",
    en: "Active Reservations",
  } satisfies LangMap,
  aircraftExpiry: {
    ko: "기체 만료 임박",
    en: "Aircraft Expiry",
  } satisfies LangMap,
  crewExpiry: {
    ko: "면허·신검 만료 임박",
    en: "Crew Cert Expiry",
  } satisfies LangMap,
  clearanceExpiry: {
    ko: "Clearance 만료 임박",
    en: "Clearance Expiry",
  } satisfies LangMap,
  todayTip:           { ko: "오늘 운항 일정으로 이동", en: "Go to today's schedule" } satisfies LangMap,
  nextEtdTip:         { ko: "다음 출발 스케줄 열기",    en: "Open next departure" } satisfies LangMap,
  fleetTip:           { ko: "기체 관리로 이동",         en: "Go to fleet" } satisfies LangMap,
  reservationsTip:    { ko: "예약 목록으로 이동",       en: "Go to reservations" } satisfies LangMap,
  aircraftExpiryTip:  { ko: "만료 임박 기체 보기",      en: "Show expiring aircraft" } satisfies LangMap,
  crewExpiryTip:      { ko: "만료 임박 면허·신검 보기", en: "Show expiring crew certs" } satisfies LangMap,
  clearanceExpiryTip: { ko: "만료 임박 Clearance 보기", en: "Show expiring clearances" } satisfies LangMap,
  crewTip:            { ko: "승무원 관리로 이동",       en: "Go to crew" } satisfies LangMap,
  clearanceTip:       { ko: "헬리포트 관리로 이동",     en: "Go to heliports" } satisfies LangMap,
};

const SCHEDULE_TODO = new Set(["PENDING", "PLANNED", "CONFIRMED"]);

const EXPIRY_WARN_DAYS = 30;
const EXPIRY_CRITICAL_DAYS = 7;
const NEXT_ETD_WARN_MIN = 60;
const NEXT_ETD_CRITICAL_MIN = 10;

function useNowMinutes(): number {
  const [now, setNow] = useState<number>(() => nowMinutesInTz());
  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMinutesInTz()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

interface NextEtdResult {
  schedule: Schedule;
  etdMin: number;
  etdLabel: string;
}

function findNextEtd(list: Schedule[], nowMin: number): NextEtdResult | null {
  let best: NextEtdResult | null = null;
  for (const s of list) {
    const status = (s.status ?? "").toUpperCase();
    if (!SCHEDULE_TODO.has(status)) continue;
    const etdMin = localTimeToMinutes(s.etd);
    if (etdMin === undefined) continue;
    if (etdMin < nowMin) continue; // 이미 지난 ETD 는 제외
    if (best === null || etdMin < best.etdMin) {
      best = {
        schedule: s,
        etdMin,
        etdLabel: (s.etd ?? "").slice(0, 5),
      };
    }
  }
  return best;
}

interface ExpiryItem {
  registrationNo: string;
  daysLeft: number;
  reason: "registration" | "insurance";
}

function daysUntil(dateStr: string | undefined, today: Date): number | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const diffMs = d.getTime() - today.getTime();
  return Math.floor(diffMs / 86_400_000);
}

function findExpiringAircraft(list: Aircraft[]): ExpiryItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const items: ExpiryItem[] = [];
  for (const a of list) {
    if (!a.registrationNo) continue;
    const regLeft = daysUntil(a.registrationExpiry, today);
    const insLeft = daysUntil(a.insuranceExpiry, today);
    // 두 만료 중 가장 임박한 것을 대표값으로
    let pick: ExpiryItem | null = null;
    if (regLeft !== null && regLeft <= EXPIRY_WARN_DAYS && regLeft >= 0) {
      pick = {
        registrationNo: a.registrationNo,
        daysLeft: regLeft,
        reason: "registration",
      };
    }
    if (insLeft !== null && insLeft <= EXPIRY_WARN_DAYS && insLeft >= 0) {
      if (!pick || insLeft < pick.daysLeft) {
        pick = {
          registrationNo: a.registrationNo,
          daysLeft: insLeft,
          reason: "insurance",
        };
      }
    }
    if (pick) items.push(pick);
  }
  items.sort((x, y) => x.daysLeft - y.daysLeft);
  return items;
}

interface CrewExpiryItem {
  employeeNo: string;
  crewName: string;
  daysLeft: number;
  reason: "license" | "medical";
}

// crew 면허·신검 중 더 임박한 만료를 대표값으로 1 entry/crew 집계.
function findExpiringCrew(list: Crew[]): CrewExpiryItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out: CrewExpiryItem[] = [];
  for (const c of list) {
    if (!c.employeeNo) continue;
    const lic = daysUntil(c.licenseExpiry, today);
    const med = daysUntil(c.medicalExpiry, today);
    let pick: CrewExpiryItem | null = null;
    if (lic !== null && lic >= 0 && lic <= EXPIRY_WARN_DAYS) {
      pick = {
        employeeNo: c.employeeNo,
        crewName: c.crewName ?? c.employeeNo,
        daysLeft: lic,
        reason: "license",
      };
    }
    if (med !== null && med >= 0 && med <= EXPIRY_WARN_DAYS) {
      if (!pick || med < pick.daysLeft) {
        pick = {
          employeeNo: c.employeeNo,
          crewName: c.crewName ?? c.employeeNo,
          daysLeft: med,
          reason: "medical",
        };
      }
    }
    if (pick) out.push(pick);
  }
  out.sort((x, y) => x.daysLeft - y.daysLeft);
  return out;
}

interface ClearanceExpiryItem {
  clearanceId: string;
  heliportId: string;
  clearanceType: string;
  daysLeft: number;
}

// clearance 는 1 entry 단위로 집계 (heliport·type 별 row).
function findExpiringClearance(list: Clearance[]): ClearanceExpiryItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out: ClearanceExpiryItem[] = [];
  for (const c of list) {
    if (!c.id || !c.heliportId) continue;
    const left = daysUntil(c.validTo, today);
    if (left === null || left < 0 || left > EXPIRY_WARN_DAYS) continue;
    out.push({
      clearanceId: c.id,
      heliportId: c.heliportId,
      clearanceType: c.clearanceType ?? "-",
      daysLeft: left,
    });
  }
  out.sort((x, y) => x.daysLeft - y.daysLeft);
  return out;
}

function bucketize(daysList: number[]): {
  total: number;
  critical: number;
  warn: number;
} {
  let critical = 0;
  let warn = 0;
  for (const d of daysList) {
    if (d <= EXPIRY_CRITICAL_DAYS) critical += 1;
    else warn += 1;
  }
  return { total: daysList.length, critical, warn };
}

export function KpiRow() {
  const { t } = useLanguage();
  const today = todayInTz();
  const nowMin = useNowMinutes();

  const scheduleQuery = useScheduleList({ startDate: today, endDate: today });
  const reservationQuery = useReservationList({});
  const aircraftQuery = useAircraftList({});
  const crewQuery = useCrewList({});
  const clearancesQuery = useAllClearances();

  const scheduleList = scheduleQuery.data ?? [];
  let _inFlight = 0;
  let _finished = 0;
  let _canceled = 0;
  let _remaining = 0;
  for (const s of scheduleList) {
    const status = (s.status ?? "").toUpperCase();
    if (status === "IN_FLIGHT") _inFlight += 1;
    else if (status === "FINISHED") _finished += 1;
    else if (status === "CANCELED") _canceled += 1;
    else if (SCHEDULE_TODO.has(status)) _remaining += 1;
  }
  const scheduleStats = {
    total: scheduleList.length,
    processed: _finished + _canceled,
    finished: _finished,
    canceled: _canceled,
    inFlight: _inFlight,
    remaining: _remaining,
  };

  const nextEtd = findNextEtd(scheduleList, nowMin);

  const reservationList = reservationQuery.data ?? [];
  let _draft = 0;
  let _confirmed = 0;
  let _executing = 0;
  for (const r of reservationList) {
    const status = (r.status ?? "").toUpperCase();
    if (status === "DRAFT") _draft += 1;
    else if (status === "CONFIRMED") _confirmed += 1;
    else if (status === "EXECUTING") _executing += 1;
  }
  const reservationStats = { draft: _draft, confirmed: _confirmed, executing: _executing, active: _draft + _confirmed + _executing };

  const aircraftList = aircraftQuery.data ?? [];
  let _available = 0;
  let _acInFlight = 0;
  let _maint = 0;
  let _grounded = 0;
  let _other = 0;
  for (const a of aircraftList) {
    const status = (a.status ?? "").toUpperCase();
    if (status === "AVAILABLE") _available += 1;
    else if (status === "IN_FLIGHT") _acInFlight += 1;
    else if (status === "MAINTENANCE") _maint += 1;
    else if (status === "GROUNDED") _grounded += 1;
    else _other += 1;
  }
  const aircraftStats = { available: _available, inFlight: _acInFlight, maint: _maint, grounded: _grounded, other: _other, total: aircraftList.length };

  const _aircraftExpiryItems = findExpiringAircraft(aircraftQuery.data ?? []);
  const aircraftExpiry = { items: _aircraftExpiryItems, ...bucketize(_aircraftExpiryItems.map((i) => i.daysLeft)) };

  const _crewExpiryItems = findExpiringCrew(crewQuery.data ?? []);
  const crewExpiry = { items: _crewExpiryItems, ...bucketize(_crewExpiryItems.map((i) => i.daysLeft)) };

  const _clearanceExpiryItems = findExpiringClearance(clearancesQuery.data ?? []);
  const clearanceExpiry = { items: _clearanceExpiryItems, ...bucketize(_clearanceExpiryItems.map((i) => i.daysLeft)) };

  // ─── Tint 결정 ───
  const todayTint =
    scheduleStats.total === 0
      ? "default"
      : scheduleStats.processed === scheduleStats.total
      ? "success"
      : "default";

  const nextEtdTint = (() => {
    if (!nextEtd) return "default" as const;
    const mins = nextEtd.etdMin - nowMin;
    if (mins <= NEXT_ETD_CRITICAL_MIN) return "destructive";
    if (mins <= NEXT_ETD_WARN_MIN) return "warning";
    return "default";
  })();

  const fleetTint = (() => {
    if (aircraftStats.total === 0) return "default" as const;
    if (aircraftStats.available === 0) return "destructive";
    if (aircraftStats.available <= aircraftStats.total / 2) return "warning";
    return "default";
  })();

  // 만료 임박 KPI 3종 공통 tint 규칙 — critical 1+ → destructive, warn 1+ → warning,
  // 데이터셋 자체가 비어있으면 default, 데이터는 있는데 만료 임박 0 → success.
  const tintForExpiry = (
    bucket: { total: number; critical: number; warn: number },
    sourceTotal: number
  ) =>
    bucket.critical > 0
      ? ("destructive" as const)
      : bucket.warn > 0
      ? ("warning" as const)
      : sourceTotal > 0
      ? ("success" as const)
      : ("default" as const);

  const aircraftExpiryTint = tintForExpiry(aircraftExpiry, aircraftStats.total);
  const crewExpiryTint = tintForExpiry(crewExpiry, crewQuery.data?.length ?? 0);
  const clearanceExpiryTint = tintForExpiry(
    clearanceExpiry,
    clearancesQuery.data?.length ?? 0
  );

  // ─── Hint 문자열 ───
  const todayHint = (lang: "ko" | "en"): string =>
    scheduleStats.total === 0
      ? lang === "ko"
        ? "운항 없음"
        : "No flights"
      : lang === "ko"
      ? `진행 ${scheduleStats.inFlight} · 남은 ${scheduleStats.remaining}`
      : `In-flight ${scheduleStats.inFlight} · Remaining ${scheduleStats.remaining}`;

  const nextEtdHint = (lang: "ko" | "en"): string => {
    if (!nextEtd) return lang === "ko" ? "예정 운항 없음" : "No upcoming";
    const mins = nextEtd.etdMin - nowMin;
    const reg = nextEtd.schedule.aircraftId ?? "—";
    const arr = nextEtd.schedule.arrivalHeliportId ?? "—";
    const inMins =
      lang === "ko" ? `${mins}분 후` : `in ${mins}m`;
    return `${reg} → ${arr} · ${inMins}`;
  };

  const fleetHint = (lang: "ko" | "en"): string => {
    if (aircraftStats.total === 0) {
      return lang === "ko" ? "데이터 없음" : "No data";
    }
    const parts: string[] = [];
    if (lang === "ko") {
      if (aircraftStats.inFlight > 0) parts.push(`운항 ${aircraftStats.inFlight}`);
      if (aircraftStats.maint > 0) parts.push(`정비 ${aircraftStats.maint}`);
      if (aircraftStats.grounded > 0) parts.push(`정지 ${aircraftStats.grounded}`);
      if (aircraftStats.other > 0) parts.push(`기타 ${aircraftStats.other}`);
    } else {
      if (aircraftStats.inFlight > 0) parts.push(`IN-FLIGHT ${aircraftStats.inFlight}`);
      if (aircraftStats.maint > 0) parts.push(`MAINT ${aircraftStats.maint}`);
      if (aircraftStats.grounded > 0) parts.push(`GROUNDED ${aircraftStats.grounded}`);
      if (aircraftStats.other > 0) parts.push(`OTHER ${aircraftStats.other}`);
    }
    if (parts.length === 0) {
      return lang === "ko" ? "전 기체 가용" : "All available";
    }
    return parts.join(" · ");
  };

  const reservationHint = (lang: "ko" | "en"): string =>
    reservationStats.active === 0
      ? lang === "ko"
        ? "활성 예약 없음"
        : "No active reservations"
      : lang === "ko"
      ? `초안 ${reservationStats.draft} · 확정 ${reservationStats.confirmed} · 진행 ${reservationStats.executing}`
      : `Draft ${reservationStats.draft} · Confirmed ${reservationStats.confirmed} · Executing ${reservationStats.executing}`;

  // 3종 공통 hint — 카드별 sourceTotal 만 다르므로 factory 로 단일화.
  const expiryHint = (
    bucket: { total: number; critical: number; warn: number },
    sourceTotal: number
  ) => (lang: "ko" | "en"): string => {
    if (sourceTotal === 0) return lang === "ko" ? "데이터 없음" : "No data";
    if (bucket.total === 0) {
      return lang === "ko" ? "30일 내 만료 없음" : "None expiring in 30d";
    }
    return lang === "ko"
      ? `7일 ${bucket.critical} · 30일 ${bucket.warn}`
      : `7d ${bucket.critical} · 30d ${bucket.warn}`;
  };

  const aircraftExpiryHint = expiryHint(aircraftExpiry, aircraftStats.total);
  const crewExpiryHint = expiryHint(crewExpiry, crewQuery.data?.length ?? 0);
  const clearanceExpiryHint = expiryHint(
    clearanceExpiry,
    clearancesQuery.data?.length ?? 0
  );

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7"
      data-testid="dashboard-kpi-row"
    >
      <DashboardKpiCard
        testId="kpi-today-progress"
        icon={<CheckCircle2 className="h-3 w-3" />}
        label={LABEL.todayProgress}
        value={`${scheduleStats.processed}/${scheduleStats.total}`}
        hint={{ ko: todayHint("ko"), en: todayHint("en") }}
        tint={todayTint}
        href="/schedule"
        loading={scheduleQuery.isLoading}
        error={scheduleQuery.isError}
        tooltip={LABEL.todayTip}
      />

      <DashboardKpiCard
        testId="kpi-next-etd"
        icon={<Clock className="h-3 w-3" />}
        label={LABEL.nextEtd}
        value={nextEtd ? nextEtd.etdLabel : "—"}
        hint={{ ko: nextEtdHint("ko"), en: nextEtdHint("en") }}
        tint={nextEtdTint}
        badge={
          nextEtd && nextEtdTint === "destructive" ? (
            <Badge
              variant="outline"
              className="border-red-500/20 bg-red-500/10 text-xs text-red-600 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
            >
              SOON
            </Badge>
          ) : undefined
        }
        // nextEtd 가 없을 때(예정 운항 없음) 는 클릭 불가 — href·tooltip 모두 부여 안 함.
        href={nextEtd?.schedule.id ? `/schedule?id=${nextEtd.schedule.id}` : undefined}
        loading={scheduleQuery.isLoading}
        error={scheduleQuery.isError}
        tooltip={nextEtd ? LABEL.nextEtdTip : undefined}
      />

      <DashboardKpiCard
        testId="kpi-fleet"
        icon={<Plane className="h-3 w-3" />}
        label={LABEL.fleet}
        value={`${aircraftStats.available}/${aircraftStats.total}`}
        hint={{ ko: fleetHint("ko"), en: fleetHint("en") }}
        tint={fleetTint}
        href="/resource/fleet"
        loading={aircraftQuery.isLoading}
        error={aircraftQuery.isError}
        tooltip={LABEL.fleetTip}
      />

      <DashboardKpiCard
        testId="kpi-reservations"
        icon={<ClipboardList className="h-3 w-3" />}
        label={LABEL.reservations}
        value={reservationStats.active}
        hint={{ ko: reservationHint("ko"), en: reservationHint("en") }}
        href="/charter-reservation"
        loading={reservationQuery.isLoading}
        error={reservationQuery.isError}
        tooltip={LABEL.reservationsTip}
      />

      {aircraftExpiry.total === 0 ? (
        <DashboardKpiCard
          testId="kpi-aircraft-expiry"
          icon={<AlertTriangle className="h-3 w-3" />}
          label={LABEL.aircraftExpiry}
          value={aircraftExpiry.total}
          hint={{ ko: aircraftExpiryHint("ko"), en: aircraftExpiryHint("en") }}
          tint={aircraftExpiryTint}
          href="/resource/fleet"
          loading={aircraftQuery.isLoading}
          error={aircraftQuery.isError}
          tooltip={LABEL.fleetTip}
        />
      ) : (
        <Popover>
          <Tooltip>
            <PopoverTrigger asChild>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="block h-full w-full text-left"
                >
                  <DashboardKpiCard
                    testId="kpi-aircraft-expiry"
                    icon={<AlertTriangle className="h-3 w-3" />}
                    label={LABEL.aircraftExpiry}
                    value={aircraftExpiry.total}
                    hint={{
                      ko: aircraftExpiryHint("ko"),
                      en: aircraftExpiryHint("en"),
                    }}
                    tint={aircraftExpiryTint}
                    interactive
                    loading={aircraftQuery.isLoading}
                    error={aircraftQuery.isError}
                  />
                </button>
              </TooltipTrigger>
            </PopoverTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p className="font-semibold">{t(LABEL.aircraftExpiryTip)}</p>
            </TooltipContent>
          </Tooltip>
          <PopoverContent
            align="start"
            className="w-64 p-0 z-30 bg-background/90"
            data-testid="kpi-aircraft-expiry-popover"
          >
            <AircraftExpiryList items={aircraftExpiry.items} />
          </PopoverContent>
        </Popover>
      )}

      {crewExpiry.total === 0 ? (
        <DashboardKpiCard
          testId="kpi-crew-expiry"
          icon={<BadgeCheck className="h-3 w-3" />}
          label={LABEL.crewExpiry}
          value={crewExpiry.total}
          hint={{ ko: crewExpiryHint("ko"), en: crewExpiryHint("en") }}
          tint={crewExpiryTint}
          href="/resource/crew"
          loading={crewQuery.isLoading}
          error={crewQuery.isError}
          tooltip={LABEL.crewTip}
        />
      ) : (
        <Popover>
          <Tooltip>
            <PopoverTrigger asChild>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="block h-full w-full text-left"
                >
                  <DashboardKpiCard
                    testId="kpi-crew-expiry"
                    icon={<BadgeCheck className="h-3 w-3" />}
                    label={LABEL.crewExpiry}
                    value={crewExpiry.total}
                    hint={{ ko: crewExpiryHint("ko"), en: crewExpiryHint("en") }}
                    tint={crewExpiryTint}
                    interactive
                    loading={crewQuery.isLoading}
                    error={crewQuery.isError}
                  />
                </button>
              </TooltipTrigger>
            </PopoverTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p className="font-semibold">{t(LABEL.crewExpiryTip)}</p>
            </TooltipContent>
          </Tooltip>
          <PopoverContent
            align="start"
            className="w-64 p-0 z-30 bg-background/90"
            data-testid="kpi-crew-expiry-popover"
          >
            <CrewExpiryList items={crewExpiry.items} />
          </PopoverContent>
        </Popover>
      )}

      {clearanceExpiry.total === 0 ? (
        <DashboardKpiCard
          testId="kpi-clearance-expiry"
          icon={<FileCheck className="h-3 w-3" />}
          label={LABEL.clearanceExpiry}
          value={clearanceExpiry.total}
          hint={{
            ko: clearanceExpiryHint("ko"),
            en: clearanceExpiryHint("en"),
          }}
          tint={clearanceExpiryTint}
          href="/resource/heliports"
          loading={clearancesQuery.isLoading}
          error={clearancesQuery.isError}
          tooltip={LABEL.clearanceTip}
        />
      ) : (
        <Popover>
          <Tooltip>
            <PopoverTrigger asChild>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="block h-full w-full text-left"
                >
                  <DashboardKpiCard
                    testId="kpi-clearance-expiry"
                    icon={<FileCheck className="h-3 w-3" />}
                    label={LABEL.clearanceExpiry}
                    value={clearanceExpiry.total}
                    hint={{
                      ko: clearanceExpiryHint("ko"),
                      en: clearanceExpiryHint("en"),
                    }}
                    tint={clearanceExpiryTint}
                    interactive
                    loading={clearancesQuery.isLoading}
                    error={clearancesQuery.isError}
                  />
                </button>
              </TooltipTrigger>
            </PopoverTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p className="font-semibold">{t(LABEL.clearanceExpiryTip)}</p>
            </TooltipContent>
          </Tooltip>
          <PopoverContent
            align="start"
            className="w-64 p-0 z-30 bg-background/90"
            data-testid="kpi-clearance-expiry-popover"
          >
            <ClearanceExpiryList items={clearanceExpiry.items} />
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────
// Popover content lists — KPI 카드 클릭 시 만료 임박 항목 floating list 노출,
// 항목 클릭 시 도메인 페이지로 ?id=<naturalKey> 이동해 자동 선택.

function daysLeftBadgeClass(daysLeft: number): string {
  return daysLeft <= EXPIRY_CRITICAL_DAYS
    ? "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
    : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30";
}

function ExpiryListEmpty({ message }: { message: string }) {
  return (
    <div className="px-4 py-6 text-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}

function AircraftExpiryList({ items }: { items: ExpiryItem[] }) {
  const { t } = useLanguage();
  if (items.length === 0) {
    return (
      <ExpiryListEmpty
        message={t({ ko: "30일 내 만료 없음", en: "None expiring in 30d" })}
      />
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-xs font-semibold">
          {t({ ko: "기체 만료 임박", en: "Aircraft Expiring Soon" })}
        </span>
        <span className="text-xs text-muted-foreground">{items.length}</span>
      </div>
      <ScrollArea className="max-h-72">
        <ul className="divide-y">
          {items.map((a) => (
            <li key={`${a.registrationNo}-${a.reason}`}>
              <Link
                href={`/resource/fleet?id=${encodeURIComponent(a.registrationNo)}`}
                className="flex items-center gap-2 px-3 py-2 transition-colors hover:bg-muted/60"
                data-testid={`kpi-aircraft-expiry-item-${a.registrationNo}`}
              >
                <span className="flex-1 truncate font-mono text-sm font-medium">
                  {a.registrationNo}
                </span>
                <span className="text-xs text-muted-foreground capitalize">
                  {a.reason}
                </span>
                <Badge
                  variant="outline"
                  className={cn("h-5 text-xs", daysLeftBadgeClass(a.daysLeft))}
                >
                  {a.daysLeft}d
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}

function CrewExpiryList({ items }: { items: CrewExpiryItem[] }) {
  const { t } = useLanguage();
  if (items.length === 0) {
    return (
      <ExpiryListEmpty
        message={t({ ko: "30일 내 만료 없음", en: "None expiring in 30d" })}
      />
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-xs font-semibold">
          {t({ ko: "면허·신검 만료 임박", en: "Crew Cert Expiring Soon" })}
        </span>
        <span className="text-xs text-muted-foreground">{items.length}</span>
      </div>
      <ScrollArea className="max-h-72">
        <ul className="divide-y">
          {items.map((c) => (
            <li key={`${c.employeeNo}-${c.reason}`}>
              <Link
                href={`/resource/crew?id=${encodeURIComponent(c.employeeNo)}`}
                className="flex items-center gap-2 px-3 py-2 transition-colors hover:bg-muted/60"
                data-testid={`kpi-crew-expiry-item-${c.employeeNo}`}
              >
                <span className="flex-1 truncate text-sm font-medium">
                  {c.crewName}
                </span>
                <span className="text-xs text-muted-foreground capitalize">
                  {c.reason}
                </span>
                <Badge
                  variant="outline"
                  className={cn("h-5 text-xs", daysLeftBadgeClass(c.daysLeft))}
                >
                  {c.daysLeft}d
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}

function ClearanceExpiryList({ items }: { items: ClearanceExpiryItem[] }) {
  const { t } = useLanguage();
  if (items.length === 0) {
    return (
      <ExpiryListEmpty
        message={t({ ko: "30일 내 만료 없음", en: "None expiring in 30d" })}
      />
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-xs font-semibold">
          {t({ ko: "Clearance 만료 임박", en: "Clearance Expiring Soon" })}
        </span>
        <span className="text-xs text-muted-foreground">{items.length}</span>
      </div>
      <ScrollArea className="max-h-72">
        <ul className="divide-y">
          {items.map((c) => (
            <li key={c.clearanceId}>
              <Link
                href={`/resource/heliports?id=${encodeURIComponent(c.heliportId)}`}
                className="flex items-center gap-2 px-3 py-2 transition-colors hover:bg-muted/60"
                data-testid={`kpi-clearance-expiry-item-${c.clearanceId}`}
              >
                <span className="flex-1 truncate font-mono text-sm font-medium">
                  {c.heliportId}
                </span>
                <span className="text-xs text-muted-foreground">
                  {c.clearanceType}
                </span>
                <Badge
                  variant="outline"
                  className={cn("h-5 text-xs", daysLeftBadgeClass(c.daysLeft))}
                >
                  {c.daysLeft}d
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}
