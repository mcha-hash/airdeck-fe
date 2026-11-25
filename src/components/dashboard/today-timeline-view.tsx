"use client";

import type { Msg } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "@/components/common/link";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { FLEET_STATUS } from "@/lib/status";
import { getBarColor } from "@/components/common/timeline-primitives";
import { isConfirmationOverdue } from "@/lib/schedule-delay";
import { collectTripChains } from "@/lib/trip-legs";
import { useLanguage } from "@/components/layout/language-provider";
import { formatLocalTime, type Schedule } from "@/services/schedule";
import type { Aircraft } from "@/services/aircraft";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  TIMELINE_END_HOUR,
  TIMELINE_HOURS,
  TIMELINE_START_HOUR,
  TZ,
  localTimeToMinutes,
} from "./_constants";
import {
  compareAircraftRows,
  earliestEtdOf,
  compareScheduleByEtd,
} from "./today-data";

/**
 * 현재 시각(Asia/Seoul) 의 06:00 부터의 분 단위 오프셋을 반환.
 * 시간축 외부(< 06:00 또는 ≥ 22:00) 는 null.
 * 1분 단위로 자동 갱신된다.
 */
function useNowMinutesInRange(): { minutes: number; label: string } | null {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // tick 으로 의도적으로 의존성 트리거. 값 자체는 사용하지 않음.
  void tick;

  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.format(new Date()).split(":");
  const hh = Number.parseInt(parts[0] ?? "", 10);
  const mm = Number.parseInt(parts[1] ?? "", 10);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const minutes = hh * 60 + mm;
  if (minutes < TIMELINE_START_HOUR * 60) return null;
  if (minutes >= TIMELINE_END_HOUR * 60) return null;
  const label = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  return { minutes, label };
}

type LangMap = Msg;

const UNASSIGNED: LangMap = { key: "dashboard.today-timeline-view.unassigned" };
const SCHEDULE_NAV_HINT: LangMap = { key: "dashboard.today-timeline-view.scheduleNavHint" };

const TIME_MARKERS = [6, 8, 10, 12, 14, 16, 18, 20, 22];
const TIMELINE_START_MIN = TIMELINE_START_HOUR * 60;
const TIMELINE_END_MIN = TIMELINE_END_HOUR * 60;
const TIMELINE_TOTAL_MIN = TIMELINE_HOURS * 60;

// 아주 짧은 편도 보이도록 하는 막대 최소 폭(%). 커넥터 시작점도 같은 값을 써야
// 막대 우측 끝과 어긋나지 않는다.
const MIN_BAR_WIDTH_PCT = 1.5;

// 일출=주황, 일몰=인디고. weather strip 마커와 동일 색.
const SUNRISE_COLOR = "oklch(0.78 0.16 70)";
const SUNSET_COLOR = "oklch(0.55 0.16 280)";

// 분 단위 시각을 timeline 06–22 범위 내 leftPct 로 변환. 범위 밖이면 null.
function minutesToLeftPct(minutes: number | null): number | null {
  if (minutes === null) return null;
  if (minutes < TIMELINE_START_MIN || minutes > TIMELINE_END_MIN) return null;
  return ((minutes - TIMELINE_START_MIN) / TIMELINE_TOTAL_MIN) * 100;
}

