"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

// ─── 드래그 상수 ─────────────────────────────────────────────────────────────

/** 드래그 스냅 단위 (분) — 헬기 ops 실무 15분 슬롯 기준 */
export const SNAP_MIN = 15;

/** 드래그 임계값 (px) — 이 이상 이동해야 실제 드래그로 인식, 미만이면 Popover 클릭으로 처리 */
export const DRAG_THRESHOLD_PX = 3;

/** 드래그로 시각을 수정할 수 없는 상태들 (운항 중·완료·취소는 잠금) */
export const LOCKED_STATUSES = new Set(["IN_FLIGHT", "FINISHED", "CANCELED"]);

// ─── 뷰 모드별 시간 마커 ─────────────────────────────────────────────────────

/**
 * 뷰 모드(durationDays)별 시간 마커 — 헤더 라벨·셀 내부 vertical grid line 모두 같은 배열 사용.
 * 1일: 매 2시간 (12개), 3일: 매 6시간 (4개), 7일: 매 12시간 (2개), 30일: 없음(셀 폭 부족)
 */
export const HOUR_MARKERS_BY_DURATION: Record<number, readonly number[]> = {
  1: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22],
  3: [0, 6, 12, 18],
  7: [0, 12],
  30: [],
};

export function getHourMarkers(durationDays: number): readonly number[] {
  return HOUR_MARKERS_BY_DURATION[durationDays] ?? HOUR_MARKERS_BY_DURATION[7];
}

/**
 * 바 안에 텍스트(callsign 등) 를 표기하기 위한 최소 운항시간(분). 미달이면 색만.
 * EllipsisIfTruncated 가 실측 폭 기반 fallback("...") 을 처리하므로 비교적 짧게 설정.
 * (fleet-schedule-timeline 표준값. crew-schedule 은 자체 임계값 사용 가능)
 */
export const TEXT_THRESHOLD_BY_DURATION: Record<number, number> = {
  1: 30,
  3: 60,
  7: 90,
  30: 180,
};

// ─── 분/시각 변환 헬퍼 ───────────────────────────────────────────────────────

/** "HH:mm" → 분 단위 */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

