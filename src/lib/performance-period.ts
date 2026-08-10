/**
 * 실적 조회 탭(기단·승무원) 공용 기간 헬퍼.
 * 두 탭이 같은 기간 해석·같은 시간 표기를 쓰도록 한 곳에 모은다.
 */

/** 진입 시 기본 조회 구간 (오늘 포함 최근 30일). */
export const DEFAULT_RANGE_DAYS = 30;

/** "YYYY-MM-DD" 를 days 만큼 이동. UTC 자정 기준이라 DST·로컬 오프셋 영향 없음. */
export function shiftDate(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 양끝 포함 일수. BE 의 "요청 N일" 계산과 동일하게 맞춘다. */
export function rangeDays(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.floor((b - a) / 86_400_000) + 1;
}

/** 분 → "1h 20m" / "45m". 0 이하는 "0m". */
export function formatMinutes(mins: number): string {
  if (mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}
