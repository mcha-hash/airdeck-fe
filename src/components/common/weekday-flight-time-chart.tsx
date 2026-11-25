"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LabelList,
} from "recharts";
import { format } from "date-fns";
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { localTimeToMinutes, todayInTz } from "@/lib/tz";

// ── 타입 ──────────────────────────────────────────────────────────────────

type Period = "week" | "month" | "year";
type Aggregation = "sum" | "count";

interface FlightBar {
  label: string;
  planMinutes: number;   // 계획+실적 (취소 제외 전체; 완료는 실측, 그 외 계획값)
  actualMinutes: number; // 실적 (FINISHED 실측, 없으면 기록값)
  planCount: number;     // avg 분모 (취소 제외 편수)
  actualCount: number;   // avg 분모 (FINISHED 편수)
  isWeekend: boolean;    // week 전용
}

// ── 날짜 유틸 ─────────────────────────────────────────────────────────────

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toIsoLocalDate(d: Date): string {
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

/** anchor(YYYY-MM-DD) 와 period 로 startDate/endDate 계산 */
function anchorRange(
  anchor: string,
  period: Period
): { startDate: string; endDate: string } {
  const a = new Date(`${anchor}T00:00:00`);
  if (period === "week") {
    const dow = a.getDay(); // 0=Sun … 6=Sat
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(a);
    mon.setDate(a.getDate() + diffToMon);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return { startDate: toDateStr(mon), endDate: toDateStr(sun) };
  }
  if (period === "month") {
    const start = new Date(a.getFullYear(), a.getMonth(), 1);
    const end = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    return { startDate: toDateStr(start), endDate: toDateStr(end) };
  }
  // year
  const start = new Date(a.getFullYear(), 0, 1);
  const end = new Date(a.getFullYear(), 11, 31);
  return { startDate: toDateStr(start), endDate: toDateStr(end) };
}

/** period 단위로 anchor 이동 */
function shiftAnchor(anchor: string, period: Period, direction: 1 | -1): string {
  const a = new Date(`${anchor}T00:00:00`);
  if (period === "week") {
    a.setDate(a.getDate() + direction * 7);
    return toIsoLocalDate(a);
  }
  if (period === "month") {
    const targetMonth = a.getMonth() + direction;
    const targetYear = a.getFullYear() + Math.floor(targetMonth / 12);
    const clampedMonth = ((targetMonth % 12) + 12) % 12;
    // 말일 clamp: 이동한 달의 마지막 날로 보정
    const lastDay = new Date(targetYear, clampedMonth + 1, 0).getDate();
    const day = Math.min(a.getDate(), lastDay);
    return toDateStr(new Date(targetYear, clampedMonth, day));
  }
  // year
  return toDateStr(new Date(a.getFullYear() + direction, a.getMonth(), a.getDate()));
}

/** 오늘이 anchor 기준 현재 period 범위 안에 포함되는지 */
function isTodayInRange(anchor: string, period: Period): boolean {
  const today = todayInTz();
  const { startDate, endDate } = anchorRange(anchor, period);
  return today >= startDate && today <= endDate;
}

/** 네비게이터 라벨 — week: "YYYY-MM-DD ~ MM-DD", month: "YYYY-MM", year: "YYYY" */
function periodLabel(anchor: string, period: Period): string {
  const { startDate, endDate } = anchorRange(anchor, period);
  if (period === "week") {
    const endShort = endDate.slice(5); // "MM-DD"
    return `${startDate} ~ ${endShort}`;
  }
  if (period === "month") {
    return startDate.slice(0, 7); // "YYYY-MM"
  }
  return startDate.slice(0, 4); // "YYYY"
}

// ── 비행시간 폴백 ─────────────────────────────────────────────────────────

// 계획(예정) — 취소 제외 전체. 완료 여부와 무관하게 예정 비행시간(flightTimeMinutes, 없으면 ETD~ETA).
function plannedMinutesOf(s: Schedule): number {
  if ((s.status ?? "").toUpperCase() === "CANCELED") return 0;
  if (s.flightTimeMinutes != null) return s.flightTimeMinutes;
  const etd = localTimeToMinutes(s.etd);
  const eta = localTimeToMinutes(s.eta);
  if (etd !== undefined && eta !== undefined) {
    const diff = eta >= etd ? eta - etd : eta + 1440 - etd;
    if (diff > 0) return diff;
  }
  return 0;
}

// 실적 — FINISHED 만. atd~ata 실측 우선, 없으면 flightTimeMinutes(기록값). 미완료/취소 = 0.
function actualMinutesOf(s: Schedule): number {
  if ((s.status ?? "").toUpperCase() !== "FINISHED") return 0;
  const atd = localTimeToMinutes(s.atd);
  const ata = localTimeToMinutes(s.ata);
  if (atd !== undefined && ata !== undefined) {
    const diff = ata >= atd ? ata - atd : ata + 1440 - atd;
    if (diff > 0) return diff;
  }
  return s.flightTimeMinutes ?? 0;
}

// ── 버킷 집계 ─────────────────────────────────────────────────────────────

function buildBars(
  schedules: Schedule[],
  anchor: string,
  period: Period,
  aggregation: Aggregation,
  dayLabels: string[]
): FlightBar[] {
  const { startDate, endDate } = anchorRange(anchor, period);
  const a = new Date(`${anchor}T00:00:00`);

  // 버킷 수: week=7, month=일수, year=12
  const n =
    period === "week"
      ? 7
      : period === "month"
        ? new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate()
        : 12;

  const planSum = Array<number>(n).fill(0);
  const actSum = Array<number>(n).fill(0);
  const planCnt = Array<number>(n).fill(0);
  const actCnt = Array<number>(n).fill(0);

  for (const s of schedules) {
    if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
    if (!s.flightDate) continue;
    if (s.flightDate < startDate || s.flightDate > endDate) continue;
    const d = new Date(`${s.flightDate}T00:00:00`);
    const idx =
      period === "week"
        ? (d.getDay() + 6) % 7
        : period === "month"
          ? d.getDate() - 1
          : d.getMonth();
    if (idx < 0 || idx >= n) continue;

    planSum[idx] += plannedMinutesOf(s);
    planCnt[idx] += 1;

    if ((s.status ?? "").toUpperCase() === "FINISHED") {
      actSum[idx] += actualMinutesOf(s);
      actCnt[idx] += 1;
    }
  }

  // sum = 비행시간(분) 합계, count = 운항 편수
  const agg = (sum: number, cnt: number) =>
    aggregation === "count" ? cnt : Math.round(sum);

  return Array.from({ length: n }, (_, idx) => ({
    label: period === "week" ? (dayLabels[idx] ?? String(idx)) : String(idx + 1),
    planMinutes: agg(planSum[idx], planCnt[idx]),
    actualMinutes: agg(actSum[idx], actCnt[idx]),
    planCount: planCnt[idx],
    actualCount: actCnt[idx],
    isWeekend: period === "week" && idx >= 5,
  }));
}

// ── 포맷 ─────────────────────────────────────────────────────────────────

function formatHm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

// ── 호버 시 전체 값 라벨 ──────────────────────────────────────────────────

function compactHm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h${m}`;
}

// 각 데이터 포인트 라벨 — 기본 숨김, hovered=true 면 opacity 트랜지션으로 스윽 드러남.
// 계획=점 위, 실적=점 아래로 분리(dy)해 충돌 완화. 0 은 미표시.
// asCount=true 면 편수(정수), 아니면 비행시간(Xh Ym).
function PointLabel(props: {
  x?: number | string;
  y?: number | string;
  value?: unknown;
  hovered: boolean;
  dy: number;
  fill: string;
  asCount: boolean;
}) {
  const xn = Number(props.x);
  const yn = Number(props.y);
  const v = Number(props.value);
  if (!Number.isFinite(xn) || !Number.isFinite(yn) || !v || v <= 0) {
    return <g />;
  }
  return (
    <text
      x={xn}
      y={yn + props.dy}
      textAnchor="middle"
      fontSize={12}
      fontWeight={600}
      fill={props.fill}
      style={{
        opacity: props.hovered ? 1 : 0,
        transition: "opacity 150ms ease-out",
        pointerEvents: "none",
      }}
    >
      {props.asCount ? `${v}` : compactHm(v)}
    </text>
  );
}


// ── CompactDatePicker ─────────────────────────────────────────────────────

function CompactDatePicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (date: string) => void;
  label: string;
}) {
  const date = value ? new Date(`${value}T00:00:00`) : undefined;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-7 px-2 text-xs font-normal tabular-nums",
            !date && "text-muted-foreground"
          )}
          aria-label={label}
        >
          <CalendarIcon className="mr-1 h-3 w-3" />
          {date ? format(date, "yyyy-MM-dd") : label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => {
            if (d) onChange(toIsoLocalDate(d));
          }}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}

// 컨테이너 크기를 직접 측정해 ComposedChart 에 픽셀값으로 전달한다.
// Recharts ResponsiveContainer 는 측정 전 첫 렌더에서 width/height 가 -1 이라 콘솔 경고를
// 찍는데, ResponsiveContainer 를 쓰지 않고 측정된 nonzero 크기로만 차트를 마운트해 회피한다.
function useMeasuredSize() {
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const observed = React.useRef<{ el: HTMLElement; ro: ResizeObserver } | null>(
    null
  );

  // 콜백 ref — 차트 div 가 실제로 DOM 에 붙는 시점에 측정/관찰을 건다.
  // (과거 useEffect([]) 패턴은 최초 로딩 화면에서 차트 div 가 아직 렌더 전이라
  //  ref 가 null 인 채 effect 가 1회 실행·종료되어, 로딩 종료 후 마운트된 div 를
  //  영영 관찰하지 못해 width/height 가 0 으로 남고 플롯이 안 보이는 버그가 있었음.)
  const ref = (el: HTMLDivElement | null) => {
    if (observed.current?.el === el) return;
    observed.current?.ro.disconnect();
    observed.current = null;
    if (!el) return;
    const measure = () =>
      setSize((prev) =>
        prev.width === el.clientWidth && prev.height === el.clientHeight
          ? prev
          : { width: el.clientWidth, height: el.clientHeight }
      );
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    observed.current = { el, ro };
  };

  return { ref, width: size.width, height: size.height };
}

// ── 메인 컴포넌트 ─────────────────────────────────────────────────────────

export function WeekdayFlightTimeChart({
  filterSchedule,
}: {
  /** 지정 시 이 술어를 통과한 스케줄만 집계(특정 기체·크루 등). 미지정 시 전체. */
  filterSchedule?: (s: Schedule) => boolean;
} = {}) {
  const { t } = useLanguage();

  const [period, setPeriod] = React.useState<Period>("week");
  const [aggregation, setAggregation] = React.useState<Aggregation>("sum");
  const [anchor, setAnchor] = React.useState<string>(todayInTz);

  // period 변경 시 anchor 가 이미 오늘 포함 기간이면 유지, 아니어도 유지(사용자가 직접 바꾼 것)
  // — period 변경 시 anchor 를 오늘로 리셋하는 것이 자연스러운 UX
  const handlePeriodChange = (p: Period) => {
    setPeriod(p);
    setAnchor(todayInTz());
  };

  const { startDate, endDate } = anchorRange(anchor, period);

  const { data, isLoading, isError } = useScheduleList({ startDate, endDate });

  const DAY_LABELS = (
    [
      "common.weekday.mon",
      "common.weekday.tue",
      "common.weekday.wed",
      "common.weekday.thu",
      "common.weekday.fri",
      "common.weekday.sat",
      "common.weekday.sun",
    ] as const
  ).map((k) => t(k));

  const schedules = filterSchedule
    ? (data ?? []).filter(filterSchedule)
    : (data ?? []);
  const bars = buildBars(schedules, anchor, period, aggregation, DAY_LABELS);

  const planTotal = bars.reduce((acc, b) => acc + b.planMinutes, 0);
  const actualTotal = bars.reduce((acc, b) => acc + b.actualMinutes, 0);

  const PLAN_LABEL = t("common.weekday-flight-time-chart.planned");
  const ACTUAL_LABEL = t("common.weekday-flight-time-chart.actual");

  const PERIOD_LABELS: Record<Period, Msg> = {
    week: { key: "common.weekday-flight-time-chart.week" },
    month: { key: "common.weekday-flight-time-chart.month" },
    year: { key: "common.weekday-flight-time-chart.year" },
  };
  const AGG_LABELS: Record<Aggregation, Msg> = {
    sum: { key: "common.weekday-flight-time-chart.sum" },
    count: { key: "common.weekday-flight-time-chart.count" },
  };
  // count 모드는 정수(편수), sum 모드는 비행시간 → y축·라벨·합계 표기 분기
  const isCount = aggregation === "count";
  const fmtValue = (v: number) => (isCount ? `${v}` : formatHm(v));

  // month 버킷이 31개이므로 tick interval 조정 (5 단위 간격)
  const xTickInterval = period === "month" ? 4 : 0;

  // 차트 호버 시 전체 값 라벨 노출
  const [hovered, setHovered] = React.useState(false);
  // 차트 영역 크기 측정 (ResponsiveContainer 0/-1 크기 경고 방지 — 측정 픽셀값을 직접 전달)
  const { ref: chartRef, width: chartWidth, height: chartHeight } =
    useMeasuredSize();

  const todayDisabled = isTodayInRange(anchor, period);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex shrink-0 flex-row items-start justify-between gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-48" />
        </CardHeader>
        <CardContent className="space-y-3 px-4 pb-4">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-[220px] w-full rounded-md" />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="px-4 pb-4">
          <p className="text-xs text-muted-foreground">
            {t("common.weekday-flight-time-chart.failedToLoadData")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {/* ── 헤더 1줄: 제목(아이콘) + 기간/집계 토글 ── */}
      <CardHeader className="flex shrink-0 flex-row flex-wrap items-start justify-between gap-2">
        <CardTitle className="text-sm font-semibold">
          {t("common.weekday-flight-time-chart.flightTime")}
        </CardTitle>
        <div className="flex items-center gap-1.5">
          {/* 기간 토글 */}
          <div className="flex items-center rounded-md border border-border p-0.5">
            {(["week", "month", "year"] as const).map((p) => (
              <Button
                key={p}
                variant={period === p ? "secondary" : "ghost"}
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => handlePeriodChange(p)}
              >
                {t(PERIOD_LABELS[p])}
              </Button>
            ))}
          </div>
          {/* 집계 토글 */}
          <div className="flex items-center rounded-md border border-border p-0.5">
            {(["sum", "count"] as const).map((a) => (
              <Button
                key={a}
                variant={aggregation === a ? "secondary" : "ghost"}
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setAggregation(a)}
              >
                {t(AGG_LABELS[a])}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-4">
      {/* ── 서브헤더: 범례+합계 / 날짜 네비게이터 ── */}
      {/* 좁은 폭(~550px 이하)에서 두 그룹이 한 줄에 안 들어가면 줄바꿈(가로 넘침·잘림 방지). */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        {/* 범례 + 합계 (계획/실적 색 도트 + 총합) */}
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: "var(--chart-1)" }}
            />
            <span className="text-muted-foreground">{PLAN_LABEL}</span>
            <span className="font-semibold text-foreground tabular-nums">
              {fmtValue(planTotal)}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: "var(--chart-5)" }}
            />
            <span className="text-muted-foreground">{ACTUAL_LABEL}</span>
            <span className="font-semibold text-foreground tabular-nums">
              {fmtValue(actualTotal)}
            </span>
          </span>
        </div>
        {/* 날짜 네비게이터 */}
        <div className="flex flex-wrap items-center justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setAnchor(shiftAnchor(anchor, period, -1))}
            aria-label={t("common.weekday-flight-time-chart.previousPeriod")}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setAnchor(todayInTz())}
            disabled={todayDisabled}
            aria-label={t("common.weekday-flight-time-chart.goToToday")}
          >
            {t("common.weekday-flight-time-chart.today")}
          </Button>
          <CompactDatePicker
            value={anchor}
            onChange={setAnchor}
            label={t("common.weekday-flight-time-chart.pickADate")}
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setAnchor(shiftAnchor(anchor, period, 1))}
            aria-label={t("common.weekday-flight-time-chart.nextPeriod")}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs tabular-nums text-muted-foreground min-w-[112px] text-right">
            {periodLabel(anchor, period)}
          </span>
        </div>
      </div>

      {/* ── 차트 영역 ── */}
      <div
        ref={chartRef}
        className="w-full"
        style={{ height: 220 }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {planTotal === 0 && actualTotal === 0 ? (
          <div className="flex h-full items-center justify-center">
            <span className="text-xs text-muted-foreground">
              {t("common.weekday-flight-time-chart.noData")}
            </span>
          </div>
        ) : chartWidth <= 0 || chartHeight <= 0 ? null : (
          <ComposedChart
              width={chartWidth}
              height={chartHeight}
              data={bars}
              margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="flightTimeFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                interval={xTickInterval}
              />
              <YAxis
                tickFormatter={(v: number) =>
                  isCount ? `${v}` : `${Math.floor(v / 60)}h`
                }
                tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                width={32}
              />
              {/* 단일 박스 없이 커서 라인만 — 값은 전체 라벨로 노출 */}
              <Tooltip
                content={() => null}
                cursor={{
                  stroke: "var(--chart-5)",
                  strokeWidth: 1,
                  strokeDasharray: "4 3",
                }}
              />
              {/* 계획 — 그라디언트 영역 */}
              <Area
                type="monotone"
                dataKey="planMinutes"
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#flightTimeFill)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: "var(--chart-1)" }}
                isAnimationActive
                animationDuration={400}
              >
                <LabelList
                  dataKey="planMinutes"
                  content={(p) => (
                    <PointLabel
                      {...p}
                      hovered={hovered}
                      dy={-8}
                      fill="var(--chart-1)"
                      asCount={isCount}
                    />
                  )}
                />
              </Area>
              {/* 실적 — 라인 */}
              <Line
                type="monotone"
                dataKey="actualMinutes"
                stroke="var(--chart-5)"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: "var(--chart-5)" }}
                isAnimationActive
                animationDuration={400}
              >
                <LabelList
                  dataKey="actualMinutes"
                  content={(p) => (
                    <PointLabel
                      {...p}
                      hovered={hovered}
                      dy={15}
                      fill="var(--chart-5)"
                      asCount={isCount}
                    />
                  )}
                />
              </Line>
            </ComposedChart>
        )}
      </div>
      </CardContent>
    </Card>
  );
}
