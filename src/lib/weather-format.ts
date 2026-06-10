// 기상 시각화 공용 헬퍼 — 대시보드 today-weather-strip 과 운항 노선 미리보기(route-map)
// 양쪽에서 공유. 풍속 임계·심각도 색·온도 색 매핑 + 노선 측풍 분해·시각 선택 등 순수 함수.

import type { HourlyWeatherPoint } from "@/services/weather";
import { localTimeToMinutes } from "@/lib/tz";

// 헬기 운항 기준 주의/경고 풍속 임계값(kt).
export const WIND_CAUTION_KT = 25;
export const WIND_WARNING_KT = 35;
// calm 판정(kt) — 이하면 화살표 대신 점.
export const WIND_CALM_KT = 1;
// 돌풍 표기 임계 — 평균 풍속보다 이만큼 이상 클 때만 G## 노출 (노이즈 억제).
export const WIND_GUST_DELTA_KT = 5;

export type WindSeverity = "warn" | "caution" | "none";

// 풍속·돌풍 최댓값 기준 심각도 판정.
export function windSeverity(speed: number, gust: number): WindSeverity {
  const max = Math.max(speed, gust);
  if (max >= WIND_WARNING_KT) return "warn";
  if (max >= WIND_CAUTION_KT) return "caution";
  return "none";
}

// 풍속(kt) → 화살표 불투명도. 약풍 흐릿 → 강풍 진하게(0kt 0.3 → ≥20kt 1.0).
export function windOpacity(kt: number): number {
  return 0.3 + Math.min(1, kt / 20) * 0.7;
}

// 심각도 → Tailwind 텍스트 색 클래스 (warn=red / caution=amber / none=foreground).
export function windSeverityTextClass(sev: WindSeverity): string {
  return sev === "warn"
    ? "text-red-600 dark:text-red-400"
    : sev === "caution"
      ? "text-amber-600 dark:text-amber-400"
      : "text-foreground";
}

// 온도 → OKLCH 색상. 0°C(blue) → 30°C(red) 절대 기준 매핑.
// OKLCH hue: 240=blue → 200=cyan → 160=green → 100=yellow → 50=orange → 25=red
const TEMP_COLOR_MIN = 0;
const TEMP_COLOR_MAX = 30;
function tempToHue(temp: number): number {
  const norm = Math.max(
    0,
    Math.min(1, (temp - TEMP_COLOR_MIN) / (TEMP_COLOR_MAX - TEMP_COLOR_MIN)),
  );
  return 240 - norm * 215; // 240 → 25
}
export function tempToColor(temp: number, alpha = 1): string {
  const hue = tempToHue(temp).toFixed(0);
  return alpha < 1
    ? `oklch(0.68 0.16 ${hue} / ${alpha})`
    : `oklch(0.68 0.16 ${hue})`;
}

// "HH:mm" 에 가장 가까운 시각의 시간별 포인트 선택. 없으면 null.
export function pickHourPoint(
  points: HourlyWeatherPoint[],
  hhmm: string | null | undefined,
): HourlyWeatherPoint | null {
  if (!points.length) return null;
  const min = hhmm ? localTimeToMinutes(hhmm) : undefined;
  if (min === undefined) return null;
  const targetHour = min / 60;
  let best = points[0];
  let bestDiff = Math.abs(best.hour - targetHour);
  for (const p of points) {
    const d = Math.abs(p.hour - targetHour);
    if (d < bestDiff) {
      best = p;
      bestDiff = d;
    }
  }
  return best;
}

// 대권 방위각 from→to (deg, 0=북, 시계방향).
export function bearingDeg(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLon = toRad(to.lon - from.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export interface WindComponents {
  /** + 정풍(맞바람) / − 배풍(뒷바람), kt */
  headwind: number;
  /** 측풍 크기(kt, 절댓값) */
  crosswind: number;
  /** 측풍이 불어오는 쪽 (진행방향 기준 L/R). calm 이면 null */
  crossSide: "L" | "R" | null;
}

// 노선 진행방향(routeBearing) 대비 바람 성분 분해.
// windDirectionFrom 은 기상학적 방향(바람이 "불어오는" 쪽).
export function windComponents(
  windDirectionFrom: number,
  windSpeed: number,
  routeBearing: number,
): WindComponents {
  const angle = ((windDirectionFrom - routeBearing) * Math.PI) / 180;
  const headwind = windSpeed * Math.cos(angle); // 정면에서 불어오면 +
  const cross = windSpeed * Math.sin(angle); // +면 우측에서 불어옴
  return {
    headwind,
    crosswind: Math.abs(cross),
    crossSide: Math.abs(cross) < 0.5 ? null : cross > 0 ? "R" : "L",
  };
}
