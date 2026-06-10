// Dashboard 전역 상수.
// 공용 시각 유틸(TZ/todayInTz/localTimeToMinutes)은 src/lib/tz.ts 로 승격됨.
// 기존 `./_constants` 임포트 호환을 위해 그대로 re-export 한다.
import { TZ, todayInTz, localTimeToMinutes } from "@/lib/tz";
export { TZ, todayInTz, localTimeToMinutes };

// 간트 타임라인 시간축 범위 (06:00 ~ 22:00)
export const TIMELINE_START_HOUR = 6;
export const TIMELINE_END_HOUR = 22;
export const TIMELINE_HOURS = TIMELINE_END_HOUR - TIMELINE_START_HOUR; // 16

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
