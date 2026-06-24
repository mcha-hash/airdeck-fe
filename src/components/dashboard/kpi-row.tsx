"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck,
  Gauge,
  History,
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
import { useAircraftList } from "@/services/aircraft";
import { useCrewList, useCrewDutyLimitsSummary } from "@/services/crew";
import { useAllClearances } from "@/services/heliport";
import { DashboardKpiCard } from "./dashboard-kpi-card";
import { localTimeToMinutes, nowMinutesInTz, todayInTz } from "./_constants";
import {
  EXPIRY_CRITICAL_DAYS as _EXPIRY_CRITICAL_DAYS,
  findExpiringAircraft,
  findExpiringCrew,
  findExpiringClearance,
  bucketize,
  type AircraftExpiryItem as ExpiryItem,
  type CrewExpiryItem,
  type ClearanceExpiryItem,
} from "./expiry-helpers";
import {
  findCurrencyAttention,
  bucketCurrency,
  CURRENCY_REASON_LABEL,
  type CrewCurrencyAttentionItem,
  type CrewCurrencySummaryItem,
} from "@/lib/crew-currency";
import {
  findDutyLimitAttention,
  bucketDutyLimit,
  DUTY_LIMIT_STATUS_LABEL,
  type DutyLimitAttentionItem,
} from "@/lib/crew-duty-limit";
import { StatusBadge } from "@/components/common/status-badge";
import { CURRENCY_STATUS } from "@/lib/status";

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
  currencyAttention: {
    ko: "자격유지 주의",
    en: "Currency Attention",
  } satisfies LangMap,
  dutyLimit: {
    ko: "근무시간 한도",
    en: "Duty Limits",
  } satisfies LangMap,
  todayTip:           { ko: "오늘 운항 일정으로 이동", en: "Go to today's schedule" } satisfies LangMap,
  nextEtdTip:         { ko: "다음 출발 스케줄 열기",    en: "Open next departure" } satisfies LangMap,
  fleetTip:           { ko: "기체 관리로 이동",         en: "Go to fleet" } satisfies LangMap,
  reservationsTip:    { ko: "예약 목록으로 이동",       en: "Go to reservations" } satisfies LangMap,
  aircraftExpiryTip:  { ko: "만료 임박 기체 보기",      en: "Show expiring aircraft" } satisfies LangMap,
  crewExpiryTip:      { ko: "만료 임박 면허·신검 보기", en: "Show expiring crew certs" } satisfies LangMap,
  clearanceExpiryTip: { ko: "만료 임박 Clearance 보기", en: "Show expiring clearances" } satisfies LangMap,
  currencyAttentionTip: { ko: "자격유지 임박·만료 승무원 보기", en: "Show crew with currency issues" } satisfies LangMap,
  dutyLimitTip:       { ko: "근무·승무 시간 한도 초과·임박 승무원 보기", en: "Show crew near/over duty limits" } satisfies LangMap,
  crewTip:            { ko: "승무원 관리로 이동",       en: "Go to crew" } satisfies LangMap,
  clearanceTip:       { ko: "헬리포트 관리로 이동",     en: "Go to heliports" } satisfies LangMap,
};

const SCHEDULE_TODO = new Set(["PENDING", "PLANNED", "CONFIRMED"]);

const EXPIRY_CRITICAL_DAYS = _EXPIRY_CRITICAL_DAYS;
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