function minutesToClockLabel(minutes: number | null): string | null {
  if (minutes === null) return null;
  const hh = Math.floor(minutes / 60);
  const mm = minutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

interface FlightBar {
  schedule: Schedule;
  leftPct: number;
  widthPct: number;
  clippedLeft: boolean;
  clippedRight: boolean;
}

interface TimelineRow {
  key: string;
  registrationNo: string;
  aircraftType?: string;
  aircraftStatus?: string;
  isUnassigned: boolean;
  flights: FlightBar[];
  earliestEtdMinutes: number | null;
}

function toBar(schedule: Schedule): FlightBar | null {
  const etdMin = localTimeToMinutes(schedule.etd);
  if (etdMin === undefined) return null;

  let etaMin = localTimeToMinutes(schedule.eta);
  if (etaMin === undefined && typeof schedule.flightTimeMinutes === "number") {
    etaMin = etdMin + schedule.flightTimeMinutes;
  }
  if (etaMin === undefined || etaMin <= etdMin) {
    etaMin = etdMin + 30;
  }

  if (etdMin >= TIMELINE_END_MIN) return null;
  if (etaMin <= TIMELINE_START_MIN) return null;

  const startClipped = etdMin < TIMELINE_START_MIN;
  const endClipped = etaMin > TIMELINE_END_MIN;
  const start = Math.max(etdMin, TIMELINE_START_MIN);
  const end = Math.min(etaMin, TIMELINE_END_MIN);

  return {
    schedule,
    leftPct: ((start - TIMELINE_START_MIN) / TIMELINE_TOTAL_MIN) * 100,
    widthPct: ((end - start) / TIMELINE_TOTAL_MIN) * 100,
    clippedLeft: startClipped,
    clippedRight: endClipped,
  };
}

function isDimAircraftStatus(status?: string): boolean {
  const upper = (status ?? "").toUpperCase();
  return upper === "MAINTENANCE" || upper === "GROUNDED";
}

export function buildTimelineRows(
  schedules: Schedule[],
  aircrafts: Aircraft[]
): TimelineRow[] {
  const byAircraft = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.aircraftId ?? "__unassigned__";
    if (!byAircraft.has(key)) byAircraft.set(key, []);
    byAircraft.get(key)!.push(s);
  }

  const rows: TimelineRow[] = [];

  for (const ac of aircrafts) {
    const reg = ac.registrationNo;
    if (!reg) continue;
    const flights = (byAircraft.get(reg) ?? [])
      .map(toBar)
      .filter((b): b is FlightBar => b !== null);
    rows.push({
      key: reg,
      registrationNo: reg,
      aircraftType: ac.aircraftType,
      aircraftStatus: ac.status,
      isUnassigned: false,
      flights,
      earliestEtdMinutes: earliestEtdOf(byAircraft.get(reg) ?? []),
    });
    byAircraft.delete(reg);
  }

  // 마스터에 없는 aircraftId (이상 데이터)
  for (const [key, schedules] of byAircraft.entries()) {
    if (key === "__unassigned__") continue;
    const flights = schedules
      .map(toBar)
      .filter((b): b is FlightBar => b !== null);
    rows.push({
      key: `orphan-${key}`,
      registrationNo: key,
      isUnassigned: false,
      flights,
      earliestEtdMinutes: earliestEtdOf(schedules),
    });
  }

  // 정렬: 운항 보유 우선 + 가장 빠른 ETD 우선
  rows.sort(compareAircraftRows);

  // 미배정 row (있다면) 마지막
  const unassigned = byAircraft.get("__unassigned__");
  if (unassigned && unassigned.length > 0) {
    const flights = unassigned
      .map(toBar)
      .filter((b): b is FlightBar => b !== null);
    rows.push({
      key: "__unassigned__",
      registrationNo: "—",
      isUnassigned: true,
      flights,
      earliestEtdMinutes: earliestEtdOf(unassigned),
    });
  }

  return rows;
}

interface TodayTimelineViewProps {
  schedules: Schedule[];
  aircrafts: Aircraft[];
  sunriseLeftPct: number | null;
  sunsetLeftPct: number | null;
  nowLeftPct: number | null;
}

export interface TimelineHeaderProps {
  nowLeftPct: number | null;
  nowLabel?: string;
  sunriseLeftPct: number | null;
  sunriseLabel: string | null;
  sunsetLeftPct: number | null;
  sunsetLabel: string | null;
}

