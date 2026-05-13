"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import {
  SCHEDULE_STATUS,
  FLEET_STATUS,
  getTimelineBarClass,
} from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { formatLocalTime, type Schedule } from "@/services/schedule";
import type { Aircraft } from "@/services/aircraft";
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

type LangMap = { ko: string; en: string };

const UNASSIGNED: LangMap = { ko: "미배정", en: "Unassigned" };

const TIME_MARKERS = [6, 8, 10, 12, 14, 16, 18, 20, 22];
const TIMELINE_START_MIN = TIMELINE_START_HOUR * 60;
const TIMELINE_END_MIN = TIMELINE_END_HOUR * 60;
const TIMELINE_TOTAL_MIN = TIMELINE_HOURS * 60;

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
}

export function TodayTimelineView({
  schedules,
  aircrafts,
}: TodayTimelineViewProps) {
  const rows = buildTimelineRows(schedules, aircrafts);
  const now = useNowMinutesInRange();

  // row 안 운항 정렬 (시각화는 left% 로 처리되므로 정렬 자체는 의미가 적지만,
  // 동일 시간대 겹침 시 z-index 자연 순서를 ETD 순으로 보장)
  for (const row of rows) {
    row.flights.sort((a, b) => compareScheduleByEtd(a.schedule, b.schedule));
  }

  const nowLeftPct =
    now === null
      ? null
      : ((now.minutes - TIMELINE_START_HOUR * 60) / (TIMELINE_HOURS * 60)) *
        100;

  return (
    <div className="relative flex flex-col gap-1">
      <TimelineHeader nowLeftPct={nowLeftPct} nowLabel={now?.label} />
      <div className="relative">
        {nowLeftPct !== null && (
          <NowLine leftPct={nowLeftPct} />
        )}
        {rows.map((row) => (
          <TimelineRowView key={row.key} row={row} />
        ))}
      </div>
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
          className="absolute inset-y-0 w-px bg-red-500/70 shadow-[0_0_0_1px_rgba(239,68,68,0.15)]"
          style={{ left: `${leftPct}%` }}
        />
      </div>
    </div>
  );
}

function TimelineHeader({
  nowLeftPct,
  nowLabel,
}: {
  nowLeftPct: number | null;
  nowLabel?: string;
}) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-2 pb-1 border-b border-border">
      <div />
      <div className="relative h-5">
        {TIME_MARKERS.map((hour) => {
          const leftPct =
            ((hour - TIMELINE_START_HOUR) / TIMELINE_HOURS) * 100;
          const isFirst = hour === TIMELINE_START_HOUR;
          const isLast = hour === TIMELINE_END_HOUR;
          return (
            <span
              key={hour}
              className={cn(
                "absolute top-0 text-xs tabular-nums text-muted-foreground",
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
            className="absolute -top-0.5 -translate-x-1/2 rounded-sm bg-red-500 px-1 py-px text-xs font-semibold tabular-nums text-white shadow-sm"
            style={{ left: `${nowLeftPct}%` }}
          >
            {nowLabel}
          </span>
        )}
      </div>
    </div>
  );
}

function TimelineRowView({ row }: { row: TimelineRow }) {
  const { t } = useLanguage();
  const dim = isDimAircraftStatus(row.aircraftStatus);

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

        {row.flights.map((bar) => (
          <FlightBarView
            key={bar.schedule.id ?? bar.schedule.scheduleNo}
            bar={bar}
          />
        ))}
      </div>
    </div>
  );
}

function FlightBarView({ bar }: { bar: FlightBar }) {
  const { schedule, leftPct, widthPct, clippedLeft, clippedRight } = bar;
  const { bg, border } = getTimelineBarClass(SCHEDULE_STATUS, schedule.status);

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
    <Link
      href={href}
      aria-label={tooltipParts.join(" · ")}
      className={cn(
        "absolute top-1 bottom-1 flex items-center gap-1 overflow-hidden rounded-sm border px-1.5 text-xs font-medium transition-colors hover:brightness-95",
        bg,
        border,
        clippedLeft && "rounded-l-none",
        clippedRight && "rounded-r-none"
      )}
      style={{
        left: `${leftPct}%`,
        width: `${Math.max(widthPct, 1.5)}%`,
      }}
    >
      <span className="truncate">
        {schedule.callsign ?? schedule.scheduleNo ?? "—"}
      </span>
    </Link>
  );
}
