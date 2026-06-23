// W&B Sheet 작성 타이밍 — 예정 출발(ETD) 기준 권장 작성 창 판정.
//
// 규정: W&B 는 예정 출발 2시간 전 ~ 1시간 30분 전 사이에 작성한다.
// 강제 차단(hard gate)이 아니라 advisory(안내) — 예외 운항·정정 재작성을 막지 않는다.
// BE 무관, FE 전용. ETD 는 Schedule.etd("HH:mm[:ss]") + flightDate("yyyy-MM-dd") 로 시점 구성.

/** 권장 작성 창 — 출발 전 분. open(2h) ~ close(1.5h). */
export const WB_WINDOW_OPEN_MIN = 120;
export const WB_WINDOW_CLOSE_MIN = 90;
/** 출발 임박 임계(분). */
export const WB_IMMINENT_MIN = 30;

export type WbTimingStatus =
  | "too-early" // 권장 창 이전 (출발 2시간 초과 남음)
  | "recommended" // 권장 창 (2h~1.5h 전)
  | "past-window" // 권장 창 지남, 아직 작성 가능 (1.5h~임박)
  | "imminent" // 출발 임박 (30분 이내)
  | "departed" // 이미 출발 시각 지남
  | "unknown"; // ETD/flightDate 없음·파싱 불가

export interface WbTimingResult {
  status: WbTimingStatus;
  /** 출발까지 남은 분(음수면 지남). 계산 불가면 null. */
  minutesUntil: number | null;
}

/** flightDate("yyyy-MM-dd") + etd("HH:mm[:ss]") → 로컬 출발 Date. 불가면 null. */
function parseDeparture(
  flightDate: string | null | undefined,
  etd: string | null | undefined,
): Date | null {
  if (!flightDate || !etd) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(flightDate)) return null;
  const hhmm = etd.slice(0, 5);
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const d = new Date(`${flightDate}T${hhmm}:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * 작성 타이밍 판정. now 는 호출부에서 주입(테스트 가능). 로컬 wall-clock 기준.
 */
export function computeWbTiming(
  flightDate: string | null | undefined,
  etd: string | null | undefined,
  now: Date,
): WbTimingResult {
  const dep = parseDeparture(flightDate, etd);
  if (!dep) return { status: "unknown", minutesUntil: null };

  const minutesUntil = Math.round((dep.getTime() - now.getTime()) / 60_000);
  let status: WbTimingStatus;
  if (minutesUntil < 0) status = "departed";
  else if (minutesUntil <= WB_IMMINENT_MIN) status = "imminent";
  else if (minutesUntil < WB_WINDOW_CLOSE_MIN) status = "past-window";
  else if (minutesUntil <= WB_WINDOW_OPEN_MIN) status = "recommended";
  else status = "too-early";
  return { status, minutesUntil };
}