/**
 * 시간축 헤더(일출/일몰 라벨 + 06~22 마커 + 현재시각 라벨)를 반환한다.
 * 위젯에서 ScrollArea 밖 고정 영역에 직접 렌더링하기 위해 export.
 */
export function TimelineHeaderBar({
  nowLeftPct,
  nowLabel,
  sunriseLeftPct,
  sunriseLabel,
  sunsetLeftPct,
  sunsetLabel,
}: TimelineHeaderProps) {
  return (
    <TimelineHeader
      nowLeftPct={nowLeftPct}
      nowLabel={nowLabel}
      sunriseLeftPct={sunriseLeftPct}
      sunriseLabel={sunriseLabel}
      sunsetLeftPct={sunsetLeftPct}
      sunsetLabel={sunsetLabel}
    />
  );
}

/**
 * 현재 시각 정보를 포함한 TimelineHeaderProps 를 계산해 반환한다.
 * 위젯이 ScrollArea 밖 고정 헤더에서 useNowMinutesInRange 를 호출하기 위한 hook.
 */
export function useTimelineHeaderProps(
  sunriseMinutes: number | null,
  sunsetMinutes: number | null
): TimelineHeaderProps {
  const now = useNowMinutesInRange();
  const nowLeftPct =
    now === null
      ? null
      : ((now.minutes - TIMELINE_START_HOUR * 60) / (TIMELINE_HOURS * 60)) * 100;
  return {
    nowLeftPct,
    nowLabel: now?.label,
    sunriseLeftPct: minutesToLeftPct(sunriseMinutes),
    sunriseLabel: minutesToClockLabel(sunriseMinutes),
    sunsetLeftPct: minutesToLeftPct(sunsetMinutes),
    sunsetLabel: minutesToClockLabel(sunsetMinutes),
  };
}

export function TodayTimelineView({
  schedules,
  aircrafts,
  sunriseLeftPct,
  sunsetLeftPct,
  nowLeftPct,
}: TodayTimelineViewProps) {
  const rows = buildTimelineRows(schedules, aircrafts);

  // row 안 운항 정렬 (시각화는 left% 로 처리되므로 정렬 자체는 의미가 적지만,
  // 동일 시간대 겹침 시 z-index 자연 순서를 ETD 순으로 보장)
  for (const row of rows) {
    row.flights.sort((a, b) => compareScheduleByEtd(a.schedule, b.schedule));
  }

  return (
    <div className="relative">
      {sunriseLeftPct !== null && (
        <SunLine leftPct={sunriseLeftPct} color={SUNRISE_COLOR} />
      )}
      {sunsetLeftPct !== null && (
        <SunLine leftPct={sunsetLeftPct} color={SUNSET_COLOR} />
      )}
      {nowLeftPct !== null && (
        <NowLine leftPct={nowLeftPct} />
      )}
      {rows.map((row, i) => (
        <TimelineRowView key={row.key} row={row} rowIndex={i} />
      ))}
    </div>
  );
}

function NowLine({ leftPct }: { leftPct: number }) {
  // 라벨 컬럼(120px) 옆 시간축 영역에만 줄을 그어야 한다 — 그래서
  // grid 의 우측 영역 비율(1fr) 안에서만 정확히 위치하도록 wrapper 를 분할.
  // 주의: `inset-0` 로 부모 박스 전체를 채워야 grid 가 두 컬럼 폭을 정확히 계산한다.
  // (`inset-y-0` 만 주면 좌우 width 가 auto 라 컬럼이 0 으로 줄어들어 좌측에 붙는 버그.)
  return (
    <div
      className="pointer-events-none absolute inset-0 grid grid-cols-[120px_1fr] gap-2"
      aria-hidden
    >
      <div />
      <div className="relative">
        <div
          className="absolute inset-y-0 w-px bg-red-500/70 shadow-[0_0_0_1px_rgba(239,68,68,0.15)] transition-[left] duration-1000 ease-linear"
          style={{ left: `${leftPct}%` }}
        />
      </div>
    </div>
  );
}

