"use client";

import * as React from "react";
import type { ElementType } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  Plane,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/components/layout/language-provider";
import { useAircraftList, type Aircraft } from "@/services/aircraft";
import {
  useScheduleList,
  type Schedule,
  formatLocalTime,
} from "@/services/schedule";
import { computeDelay } from "@/lib/schedule-delay";
import {
  EXPIRY_CRITICAL_DAYS,
  EXPIRY_WARN_DAYS,
  nearestServiceDue,
  type ServiceDueKind,
} from "./expiry-helpers";
import { localTimeToMinutes, nowMinutesInTz, todayInTz } from "./_constants";

type LangMap = { ko: string; en: string };

const TITLE: LangMap = { ko: "항공기 현황", en: "Aircraft Status" };
const EMPTY: LangMap = {
  ko: "등록된 항공기가 없습니다",
  en: "No aircraft registered",
};
const ERROR: LangMap = {
  ko: "항공기 정보를 불러올 수 없습니다",
  en: "Failed to load aircraft",
};
const IDLE: LangMap = { ko: "Idle", en: "Idle" };
const NEXT_PREFIX: LangMap = { ko: "다음", en: "Next" };
const ETA_PREFIX: LangMap = { ko: "ETA", en: "ETA" };
const NO_REASON: LangMap = { ko: "사유 미입력", en: "No reason" };
const OVERDUE: LangMap = { ko: "초과", en: "overdue" };
const FLIGHTS_UNIT: LangMap = { ko: "편", en: "flt" };

// 다음 점검·만료 종류 라벨 (정비/운항정지 행 우측 배지)
const DUE_KIND_LABEL: Record<ServiceDueKind, LangMap> = {
  inspection: { ko: "점검", en: "Inspection" },
  airworthiness: { ko: "감항", en: "Airworthiness" },
  registration: { ko: "등록", en: "Registration" },
  insurance: { ko: "보험", en: "Insurance" },
};

type DueTone = "critical" | "warn" | "muted";

const DUE_TONE_CLASS: Record<DueTone, string> = {
  critical:
    "border-red-500/20 bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
  warn: "border-yellow-500/20 bg-yellow-500/10 text-yellow-600 dark:bg-yellow-500/20 dark:text-yellow-500 dark:border-yellow-500/30",
  muted: "text-muted-foreground",
};

type GroupKey =
  | "AVAILABLE"
  | "IN_FLIGHT"
  | "MAINTENANCE"
  | "GROUNDED"
  | "RETIRED";

const GROUP_META: Record<
  GroupKey,
  {
    label: LangMap;
    icon: ElementType;
    iconClass: string;
  }
> = {
  AVAILABLE: {
    label: { ko: "가용", en: "Available" },
    icon: CheckCircle2,
    iconClass: "text-green-600 dark:text-green-400",
  },
  IN_FLIGHT: {
    label: { ko: "운항 중", en: "In-Flight" },
    icon: Plane,
    iconClass: "text-blue-600 dark:text-blue-400",
  },
  MAINTENANCE: {
    label: { ko: "정비", en: "Maintenance" },
    icon: Wrench,
    iconClass: "text-yellow-600 dark:text-yellow-400",
  },
  GROUNDED: {
    label: { ko: "운항 정지", en: "Grounded" },
    icon: ShieldAlert,
    iconClass: "text-red-600 dark:text-red-400",
  },
  RETIRED: {
    label: { ko: "퇴역", en: "Retired" },
    icon: Archive,
    iconClass: "text-slate-500 dark:text-slate-400",
  },
};

const GROUP_ORDER: GroupKey[] = [
  "AVAILABLE",
  "IN_FLIGHT",
  "MAINTENANCE",
  "GROUNDED",
  "RETIRED",
];

// ── 헬퍼 (모듈 스코프) ──────────────────────────────────────────────────────

function groupKeyOf(status: string | undefined): GroupKey {
  const s = (status ?? "").toUpperCase();
  if (s === "AVAILABLE") return "AVAILABLE";
  if (s === "IN_FLIGHT") return "IN_FLIGHT";
  if (s === "MAINTENANCE") return "MAINTENANCE";
  if (s === "RETIRED") return "RETIRED";
  return "GROUNDED";
}

function schedulesForAircraft(
  reg: string | undefined,
  all: Schedule[]
): Schedule[] {
  if (!reg) return [];
  return all.filter((s) => s.aircraftId === reg);
}

function findInFlight(list: Schedule[]): Schedule | undefined {
  return list.find((s) => (s.status ?? "").toUpperCase() === "IN_FLIGHT");
}

