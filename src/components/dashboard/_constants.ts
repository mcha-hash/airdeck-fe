// Dashboard 전역 상수.
// Phase 1 은 Asia/Seoul 고정. Phase 2 에서 app_setting.timezone 으로 교체.
export const TZ = "Asia/Seoul" as const;

// 간트 타임라인 시간축 범위 (06:00 ~ 22:00)
export const TIMELINE_START_HOUR = 6;
export const TIMELINE_END_HOUR = 22;
export const TIMELINE_HOURS = TIMELINE_END_HOUR - TIMELINE_START_HOUR; // 16

/**
 * 현재 시점의 Asia/Seoul 기준 YYYY-MM-DD 문자열을 반환.
 * BE 의 flightDate / startDate / endDate 가 모두 ISO date 문자열이라 그에 맞춤.
 */
export function todayInTz(): string {
  const now = new Date();
  // ko-KR 24시 표기 + Asia/Seoul 기준 → "YYYY. MM. DD." → 정규화
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  // en-CA 는 YYYY-MM-DD 로 깔끔하게 떨어진다.
  return parts;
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

/**
 * 현재 시각(Asia/Seoul) 을 자정 기준 분 단위로 반환.
 * 호출부에서 1분 단위 자동 갱신이 필요하면 별도 useEffect/setInterval 로 트리거.
 */
export function nowMinutesInTz(): number {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.format(new Date()).split(":");
  const hh = Number.parseInt(parts[0] ?? "", 10);
  const mm = Number.parseInt(parts[1] ?? "", 10);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return 0;
  return hh * 60 + mm;
}