function SunLine({ leftPct, color }: { leftPct: number; color: string }) {
  // NowLine 과 동일 패턴 — grid 우측 영역에 1px 점선 수직선.
  return (
    <div
      className="pointer-events-none absolute inset-0 grid grid-cols-[120px_1fr] gap-2"
      aria-hidden
    >
      <div />
      <div className="relative">
        <div
          className="absolute inset-y-0 w-px transition-[left] duration-500 ease-out"
          style={{
            left: `${leftPct}%`,
            backgroundImage: `linear-gradient(to bottom, ${color} 0, ${color} 3px, transparent 3px, transparent 5px)`,
            backgroundSize: "100% 5px",
          }}
        />
      </div>
    </div>
  );
}

function TimelineHeader({
  nowLeftPct,
  nowLabel,
  sunriseLeftPct,
  sunriseLabel,
  sunsetLeftPct,
  sunsetLabel,
}: {
  nowLeftPct: number | null;
  nowLabel?: string;
  sunriseLeftPct: number | null;
  sunriseLabel: string | null;
  sunsetLeftPct: number | null;
  sunsetLabel: string | null;
}) {
  // 위쪽 row(h-4): sunrise/sunset 라벨 — 시간 마커와 겹치지 않도록 분리.
  // 아래쪽 row(h-5): 시간 마커 06/08/.../22 + NowLabel(빨강).
  // 부모(위젯)가 ScrollArea 밖 고정 영역에 렌더링하므로 이 컴포넌트는 sticky 를 담당하지 않는다.
  return (
    <div className="grid grid-cols-[120px_1fr] gap-2 pb-1 border-b border-border">
      <div />
      <div className="relative h-9">
        {sunriseLeftPct !== null && sunriseLabel && (
          <span
            className="absolute top-0 -translate-x-1/2 rounded-sm px-1 py-px text-xs font-semibold tabular-nums text-white shadow-sm transition-[left] duration-500 ease-out"
            style={{ left: `${sunriseLeftPct}%`, backgroundColor: SUNRISE_COLOR }}
          >
            {sunriseLabel}
          </span>
        )}
        {sunsetLeftPct !== null && sunsetLabel && (
          <span
            className="absolute top-0 -translate-x-1/2 rounded-sm px-1 py-px text-xs font-semibold tabular-nums text-white shadow-sm transition-[left] duration-500 ease-out"
            style={{ left: `${sunsetLeftPct}%`, backgroundColor: SUNSET_COLOR }}
          >
            {sunsetLabel}
          </span>
        )}
        {TIME_MARKERS.map((hour) => {
          const leftPct =
            ((hour - TIMELINE_START_HOUR) / TIMELINE_HOURS) * 100;
          const isFirst = hour === TIMELINE_START_HOUR;
          const isLast = hour === TIMELINE_END_HOUR;
          return (
            <span
              key={hour}
              className={cn(
                "absolute bottom-0 text-xs tabular-nums text-muted-foreground",
                isLast && "-translate-x-full",
                !isFirst && !isLast && "-translate-x-1/2"
              )}
              style={{ left: `${leftPct}%` }}
            >
              {String(hour).padStart(2, "0")}
            </span>
          );
        })}
        {nowLeftPct !== null && nowLabel && (
          <span
            className="absolute -bottom-0.5 -translate-x-1/2 rounded-sm bg-red-500 px-1 py-px text-xs font-semibold tabular-nums text-white shadow-sm transition-[left] duration-1000 ease-linear"
            style={{ left: `${nowLeftPct}%` }}
          >
            {nowLabel}
          </span>
        )}
      </div>
    </div>
  );
}

interface RowConnector {
  key: string;
  leftPct: number;
  widthPct: number;
}

