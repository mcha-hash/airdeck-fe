// 강수 히트맵·레전드 공용 — 강수량(mm/h) 구간별 색.
// 바람(wind-particles)과 동일 컨벤션: 구간 배열을 색·레전드가 함께 사용.

export interface PrecipBand {
  /** 구간 상한(mm/h). null = 최댓 band(이상) */
  maxMm: number | null;
  rgb: [number, number, number];
  /** 레전드 표기(mm/h) */
  label: string;
}

// 연파랑(약) → 진파랑 → 보라(폭우). 레이더 관례 톤.
export const PRECIP_COLOR_BANDS: PrecipBand[] = [
  { maxMm: 0.5, rgb: [150, 200, 255], label: "<0.5" },
  { maxMm: 2, rgb: [90, 160, 255], label: "0.5–2" },
  { maxMm: 5, rgb: [40, 120, 245], label: "2–5" },
  { maxMm: 10, rgb: [20, 80, 220], label: "5–10" },
  { maxMm: null, rgb: [120, 60, 220], label: "≥10" },
];

export function precipBand(mm: number): PrecipBand {
  for (const b of PRECIP_COLOR_BANDS) {
    if (b.maxMm === null || mm < b.maxMm) return b;
  }
  return PRECIP_COLOR_BANDS[PRECIP_COLOR_BANDS.length - 1];
}

// 강수량(mm/h) → rgba 문자열. alpha 는 호출부 지정(히트맵 blob / 레전드 swatch).
export function precipColor(mm: number, alpha: number): string {
  const [r, g, b] = precipBand(mm).rgb;
  return `rgba(${r},${g},${b},${alpha})`;
}

// 강수 표시 최소 임계(mm/h). 이하이면 히트맵에서 생략(노이즈 억제).
export const PRECIP_MIN_MM = 0.1;

export interface PrecipCell {
  lat: number;
  lon: number;
  mm: number;
}
