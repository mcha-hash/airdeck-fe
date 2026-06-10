// 시간대(Asia/Seoul) 기준 공용 날짜·시각 유틸.
// Phase 1 은 Asia/Seoul 고정. Phase 2 에서 app_setting.timezone 으로 교체.
// (구 위치: components/dashboard/_constants.ts — 여러 모듈 공유로 lib 로 승격, _constants 가 re-export)
export const TZ = "Asia/Seoul" as const;

/**
 * 현재 시점의 Asia/Seoul 기준 YYYY-MM-DD 문자열을 반환.
 * BE 의 flightDate / startDate / endDate 가 모두 ISO date 문자열이라 그에 맞춤.
 */
export function todayInTz(): string {
  const now = new Date();
  // en-CA 는 YYYY-MM-DD 로 깔끔하게 떨어진다.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * "HH:mm:ss" 또는 "HH:mm" 문자열을 분 단위 정수로 변환. 잘못된 입력은 undefined.
 */
export function localTimeToMinutes(time?: string): number | undefined {
  if (!time) return undefined;
  const [h, m] = time.split(":");
  const hour = Number.parseInt(h ?? "", 10);
  const minute = Number.parseInt(m ?? "", 10);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return undefined;
  return hour * 60 + minute;
}
