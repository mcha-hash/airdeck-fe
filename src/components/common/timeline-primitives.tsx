"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";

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

/**
 * 세로 텍스트(writing-mode: vertical-rl)를 표시할 최소 운항시간(분).
 * BarCallsignLabel 내부에서 실제 픽셀 너비로 가로/세로를 판단하므로,
 * 이 값은 "너무 좁아서 세로 한 글자도 안 들어가는" 절대 최소치로만 사용.
 * - 1·3·7일 뷰: 대략 5px 이상(세로 텍스트 1글자)에 해당하는 분 단위 기준
 * - 30일 뷰: 적용 안 함
 */
export const VERTICAL_TEXT_THRESHOLD_BY_DURATION: Record<number, number> = {
  1: 15,
  3: 30,
  7: 60,
  30: Infinity,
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
    // warning 시맨틱 토큰(dark: 중복 제거 — 변수가 모드별 색상 처리)
    bg: "bg-warning/30",
    border: "border-warning/70",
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
    // success 시맨틱 토큰(dark: 중복 제거)
    bg: "bg-success/35",
    border: "border-success/80",
  },
  FINISHED: {
    bg: "bg-purple-500/30 dark:bg-purple-400/30",
    border: "border-purple-600/70 dark:border-purple-400/70",
  },
  CANCELED: {
    // destructive 시맨틱 토큰(dark: 중복 제거)
    bg: "bg-destructive/30",
    border: "border-destructive/70",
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
 * 오늘 컬럼에만 절대배치되는 현재 시각 세로선 — 자체 60초 tick(useNow)으로 갱신되어
 * 이 컴포넌트만 리렌더되고, 부모 그리드(크루×일수/기체×일수)는 재렌더되지 않는다.
 * 부모는 이미 오늘 날짜인 셀에서만 이 컴포넌트를 렌더링하도록 게이팅해야 한다(dateStr === todayStr).
 */
export function NowIndicatorLine() {
  const now = useNow(60_000);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return (
    <div
      className="absolute top-0 bottom-0 w-0.5 bg-red-500/70 pointer-events-none z-[5]"
      style={{ left: `${(nowMinutes / 1440) * 100}%` }}
    />
  );
}

/**
 * HourLabelsBand 의 "오늘 컬럼" 전용 wrapper — 자체 60초 tick 으로 현재 시각 배지만 갱신한다.
 * 부모는 오늘 날짜인 헤더 셀에서만 이 컴포넌트를 쓰고, 그 외 날짜는 HourLabelsBand 를 그대로 사용한다.
 */
export function HourLabelsBandNow({
  markers,
}: {
  markers: readonly number[];
}) {
  const now = useNow(60_000);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return <HourLabelsBand markers={markers} nowMinutes={nowMinutes} />;
}

/**
 * 바 내부 텍스트 — 실제 픽셀 폭 측정해 잘릴 경우 텍스트 대신 "..." 만 표기.
 * (truncate 의 "R..." 같은 단일 문자 + ellipsis 패턴 방지)
 * hideWhenTruncated: 폭 부족 시 "..." 도 생략하고 빈 칸으로 (여러 행 중 한 행만 "..." 표기시 사용)
 *
 * @deprecated 운항 bar callsign 표시에는 BarCallsignLabel 을 단독으로 사용하세요.
 * 이 컴포넌트는 bar 외부 일반 텍스트 truncation 용으로만 사용.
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
 * 노선 (출발 ↔ 도착) 양극 정렬 — bar 의 좌·우 끝 14px 폭에 별도 영역으로 배치.
 * - dep (좌): writing-mode vertical-rl → 위에서 아래로 흐름 (출발)
 * - arr (우): writing-mode sideways-lr → 아래에서 위로 흐름 (도착)
 *
 * bar 박스는 좌우 padding 0 (callsign 자체가 mx-3.5 로 안쪽 제한). 따라서 inset-0 = bar 의 좌우 끝에 붙음.
 * 사이드 영역은 약한 배경 + 안쪽 구분선으로 callsign 영역과 시각 구분.
 */
export function RouteCodesFit({ dep, arr }: { dep: string; arr: string }) {
  // bottom-[5px] — bar 하단 F/W/B 문서 strip(h-[5px]) 영역 침범 금지
  return (
    <div className="absolute inset-0 pointer-events-none" aria-hidden>
      {/* dep 영역 — 좌측 */}
      <div className="absolute top-0 bottom-[5px] left-0 w-[calc(14px*var(--font-scale,1))] flex items-center justify-center bg-foreground/5 border-r border-border/40 rounded-l-sm">
        <span
          className="text-xs font-mono leading-none whitespace-nowrap text-foreground/80"
          style={{ writingMode: "vertical-rl" }}
        >
          {dep}
        </span>
      </div>
      {/* arr 영역 — 우측 */}
      <div className="absolute top-0 bottom-[5px] right-0 w-[calc(14px*var(--font-scale,1))] flex items-center justify-center bg-foreground/5 border-l border-border/40 rounded-r-sm">
        <span
          className="text-xs font-mono leading-none whitespace-nowrap text-foreground/80"
          style={{ writingMode: "sideways-lr" }}
        >
          {arr}
        </span>
      </div>
    </div>
  );
}

// ─── 바 callsign 라벨 (가로/세로 자동 전환) ─────────────────────────────────

/**
 * 운항 블록(bar) 안에 callsign 을 표시하는 컴포넌트.
 * 실제 픽셀 너비를 ResizeObserver 로 측정해 가로/세로/숨김을 단일 로직으로 결정한다.
 *
 * RouteCodesFit(양 끝 14px 사이드 영역) 유무를 `hasSidePanels` 로 전달하면
 * 컴포넌트 내부에서 inset-x-[14px] 을 자동 적용해 정확한 중앙 정렬을 보장.
 *
 * 가로/세로/숨김 결정 기준:
 *   - 가로 fit (텍스트 자연 폭 ≤ 컨테이너 폭) → 가로
 *   - 가로 fit 불가 + 컨테이너 폭 ≥ MIN_VERTICAL_PX → 세로
 *   - 너무 좁음 → 숨김
 *   - durationDays === 30 → 항상 숨김
 *
 * - pointer-events-none 으로 FlightPopover hover 를 차단하지 않음
 */
const MIN_VERTICAL_PX = 8; // 세로 텍스트 최소 너비(px)

export function BarCallsignLabel({
  text,
  durationDays,
  hasSidePanels = false,
}: {
  text: string;
  durationDays: number;
  /**
   * true: RouteCodesFit(양 끝 14px) 과 함께 사용 중.
   * callsign 영역을 inset-x-[14px] 로 제한해 정확한 가운데 정렬 보장.
   */
  hasSidePanels?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  // "horizontal" | "vertical" | "hidden"
  const [mode, setMode] = React.useState<"horizontal" | "vertical" | "hidden">(
    "hidden",
  );

  React.useLayoutEffect(() => {
    // 30일 뷰는 무조건 숨김
    if (durationDays === 30) {
      setMode("hidden");
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const containerW = el.clientWidth;

      if (containerW <= 0) {
        setMode("hidden");
        return;
      }

      // 텍스트 자연 폭 측정 — 10px font 기준으로 일관되게 측정
      const probe = document.createElement("span");
      probe.style.cssText =
        "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0;font-size:10px;font-weight:700;line-height:1;";
      probe.textContent = text || "";
      el.appendChild(probe);
      const textW = probe.scrollWidth;
      el.removeChild(probe);

      if (textW <= containerW) {
        setMode("horizontal");
      } else if (containerW >= MIN_VERTICAL_PX) {
        setMode("vertical");
      } else {
        setMode("hidden");
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, durationDays]);

  // 컨테이너는 항상 렌더 — ResizeObserver 타깃이 필요.
  // hasSidePanels=true: RouteCodesFit 의 양 끝 14px 사이드 영역과 함께 쓸 때 — 가운데 영역만 측정·표시.
  // bottom-[5px] — bar 하단 F/W/B 문서 strip(h-[5px]) 영역 침범 금지
  return (
    <div
      ref={containerRef}
      className={cn(
        "absolute top-0 bottom-[5px] flex items-center justify-center pointer-events-none overflow-hidden",
        hasSidePanels ? "inset-x-[calc(14px*var(--font-scale,1))]" : "inset-x-0",
      )}
      aria-hidden
    >
      {mode === "horizontal" && (
        <span className="text-xs font-bold leading-none text-foreground whitespace-nowrap">
          {text}
        </span>
      )}
      {mode === "vertical" && (
        <span
          className="text-xs font-bold leading-none text-foreground whitespace-nowrap"
          // sideways-lr: 글자가 반시계 90° 회전 → 아래에서 위로 읽힘
          style={{ writingMode: "sideways-lr" }}
        >
          {/* 세로 모드는 bar 높이(56px) 안에 7글자가 한계 — 초과분은 뒤에서 잘라 hide */}
          {(text ?? "").slice(0, 7)}
        </span>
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