/**
 * 연결편(trip) 레그 사이의 지상 대기 구간을 커넥터 좌표로 변환한다.
 *
 * 판정 기준은 BE 정본인 tripId + legSequence — collectTripLegs 와 같다. 기체축
 * 휴리스틱(computeConnectedFlights)과 달리 같은 기체의 무관한 자체·정기 운항이
 * 우연히 이어져도 묶이지 않는다.
 *
 * 시간축 밖으로 잘린 편(toBar 에서 clip)은 잘린 막대 끝이 기준이 되므로 화면 안에서
 * 자연스럽게 이어진다. 축 밖으로 완전히 벗어나 막대가 없는 레그는 자연히 빠진다.
 */
function buildRowConnectors(row: TimelineRow): RowConnector[] {
  if (row.flights.length < 2) return [];
  const barBySchedule = new Map(row.flights.map((b) => [b.schedule, b]));
  const out: RowConnector[] = [];
  for (const legs of collectTripChains(row.flights.map((b) => b.schedule))) {
    legs.slice(0, -1).forEach((leg, i) => {
      const prev = barBySchedule.get(leg);
      const next = barBySchedule.get(legs[i + 1]);
      if (!prev || !next) return;
      const prevEnd = prev.leftPct + Math.max(prev.widthPct, MIN_BAR_WIDTH_PCT);
      const gap = next.leftPct - prevEnd;
      if (gap <= 0) return;
      out.push({
        key: `${leg.tripId}-${leg.legSequence ?? i}`,
        leftPct: prevEnd,
        widthPct: gap,
      });
    });
  }
  return out;
}

