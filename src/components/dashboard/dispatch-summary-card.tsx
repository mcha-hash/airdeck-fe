"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import { Clock, Droplet, Users, ListChecks, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { computeDelay, isOnTime } from "@/lib/schedule-delay";
import { useCountUp } from "@/hooks/use-count-up";
import { localTimeToMinutes } from "./_constants";
import { useDashboardDateStore } from "@/store/use-dashboard-date-store";

type LangMap = Msg;

const TITLE: LangMap = { key: "dashboard.dispatch-summary-card.title" };
const ERROR: LangMap = { key: "dashboard.dispatch-summary-card.error" };
const LABEL = {
  flightHours: { key: "dashboard.dispatch-summary-card.totalFlightHours" } satisfies LangMap,
  fuel: { key: "dashboard.dispatch-summary-card.fuelConsumed" } satisfies LangMap,
  pax: { key: "dashboard.dispatch-summary-card.totalPax" } satisfies LangMap,
  doneCanceled: { key: "dashboard.dispatch-summary-card.doneCanceled" } satisfies LangMap,
};

const HOUR_UNIT: LangMap = { key: "dashboard.dispatch-summary-card.hourUnit" };
const FUEL_UNIT = "L";
const PAX_UNIT: LangMap = { key: "dashboard.dispatch-summary-card.paxUnit" };

const OTP_LABEL = {
  section: { key: "dashboard.dispatch-summary-card.onTimePerformance" } satisfies LangMap,
  onTime: { key: "dashboard.dispatch-summary-card.onTime" } satisfies LangMap,
  delayed: { key: "dashboard.dispatch-summary-card.delayed" } satisfies LangMap,
  early: { key: "dashboard.dispatch-summary-card.early" } satisfies LangMap,
  avgDelay: { key: "dashboard.dispatch-summary-card.avgDelay" } satisfies LangMap,
  topReason: { key: "dashboard.dispatch-summary-card.topReason" } satisfies LangMap,
  min: { key: "dashboard.dispatch-summary-card.min" } satisfies LangMap,
};

interface OtpStats {
  onTime: number;
  delayed: number;
  early: number;
  avgDelayMin: number; // 지연 편만 평균
  topReason: string | null;
}

interface SummaryStats {
  flightHours: number;
  fuelConsumed: number;
  /** fuelConsumed 가 기록된 편이 하나라도 있는지 — 없으면 0 이 아닌 '-' 로 표시 */
  fuelRecorded: boolean;
  totalPax: number;
  finished: number;
  canceled: number;
  otp: OtpStats;
}

/**
 * 비행 시간 누적 규칙:
 * - status === FINISHED 이고 atd/ata 가 모두 있으면 (ata - atd) 분 사용
 * - 아니면 flightTimeMinutes (있을 경우) 사용
 * - 둘 다 없으면 0
 */
function flightMinutesOf(s: Schedule): number {
  const status = (s.status ?? "").toUpperCase();
  if (status === "FINISHED") {
    const atd = localTimeToMinutes(s.atd);
    const ata = localTimeToMinutes(s.ata);
    if (atd !== undefined && ata !== undefined && ata > atd) return ata - atd;
  }
  return s.flightTimeMinutes ?? 0;
}

function computeOtp(schedules: Schedule[]): OtpStats {
  let onTime = 0;
  let delayed = 0;
  let early = 0;
  let totalDelayMin = 0;
  const reasonCounts: Record<string, number> = {};

  for (const s of schedules) {
    if ((s.status ?? "").toUpperCase() !== "FINISHED") continue;
    // 출발·도착 지연 중 절댓값 최대를 대표값으로 사용
    const depDelay = computeDelay(s.etd, s.atd);
    const arrDelay = computeDelay(s.eta, s.ata);
    let rep: number | null = null;
    if (depDelay !== null && arrDelay !== null) {
      rep = Math.abs(depDelay) >= Math.abs(arrDelay) ? depDelay : arrDelay;
    } else {
      rep = depDelay ?? arrDelay;
    }
    if (rep === null) continue;
    if (isOnTime(rep)) {
      onTime += 1;
    } else if (rep > 0) {
      delayed += 1;
      totalDelayMin += rep;
      const reason = s.delayReason?.trim();
      if (reason) {
        reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
      }
    } else {
      early += 1;
    }
  }

  const avgDelayMin = delayed > 0 ? Math.round(totalDelayMin / delayed) : 0;

  let topReason: string | null = null;
  let topCount = 0;
  for (const [reason, count] of Object.entries(reasonCounts)) {
    if (count > topCount) {
      topCount = count;
      topReason = reason;
    }
  }

  return { onTime, delayed, early, avgDelayMin, topReason };
}

function aggregate(schedules: Schedule[]): SummaryStats {
  let mins = 0;
  let fuel = 0;
  let fuelRecorded = false;
  let pax = 0;
  let finished = 0;
  let canceled = 0;
  for (const s of schedules) {
    const status = (s.status ?? "").toUpperCase();
    if (status === "FINISHED") finished += 1;
    if (status === "CANCELED") canceled += 1;
    if (status !== "CANCELED") {
      mins += flightMinutesOf(s);
      if (s.fuelConsumed != null) {
        fuel += s.fuelConsumed;
        fuelRecorded = true;
      }
      pax += s.passengerCount ?? 0;
    }
  }
  return {
    flightHours: mins / 60,
    fuelConsumed: fuel,
    fuelRecorded,
    totalPax: pax,
    finished,
    canceled,
    otp: computeOtp(schedules),
  };
}