/** 분 → "HH:mm" 문자열 (0~1439 정규화, 음수·24h 초과 모두 modulo) */
export function minutesToTimeStr(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** 현 시각의 분 단위 (자정 기준) */
export function currentMinutesOfDay(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * ATD/ATA 와 ETD/ETA 의 분 차이 자정 wrap 보정.
 * 같은 날 기준이라도 ATD 가 익일 새벽으로 wrap 되면 actualMin < plannedMin 로 음수로 보임.
 * |diff| > 12h 인 경우 wrap 으로 추정하여 ±1440 보정.
 */
export function normalizeWrappedDiff(diffMin: number): number {
  if (diffMin > 720) return diffMin - 1440;
  if (diffMin < -720) return diffMin + 1440;
  return diffMin;
}

// ─── 타임라인 바 색상 (status 별) ────────────────────────────────────────────

/** 타임라인 바 전용 진한 톤 — 작은 셀에서도 색 식별이 쉽도록 bg /30, border /70 적용 */
export const TIMELINE_BAR_COLORS: Record<
  string,
  { bg: string; border: string }
> = {
  PENDING: {
    bg: "bg-yellow-500/30 dark:bg-yellow-400/30",
    border: "border-yellow-600/70 dark:border-yellow-400/70",
  },
  PLANNED: {
    bg: "bg-gray-400/40 dark:bg-gray-400/30",
    border: "border-gray-500/70 dark:border-gray-400/70",
  },
  CONFIRMED: {
    bg: "bg-blue-500/30 dark:bg-blue-400/30",
    border: "border-blue-600/70 dark:border-blue-400/70",
  },
  IN_FLIGHT: {
    bg: "bg-green-500/35 dark:bg-green-400/30",
    border: "border-green-600/80 dark:border-green-400/70",
  },
  FINISHED: {
    bg: "bg-purple-500/30 dark:bg-purple-400/30",
    border: "border-purple-600/70 dark:border-purple-400/70",
  },
  CANCELED: {
    bg: "bg-red-500/30 dark:bg-red-400/30",
    border: "border-red-600/70 dark:border-red-400/70",
  },
};

export const DEFAULT_BAR_COLOR = {
  bg: "bg-gray-400/40 dark:bg-gray-400/30",
  border: "border-gray-500/70 dark:border-gray-400/70",
};

export const getBarColor = (status: string | undefined) =>
  TIMELINE_BAR_COLORS[(status ?? "").toUpperCase()] ?? DEFAULT_BAR_COLOR;

// ─── 표현 컴포넌트 ───────────────────────────────────────────────────────────

/**
 * 날짜 헤더 셀 안의 시간 라벨 띠 — 절대좌표 % 위치로 marker hour 배치.
 * 오늘 셀에는 nowMinutes 위치에 현재 시각 배지 추가.
 */
export function HourLabelsBand({
  markers,
  nowMinutes,
}: {
  markers: readonly number[];
  nowMinutes?: number;
}) {
  return (
    <div className="relative h-5 w-full border-t border-border/40 bg-muted/30 pointer-events-none">
      {markers.map((h) => (
        <span
          key={h}
          className="absolute top-0.5 -translate-x-1/2 text-xs font-mono tabular-nums text-muted-foreground/70 leading-none"
          style={{ left: `${(h / 24) * 100}%` }}
        >
          {String(h).padStart(2, "0")}
        </span>
      ))}
      {nowMinutes != null && (
        <span
          className="absolute top-0.5 -translate-x-1/2 z-10 px-1 rounded-sm bg-red-500 text-white text-xs font-mono tabular-nums leading-none py-0.5 shadow-sm"
          style={{ left: `${(nowMinutes / 1440) * 100}%` }}
        >
          {String(Math.floor(nowMinutes / 60)).padStart(2, "0")}:
          {String(nowMinutes % 60).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}

/**
 * 바 내부 텍스트 — 실제 픽셀 폭 측정해 잘릴 경우 텍스트 대신 "..." 만 표기.
 * (truncate 의 "R..." 같은 단일 문자 + ellipsis 패턴 방지)
 * hideWhenTruncated: 폭 부족 시 "..." 도 생략하고 빈 칸으로 (여러 행 중 한 행만 "..." 표기시 사용)
 */
export function EllipsisIfTruncated({
  text,
  className,
  hideWhenTruncated = false,
}: {
  text: string;
  className?: string;
  hideWhenTruncated?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [truncated, setTruncated] = React.useState(false);

  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.whiteSpace = "nowrap";
      probe.style.left = "0";
      probe.style.top = "0";
      probe.textContent = text;
      el.appendChild(probe);
      setTruncated(probe.scrollWidth > el.clientWidth);
      el.removeChild(probe);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  if (truncated && hideWhenTruncated) {
    return (
      <div
        ref={containerRef}
        className={cn(
          "relative w-full max-w-full overflow-hidden whitespace-nowrap pointer-events-none",
          className,
        )}
        style={{ height: 0, margin: 0 }}
        aria-hidden
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full max-w-full overflow-hidden whitespace-nowrap text-center",
        className,
      )}
    >
      {truncated ? "..." : text}
    </div>
  );
}

/** 데이터 셀(행 × 일자) 내부에 vertical guide line — 0시는 좌측 border 와 겹치므로 제외 */
export function HourGridLines({ markers }: { markers: readonly number[] }) {
  return (
    <>
      {markers
        .filter((h) => h > 0)
        .map((h) => (
          <div
            key={h}
            className="absolute top-0 bottom-0 w-px bg-border/40 pointer-events-none"
            style={{ left: `${(h / 24) * 100}%` }}
          />
        ))}
    </>
  );
}

/**
 * 노선 (출발 ↔ 도착) 양극 정렬 — 컨테이너에 자연 width 가 들어가지 않으면 전체 숨김.
 * "..." 표기 없이 깔끔하게: 들어가면 둘 다 보이고, 한 글자라도 잘리면 둘 다 숨김.
 */
export function RouteCodesFit({ dep, arr }: { dep: string; arr: string }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [fits, setFits] = React.useState(true);

  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.whiteSpace = "nowrap";
      probe.style.left = "0";
      probe.style.top = "0";
      // gap-1(4px) + 양 끝 코드. justify-between 효과상 자연 폭은 dep+arr+gap.
      probe.className = "text-xs font-mono leading-none";
      probe.textContent = `${dep}  ${arr}`;
      el.appendChild(probe);
      setFits(probe.scrollWidth <= el.clientWidth);
      el.removeChild(probe);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dep, arr]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full overflow-hidden whitespace-nowrap mt-0.5",
        !fits && "h-0 mt-0",
      )}
      aria-hidden={!fits}
    >
      {fits && (
        <div className="flex items-center justify-between gap-1 text-xs font-mono leading-none">
          <span>{dep}</span>
          <span>{arr}</span>
        </div>
      )}
    </div>
  );
}

// ─── 바 좌표 계산 ────────────────────────────────────────────────────────────

/**
 * schedule.etd / eta 로부터 타임라인 바의 left/width % 와 분 단위 시작·길이 계산.
 * Schedule 타입 의존성 회피를 위해 etd/eta 문자열만 받음. (formatLocalTime 적용된 "HH:mm" 또는 "HH:mm:ss")
 */
export function computeBarPosition(etdStr: string, etaStr: string) {
  const startMinutes = timeToMinutes(etdStr);
  const endMinutes = timeToMinutes(etaStr);
  let duration = endMinutes - startMinutes;
  if (duration < 0) duration += 24 * 60;
  const total = 24 * 60;
  return {
    style: {
      left: `${(startMinutes / total) * 100}%`,
      width: `${(duration / total) * 100}%`,
    } as React.CSSProperties,
    durationMinutes: duration,
    startMinutes,
  };
}