function TimelineRowView({
  row,
  rowIndex,
}: {
  row: TimelineRow;
  rowIndex: number;
}) {
  const { t } = useLanguage();
  const dim = isDimAircraftStatus(row.aircraftStatus);
  const connectors = buildRowConnectors(row);

  return (
    <div
      className={cn(
        "grid grid-cols-[120px_1fr] gap-2 items-center rounded-md py-1",
        dim && "bg-muted/40"
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5 px-1">
        <span className="flex items-center gap-1.5 text-xs font-medium">
          <span className="truncate">
            {row.isUnassigned ? t(UNASSIGNED) : row.registrationNo}
          </span>
        </span>
        {row.aircraftStatus && (
          <StatusBadge config={FLEET_STATUS} value={row.aircraftStatus} />
        )}
      </div>

      <div className="relative h-8">
        {TIME_MARKERS.map((hour) => {
          if (hour === TIMELINE_START_HOUR || hour === TIMELINE_END_HOUR)
            return null;
          const leftPct =
            ((hour - TIMELINE_START_HOUR) / TIMELINE_HOURS) * 100;
          return (
            <div
              key={hour}
              className="absolute top-0 h-full w-px bg-border/40"
              style={{ left: `${leftPct}%` }}
              aria-hidden
            />
          );
        })}

        <div className="absolute inset-0 rounded-md bg-muted/20" aria-hidden />

        {/* 연결편 커넥터 — 이어 운항하는 편들 사이를 막대 세로중심에 맞춘 선 + 양끝
            눈금으로 잇는다(기단 스케줄과 동일한 형태). 막대보다 DOM 상 앞에 두면
            자연 순서로 막대가 위에 깔리므로 여기선 z-index 를 따로 주지 않는다. */}
        {connectors.map((c) => (
          <div
            key={`conn-${c.key}`}
            data-testid={`today-connector-${c.key}`}
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 border-t border-muted-foreground/90 before:absolute before:top-1/2 before:left-0 before:h-3 before:w-0.5 before:-translate-y-1/2 before:bg-muted-foreground after:absolute after:top-1/2 after:right-0 after:h-3 after:w-0.5 after:-translate-y-1/2 after:bg-muted-foreground"
            style={{ left: `${c.leftPct}%`, width: `${c.widthPct}%` }}
            aria-hidden
          />
        ))}

        {row.flights.map((bar) => (
          <FlightBarView
            key={bar.schedule.id ?? bar.schedule.scheduleNo}
            bar={bar}
            rowIndex={rowIndex}
          />
        ))}
      </div>
    </div>
  );
}

function FlightBarView({
  bar,
  rowIndex,
}: {
  bar: FlightBar;
  rowIndex: number;
}) {
  const { t } = useLanguage();
  const { schedule, leftPct, widthPct, clippedLeft, clippedRight } = bar;
  const { bg, border } = getBarColor(schedule.status);
  // PLANNED 인데 출발 임박(오늘 막대이므로 D-0) = 미확정 위험 → 막대 우상단 빨간 ! 표식.
  const unconfirmed = isConfirmationOverdue(schedule);
  // 날짜 변경으로 새 데이터가 mount 될 때 위→아래로 살짝 채워지는 stagger.
  // 막대 key=schedule.id 라 새 데이터 도착 시점에만 1회 재생(자동 새로고침엔 안 튐).
  const enterDelayMs = Math.min(rowIndex, 8) * 35;

  const tooltipParts = [
    schedule.callsign ?? schedule.scheduleNo ?? "",
    schedule.aircraftId ?? "",
    `${schedule.departureHeliportId ?? "?"} → ${
      schedule.arrivalHeliportId ?? "?"
    }`,
    schedule.etd && schedule.eta
      ? `${formatLocalTime(schedule.etd)} – ${formatLocalTime(schedule.eta)}`
      : "",
  ].filter(Boolean);

  // flightDate 도 함께 넘겨 /schedule 의 list 가 그 날짜 범위로 fetch 되게 한다
  // (그러면 fallbackSchedule lookup 이 성공해 detail 응답 지연/누락 시에도 form 이 즉시 hydrate).
  const href = schedule.id
    ? `/schedule?id=${schedule.id}${
        schedule.flightDate ? `&date=${schedule.flightDate}` : ""
      }`
    : "/schedule";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={href}
          aria-label={tooltipParts.join(" · ")}
          className={cn(
            "absolute top-1 bottom-1 flex items-center gap-1 overflow-hidden rounded-sm border px-1.5 text-xs font-medium transition-all hover:shadow-md",
            "animate-in fade-in slide-in-from-left-1 duration-300",
            bg,
            border,
            clippedLeft && "rounded-l-none",
            clippedRight && "rounded-r-none"
          )}
          style={{
            left: `${leftPct}%`,
            width: `${Math.max(widthPct, MIN_BAR_WIDTH_PCT)}%`,
            // 지연 동안 시작 상태(투명)를 유지하도록 backwards — 그래야 깜빡임이 없다.
            animationDelay: enterDelayMs ? `${enterDelayMs}ms` : undefined,
            animationFillMode: enterDelayMs ? "backwards" : undefined,
          }}
        >
          <span className="truncate">
            {schedule.callsign ?? schedule.scheduleNo ?? "—"}
          </span>
          {/* Link 에 overflow-hidden 이 걸려 있어 막대 밖으로 못 빼므로 안쪽 우상단에 배치. */}
          {unconfirmed && (
            <span
              className="absolute top-0 right-0.5 text-xs font-bold leading-none text-destructive"
              aria-hidden
            >
              !
            </span>
          )}
        </Link>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        hideArrow
        className="bg-popover text-popover-foreground border border-border shadow-md"
      >
        <div className="space-y-1">
          {tooltipParts.map((part, i) => (
            <p
              key={i}
              // 콜사인·기체 등록번호·ICAO 코드·시각 — 모두 식별자/시각이라 §7 규칙대로 모노스페이스.
              className={
                i === 0 ? "font-semibold" : "font-mono text-xs opacity-80"
              }
            >
              {part}
            </p>
          ))}
          <p className="text-xs opacity-70">{t(SCHEDULE_NAV_HINT)}</p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