function fmtHours(h: number): string {
  if (h <= 0) return "0.0";
  return h.toFixed(1);
}

function fmtNumber(n: number): string {
  return n.toLocaleString();
}

export function DispatchSummaryCard() {
  const { t } = useLanguage();
  // 상단 "당일 운항(Today Flights)" 날짜 선택기와 연동 — 날짜 변경 시 함께 갱신.
  const selectedDate = useDashboardDateStore((s) => s.date);
  const { data, isLoading, isError } = useScheduleList({
    startDate: selectedDate,
    endDate: selectedDate,
  });

  const stats = aggregate(data ?? []);

  // 날짜 변경 시 placeholderData 로 이전 수치가 유지되다 새 값으로 교체되는데,
  // 그 전환을 카운트업으로 부드럽게 보간한다. 값이 바뀔 때만 재생.
  const animHours = useCountUp(stats.flightHours);
  const animFuel = useCountUp(stats.fuelConsumed);
  const animPax = useCountUp(stats.totalPax);
  const animFinished = useCountUp(stats.finished);
  const animCanceled = useCountUp(stats.canceled);

  return (
    <Card className="flex h-full flex-col gap-1 overflow-hidden">
      <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <CardTitle className="text-sm font-semibold">{t(TITLE)}</CardTitle>
          <span className="font-mono text-xs text-muted-foreground">
            {selectedDate}
          </span>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 p-0">
        <ScrollArea className="h-full">
          <div className="px-4 pb-4">
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : isError ? (
              <p className="py-6 text-center text-sm text-destructive">
                {t(ERROR)}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <SummaryItem
                    icon={<Clock className="h-4 w-4" />}
                    label={t(LABEL.flightHours)}
                    value={fmtHours(animHours)}
                    unit={t(HOUR_UNIT)}
                  />
                  <SummaryItem
                    icon={<Droplet className="h-4 w-4" />}
                    label={t(LABEL.fuel)}
                    value={stats.fuelRecorded ? fmtNumber(Math.round(animFuel)) : "-"}
                    unit={stats.fuelRecorded ? FUEL_UNIT : undefined}
                  />
                  <SummaryItem
                    icon={<Users className="h-4 w-4" />}
                    label={t(LABEL.pax)}
                    value={fmtNumber(Math.round(animPax))}
                    unit={t(PAX_UNIT)}
                  />
                  <SummaryItem
                    icon={<ListChecks className="h-4 w-4" />}
                    label={t(LABEL.doneCanceled)}
                    value={`${Math.round(animFinished)} / ${Math.round(animCanceled)}`}
                  />
                </div>
                <OtpSection otp={stats.otp} />
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function SummaryItem({
  icon,
  label,
  value,
  unit,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border bg-muted/20 p-3">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span>{label}</span>
      </span>
      <span className="flex items-baseline gap-1">
        <span className="text-2xl font-bold tabular-nums leading-tight">
          {value}
        </span>
        {unit && <span className="text-xs text-muted-foreground">{unit}</span>}
      </span>
    </div>
  );
}

function OtpSection({ otp }: { otp: OtpStats }) {
  const { t } = useLanguage();
  const total = otp.onTime + otp.delayed + otp.early;
  // 카운트업 훅은 조건부 return 이전에 호출(Hooks 규칙).
  const animOnTime = useCountUp(otp.onTime);
  const animDelayed = useCountUp(otp.delayed);
  const animEarly = useCountUp(otp.early);
  const animAvgDelay = useCountUp(otp.avgDelayMin);
  // 완료 운항이 없으면 섹션 숨김
  if (total === 0) return null;

  return (
    <div className="rounded-md border border-border bg-muted/20 p-3">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
        <TrendingUp className="h-4 w-4" />
        <span>{t(OTP_LABEL.section)}</span>
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {/* OTP 칩 — 정시=success, 지연=destructive, 조기=info (시맨틱 토큰) */}
        <OtpChip
          label={t(OTP_LABEL.onTime)}
          count={Math.round(animOnTime)}
          className="border-success/20 bg-success/10 text-success"
        />
        <OtpChip
          label={t(OTP_LABEL.delayed)}
          count={Math.round(animDelayed)}
          className="border-destructive/20 bg-destructive/10 text-destructive"
        />
        <OtpChip
          label={t(OTP_LABEL.early)}
          count={Math.round(animEarly)}
          className="border-info/20 bg-info/10 text-info"
        />
        {otp.delayed > 0 && (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {t(OTP_LABEL.avgDelay)}{" "}
            <span className="font-semibold text-foreground">
              +{Math.round(animAvgDelay)}
            </span>{" "}
            {t(OTP_LABEL.min)}
          </span>
        )}
      </div>
      {otp.topReason && (
        <p className="mt-1.5 truncate text-xs text-muted-foreground">
          {t(OTP_LABEL.topReason)}: {otp.topReason}
        </p>
      )}
    </div>
  );
}

function OtpChip({
  label,
  count,
  className,
}: {
  label: string;
  count: number;
  className: string;
}) {
  return (
    <Badge variant="outline" className={cn("h-5 px-1.5 text-xs", className)}>
      {label} {count}
    </Badge>
  );
}