function findNextDeparture(
  list: Schedule[],
  nowMin: number
): Schedule | undefined {
  const TODO = new Set(["PENDING", "PLANNED", "CONFIRMED"]);
  let best: { sch: Schedule; etd: number } | null = null;
  for (const s of list) {
    if (!TODO.has((s.status ?? "").toUpperCase())) continue;
    const etd = localTimeToMinutes(s.etd);
    if (etd === undefined || etd < nowMin) continue;
    if (best === null || etd < best.etd) best = { sch: s, etd };
  }
  return best?.sch;
}

function utilizationOf(list: Schedule[]): { flights: number; totalMin: number } {
  let flights = 0;
  let totalMin = 0;
  for (const s of list) {
    if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
    flights += 1;
    const etd = localTimeToMinutes(s.etd);
    const eta = localTimeToMinutes(s.eta);
    if (etd !== undefined && eta !== undefined && eta > etd) {
      totalMin += eta - etd;
    } else if (typeof s.flightTimeMinutes === "number") {
      totalMin += s.flightTimeMinutes;
    }
  }
  return { flights, totalMin };
}

function formatHM(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

// ── 컴포넌트 ────────────────────────────────────────────────────────────────

export function AircraftStatusPanel() {
  const { t } = useLanguage();
  const { data: aircrafts, isLoading, isError } = useAircraftList({});

  const today = todayInTz();
  const { data: schedulesData } = useScheduleList({
    startDate: today,
    endDate: today,
  });
  const allSchedules = schedulesData ?? [];

  const grouped: Record<GroupKey, Aircraft[]> = {
    AVAILABLE: [],
    IN_FLIGHT: [],
    MAINTENANCE: [],
    GROUNDED: [],
    RETIRED: [],
  };
  for (const ac of aircrafts ?? []) {
    grouped[groupKeyOf(ac.status)].push(ac);
  }
  for (const k of GROUP_ORDER) {
    grouped[k].sort((a, b) =>
      (a.registrationNo ?? "").localeCompare(b.registrationNo ?? "")
    );
  }

  const [nowMin, setNowMin] = React.useState<number>(() => nowMinutesInTz());
  React.useEffect(() => {
    const id = window.setInterval(() => setNowMin(nowMinutesInTz()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // 그룹별 접힘 상태 — 기본 모두 펼침. Set 에 들어있으면 접힘.
  const [collapsed, setCollapsed] = React.useState<Set<GroupKey>>(() => new Set());
  const toggleGroup = (key: GroupKey) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const liveTextFor = (ac: Aircraft, schedules: Schedule[]): string => {
    const key = groupKeyOf(ac.status);
    // 퇴역 기체는 운항·정비 정보가 무의미 — 라이브 텍스트 비움.
    if (key === "RETIRED") return "—";
    // 정비·운항정지 기체는 운항 정보 대신 사유(memo)를 노출. 복구 예정일 필드는
    // BE 에 없어 표시 불가 — 사유 + 다음 점검·만료(우측 배지)로 대체한다.
    if (key === "MAINTENANCE" || key === "GROUNDED") {
      return ac.memo?.trim() || t(NO_REASON);
    }
    if (key === "IN_FLIGHT") {
      const sch = findInFlight(schedules);
      if (!sch) return "—";
      const dep = sch.departureHeliportId ?? "?";
      const arr = sch.arrivalHeliportId ?? "?";
      const eta = (sch.eta ?? "").slice(0, 5);
      let text = `${dep}→${arr}${eta ? ` · ${t(ETA_PREFIX)} ${eta}` : ""}`;
      // BE 의 delayMinutes 가 빠져 FE 에서 etd vs atd 로 직접 계산
      const delayMin = computeDelay(
        formatLocalTime(sch.etd),
        formatLocalTime(sch.atd),
      );
      if (sch.delayYn && delayMin !== null && delayMin > 0) {
        text += ` · ⚠ +${delayMin}m`;
      }
      return text;
    }
    // AVAILABLE
    const next = findNextDeparture(schedules, nowMin);
    if (!next) return t(IDLE);
    const dep = next.departureHeliportId ?? "?";
    const arr = next.arrivalHeliportId ?? "?";
    const etd = (next.etd ?? "").slice(0, 5);
    return `${t(NEXT_PREFIX)} ${etd} ${dep}→${arr}`;
  };

  // 정비·운항정지 행 우측 배지 — 다음 점검·만료 D-day. due 정보 없으면 null.
  const dueBadgeFor = (ac: Aircraft): { text: string; tone: DueTone } | null => {
    const due = nearestServiceDue(ac);
    if (!due) return null;
    const kind = t(DUE_KIND_LABEL[due.kind]);
    const text =
      due.daysLeft < 0 ? `${kind} ${t(OVERDUE)}` : `${kind} D-${due.daysLeft}`;
    const tone: DueTone =
      due.daysLeft <= EXPIRY_CRITICAL_DAYS
        ? "critical"
        : due.daysLeft <= EXPIRY_WARN_DAYS
          ? "warn"
          : "muted";
    return { text, tone };
  };

  const utilTextFor = (schedules: Schedule[]): string => {
    const u = utilizationOf(schedules);
    if (u.flights === 0) return "—";
    const unit = t(FLIGHTS_UNIT);
    if (u.totalMin === 0) return `${u.flights}${unit}`;
    return `${u.flights}${unit} · ${formatHM(u.totalMin)}`;
  };

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden">
      <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
        <CardTitle className="text-sm font-semibold">{t(TITLE)}</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="px-4 pb-4">
            {isLoading ? (
              <div className="flex flex-col gap-2 pt-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : isError ? (
              <p className="py-4 text-center text-sm text-destructive">
                {t(ERROR)}
              </p>
            ) : (aircrafts ?? []).length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                {t(EMPTY)}
              </p>
            ) : (
              <div className="flex flex-col">
                {GROUP_ORDER.map((key) => {
                  const list = grouped[key];
                  const meta = GROUP_META[key];
                  const Icon = meta.icon;
                  const isEmpty = list.length === 0;
                  const isOpen = !collapsed.has(key);
                  return (
                    <section key={key}>
                      <button
                        type="button"
                        onClick={() => !isEmpty && toggleGroup(key)}
                        aria-expanded={isOpen}
                        aria-controls={`aircraft-group-${key}`}
                        disabled={isEmpty}
                        className={cn(
                          "flex w-full items-center justify-between px-1 pt-3 pb-1.5 first:pt-1 text-left transition-colors rounded-sm",
                          isEmpty
                            ? "cursor-default opacity-50"
                            : "hover:bg-muted/30"
                        )}
                      >
                        <span
                          className={cn(
                            "flex items-center gap-1.5 text-sm font-semibold",
                            meta.iconClass
                          )}
                        >
                          {!isEmpty && (
                            <ChevronDown
                              className={cn(
                                "h-3.5 w-3.5 shrink-0 transition-transform duration-200 text-muted-foreground",
                                !isOpen && "-rotate-90"
                              )}
                            />
                          )}
                          <Icon className="h-3.5 w-3.5" />
                          {t(meta.label)}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {list.length}
                        </span>
                      </button>
                      {/* grid-rows 0fr↔1fr 트릭으로 높이 측정 없이 부드러운 전개·접힘 */}
                      {!isEmpty && (
                      <div
                        id={`aircraft-group-${key}`}
                        className={cn(
                          "grid transition-[grid-template-rows] duration-200 ease-out",
                          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                        )}
                      >
                        <div className="overflow-hidden">
                          <ul className="flex flex-col divide-y divide-border">
                                {list.map((ac, idx) => {
                              const schs = schedulesForAircraft(
                                ac.registrationNo,
                                allSchedules
                              );
                              const href = ac.registrationNo
                                ? `/resource/fleet?id=${encodeURIComponent(ac.registrationNo)}`
                                : "/resource/fleet";
                              const isDown =
                                key === "MAINTENANCE" || key === "GROUNDED";
                              const due = isDown ? dueBadgeFor(ac) : null;
                              return (
                                <li key={ac.registrationNo ?? `${key}-${idx}`}>
                                  <Link
                                    href={href}
                                    tabIndex={isOpen ? 0 : -1}
                                    className="flex items-center gap-2 py-2 px-1 text-sm transition-colors hover:bg-muted/50"
                                  >
                                    <span className="flex min-w-0 flex-col">
                                      <span className="font-medium truncate">
                                        {ac.registrationNo ?? "—"}
                                      </span>
                                      {ac.aircraftType && (
                                        <span className="text-xs text-muted-foreground truncate">
                                          {ac.aircraftType}
                                        </span>
                                      )}
                                    </span>
                                    <span className="flex-1 truncate text-xs text-muted-foreground">
                                      {liveTextFor(ac, schs)}
                                    </span>
                                    {isDown ? (
                                      due && (
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "shrink-0 h-5 px-1.5 text-xs tabular-nums",
                                            DUE_TONE_CLASS[due.tone]
                                          )}
                                        >
                                          {due.text}
                                        </Badge>
                                      )
                                    ) : (
                                      <Badge
                                        variant="secondary"
                                        className="shrink-0 h-5 px-1.5 text-xs font-mono tabular-nums"
                                      >
                                        {utilTextFor(schs)}
                                      </Badge>
                                    )}
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
