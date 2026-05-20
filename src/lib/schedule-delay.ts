// 운항 스케줄 지연 계산 — schedule-list-panel / schedule-card 공유 헬퍼.
//
// BE 의 delayMinutes 가 자정 wrap 시 modulo 1440 으로 잘못 계산되는 케이스
// (예: ETD 07:00 / ATD 06:59 → 1439m) 를 우회하기 위해 FE 에서 직접 계산.
//
// 시각(HH:mm 또는 HH:mm:ss) 두 개의 분 단위 차이를 반환.
// - 양수: 지연 (planned 보다 늦음)
// - 0: 정시
// - 음수: 조기 (planned 보다 빠름)
// - null: 비교 불가 (둘 중 하나 없음 또는 파싱 실패)
//
// 자정 wrap 보정: 12시간 이상 차이가 나면 반대 방향으로 24시간 보정.

// 정시(on-time) 허용 범위 (분). |diff| ≤ 이 값이면 정시 처리.
// 추후 user-settings(BE) 에 `onTimeThresholdMin` 필드 추가되면 이 상수를 대체.
export const ON_TIME_THRESHOLD_MIN = 10;

export function isOnTime(mins: number | null): boolean {
  return mins !== null && Math.abs(mins) <= ON_TIME_THRESHOLD_MIN;
}
export function computeDelay(
  planned: string | undefined | null,
  actual: string | undefined | null
): number | null {
  if (!planned || !actual) return null;
  const p = planned.split(":");
  const a = actual.split(":");
  if (p.length < 2 || a.length < 2) return null;
  const ph = Number(p[0]);
  const pm = Number(p[1]);
  const ah = Number(a[0]);
  const am = Number(a[1]);
  if ([ph, pm, ah, am].some((v) => !Number.isFinite(v))) return null;
  let diff = ah * 60 + am - (ph * 60 + pm);
  if (diff > 12 * 60) diff -= 24 * 60;
  else if (diff < -12 * 60) diff += 24 * 60;
  return diff;
}