// ExpiryItem · CrewExpiryItem · ClearanceExpiryItem 타입 및
// findExpiringAircraft / findExpiringCrew / findExpiringClearance / bucketize 는
// expiry-helpers 에서 import 함.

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

  // TODO(BE): useCrewCurrencySummary() 연동 — /crew-members/currency-summary 미반영
  // (docs/crew-currency-be-fields.md). 엔드포인트 머지 전까지 빈 목록 → KPI 는 "데이터 없음" default.
  const currencySummary: CrewCurrencySummaryItem[] = [];
  const _currencyItems = findCurrencyAttention(currencySummary);
  const currencyAttention = { items: _currencyItems, ...bucketCurrency(_currencyItems) };

  // 근무시간 한도 — BE 일괄 summary 엔드포인트 부재로 employeeNo 별 fan-out (staleTime 캐시).
  // 추후 /crew-members/duty-limits-summary 제공 시 단일 호출로 교체.
  const dutyLimitEmployeeNos = (crewQuery.data ?? [])
    .map((c) => c.employeeNo)
    .filter((e): e is string => Boolean(e));
  const dutyLimitsSummary = useCrewDutyLimitsSummary(dutyLimitEmployeeNos);
  const _dutyLimitItems = findDutyLimitAttention(dutyLimitsSummary.data);
  const dutyLimit = {
    items: _dutyLimitItems,
    ...bucketDutyLimit(_dutyLimitItems),
  };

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

  // 자격유지 tint — 만료 1+ → destructive, 임박 1+ → warning, 데이터 있는데 0 → success, 빈 소스 → default.
  const currencyAttentionTint =
    currencyAttention.expired > 0
      ? ("destructive" as const)
      : currencyAttention.warning > 0
      ? ("warning" as const)
      : currencySummary.length > 0
      ? ("success" as const)
      : ("default" as const);

  // 근무시간 한도 tint — 초과 1+ → destructive, 임박 1+ → warning, 데이터 있는데 0 → success, 빈 소스 → default.
  const dutyLimitTint =
    dutyLimit.exceeded > 0
      ? ("destructive" as const)
      : dutyLimit.warning > 0
      ? ("warning" as const)
      : dutyLimitsSummary.data.length > 0
      ? ("success" as const)
      : ("default" as const);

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

  const currencyAttentionHint = (lang: "ko" | "en"): string => {
    if (currencySummary.length === 0) return lang === "ko" ? "데이터 없음" : "No data";
    if (currencyAttention.total === 0) {
      return lang === "ko" ? "전원 자격유지" : "All current";
    }
    return lang === "ko"
      ? `만료 ${currencyAttention.expired} · 임박 ${currencyAttention.warning}`
      : `Expired ${currencyAttention.expired} · Soon ${currencyAttention.warning}`;
  };

  const dutyLimitHint = (lang: "ko" | "en"): string => {
    if (dutyLimitsSummary.data.length === 0)
      return lang === "ko" ? "데이터 없음" : "No data";
    if (dutyLimit.total === 0) {
      return lang === "ko" ? "전원 한도 내" : "All within limits";
    }
    return lang === "ko"
      ? `초과 ${dutyLimit.exceeded} · 임박 ${dutyLimit.warning}`
      : `Over ${dutyLimit.exceeded} · Near ${dutyLimit.warning}`;
  };

  return (
    <div
      className="flex flex-col gap-2 lg:grid lg:grid-cols-9 lg:gap-3"
      data-testid="dashboard-kpi-row"
    >
      {/*
        모바일(~lg): 운영 KPI 4종(모바일 2×2 / sm↑ 4열) + 주의 KPI 5종 두 블록.
        두 블록을 단일 2열 grid 로 합치면 그룹 간 시각 구분이 없어지므로 분리한다.
        lg(1024+): 부모가 9열 grid 로 전환되고 두 그룹 div 가 display:contents 로
        자식 카드를 부모 grid 에 직접 참여시켜 단일 9열(4+5) 한 행으로 표시한다.
      */}

      {/* 운영 KPI 4종 — 모바일은 2×2(라벨 폭 확보), sm↑ 4열 1행, lg 부모 9열 참여 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 lg:contents">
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
      </div>

      {/* 만료 임박 KPI 3종 — 모바일 3열로 균형 있게 배치 */}
      {/*
        모바일에서 운영 그룹과 은은하게 구분: border-t + 약간의 pt.
        lg(display:contents) 에서는 래퍼 박스가 사라지고 카드가 부모 7열 grid 에 직접 배치.
        border-t / pt 는 lg 에서 무효화(lg:border-t-0 lg:pt-0).
      */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-border/50 pt-2 sm:gap-3 lg:contents">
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
              <TooltipContent
                side="bottom"
                hideArrow
                className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
              >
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
              <TooltipContent
                side="bottom"
                hideArrow
                className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
              >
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
              <TooltipContent
                side="bottom"
                hideArrow
                className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
              >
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

        {/* 자격유지 주의 — BE currency-summary 미반영 상태에선 빈 목록 → 클릭 불가 default 카드. */}
        {currencyAttention.total === 0 ? (
          <DashboardKpiCard
            testId="kpi-currency-attention"
            icon={<History className="h-3 w-3" />}
            label={LABEL.currencyAttention}
            value={currencyAttention.total}
            hint={{
              ko: currencyAttentionHint("ko"),
              en: currencyAttentionHint("en"),
            }}
            tint={currencyAttentionTint}
            href="/resource/crew"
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
                      testId="kpi-currency-attention"
                      icon={<History className="h-3 w-3" />}
                      label={LABEL.currencyAttention}
                      value={currencyAttention.total}
                      hint={{
                        ko: currencyAttentionHint("ko"),
                        en: currencyAttentionHint("en"),
                      }}
                      tint={currencyAttentionTint}
                      interactive
                    />
                  </button>
                </TooltipTrigger>
              </PopoverTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
              >
                <p className="font-semibold">{t(LABEL.currencyAttentionTip)}</p>
              </TooltipContent>
            </Tooltip>
            <PopoverContent
              align="start"
              className="w-64 p-0 z-30 bg-background/90"
              data-testid="kpi-currency-attention-popover"
            >
              <CurrencyAttentionList items={currencyAttention.items} />
            </PopoverContent>
          </Popover>
        )}

        {/* 근무시간 한도 — employeeNo 별 fan-out 집계. 주의 0건이면 클릭 불가 default 카드. */}
        {dutyLimit.total === 0 ? (
          <DashboardKpiCard
            testId="kpi-duty-limit"
            icon={<Gauge className="h-3 w-3" />}
            label={LABEL.dutyLimit}
            value={dutyLimit.total}
            hint={{ ko: dutyLimitHint("ko"), en: dutyLimitHint("en") }}
            tint={dutyLimitTint}
            href="/resource/crew"
            loading={dutyLimitsSummary.isLoading}
            error={dutyLimitsSummary.isError}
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
                      testId="kpi-duty-limit"
                      icon={<Gauge className="h-3 w-3" />}
                      label={LABEL.dutyLimit}
                      value={dutyLimit.total}
                      hint={{
                        ko: dutyLimitHint("ko"),
                        en: dutyLimitHint("en"),
                      }}
                      tint={dutyLimitTint}
                      interactive
                    />
                  </button>
                </TooltipTrigger>
              </PopoverTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
              >
                <p className="font-semibold">{t(LABEL.dutyLimitTip)}</p>
              </TooltipContent>
            </Tooltip>
            <PopoverContent
              align="start"
              className="w-64 p-0 z-30 bg-background/90"
              data-testid="kpi-duty-limit-popover"
            >
              <DutyLimitAttentionList items={dutyLimit.items} />
            </PopoverContent>
          </Popover>
        )}
      </div>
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

function CurrencyAttentionList({
  items,
}: {
  items: CrewCurrencyAttentionItem[];
}) {
  const { t } = useLanguage();
  if (items.length === 0) {
    return (
      <ExpiryListEmpty
        message={t({ ko: "주의 대상 없음", en: "None needing attention" })}
      />
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-xs font-semibold">
          {t({ ko: "자격유지 주의", en: "Currency Attention" })}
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
                data-testid={`kpi-currency-attention-item-${c.employeeNo}`}
              >
                <span className="flex-1 truncate text-sm font-medium">
                  {c.crewName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t(CURRENCY_REASON_LABEL[c.reason])}
                </span>
                {c.status === "WARNING" && c.daysLeft != null ? (
                  <Badge
                    variant="outline"
                    className="h-5 text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
                  >
                    D-{c.daysLeft}
                  </Badge>
                ) : (
                  <StatusBadge
                    config={CURRENCY_STATUS}
                    value={c.status}
                    className="h-5 px-1.5 py-0"
                  />
                )}
              </Link>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  );
}

function DutyLimitAttentionList({
  items,
}: {
  items: DutyLimitAttentionItem[];
}) {
  const { t } = useLanguage();
  if (items.length === 0) {
    return (
      <ExpiryListEmpty
        message={t({ ko: "주의 대상 없음", en: "None needing attention" })}
      />
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-xs font-semibold">
          {t({ ko: "근무시간 한도 주의", en: "Duty Limit Attention" })}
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
                data-testid={`kpi-duty-limit-item-${c.employeeNo}`}
              >
                <span className="flex-1 truncate text-sm font-medium">
                  {c.crewName}
                </span>
                <span className="text-xs text-muted-foreground truncate max-w-[110px]">
                  {c.reason}
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    "h-5 text-xs",
                    c.status === "EXCEEDED"
                      ? "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
                      : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30",
                  )}
                >
                  {t(DUTY_LIMIT_STATUS_LABEL[c.status])}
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
