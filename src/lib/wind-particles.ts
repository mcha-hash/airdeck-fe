// 노선 bbox 위 바람 파티클 애니메이션용 경량 벡터장.
// Open-Meteo 격자(6×6) 샘플을 IDW 보간해 임의 좌표의 (u,v)[m/s] 를 제공.
// 파티클 적분·렌더는 route-map 의 canvas effect 가 담당(map.project 필요).

export interface WindCell {
  lat: number;
  lon: number;
  u: number; // 동향 성분 (m/s, +동)
  v: number; // 북향 성분 (m/s, +북)
}

export interface WindParticle {
  lon: number;
  lat: number;
  px: number; // 직전 프레임에서 그린 화면 픽셀
  py: number;
  hasPx: boolean;
  age: number;
  maxAge: number;
}

// 기상학적 풍향(불어오는 방향, deg) + 풍속 → (u,v) 성분.
export function windToUV(
  speed: number,
  dirFrom: number,
): { u: number; v: number } {
  const r = (dirFrom * Math.PI) / 180;
  // 바람이 "불어오는" 방향의 반대(=가는 방향)로 흐른다.
  return { u: -speed * Math.sin(r), v: -speed * Math.cos(r) };
}

// m/s → kt 변환 (색·레전드는 앱 전체와 동일하게 kt 기준).
export const MS_TO_KT = 1.94384;

export interface WindColorBand {
  /** 구간 상한(kt). null = 최댓 band(이상) */
  maxKt: number | null;
  /** 어두운 basemap(dark/satellite)용 — 밝은·반투명 입자 */
  color: string;
  /** 밝은 basemap(light/streets)용 — 진하고 불투명한 입자(약풍도 또렷하게) */
  lightColor: string;
  /** 레전드 표기(kt) */
  label: string;
}

// 풍속(kt) 구간별 파티클 색 + 레전드 공용. 약풍 청보라 → 강풍 적색.
// color: 어두운 지도 대비용(연한·반투명). lightColor: 밝은 지도 대비용(진한·불투명).
// 특히 약풍(<5·5–12)은 dark 톤이 light 지도에서 씻겨 보이지 않아 저명도 채도로 강화.
export const WIND_COLOR_BANDS: WindColorBand[] = [
  { maxKt: 5, color: "rgba(150,176,255,0.55)", lightColor: "rgba(64,86,196,0.9)", label: "<5" },
  { maxKt: 12, color: "rgba(99,210,255,0.7)", lightColor: "rgba(20,128,205,0.9)", label: "5–12" },
  { maxKt: 20, color: "rgba(120,255,170,0.8)", lightColor: "rgba(20,158,86,0.9)", label: "12–20" },
  { maxKt: 30, color: "rgba(255,200,90,0.9)", lightColor: "rgba(214,138,8,0.92)", label: "20–30" },
  { maxKt: null, color: "rgba(255,90,90,0.95)", lightColor: "rgba(206,32,32,0.95)", label: "≥30" },
];

// 풍속(kt) → 파티클 색. light=true 면 밝은 basemap용(진한) 색.
export function windParticleColor(speedKt: number, light = false): string {
  for (const b of WIND_COLOR_BANDS) {
    if (b.maxKt === null || speedKt < b.maxKt) return light ? b.lightColor : b.color;
  }
  const last = WIND_COLOR_BANDS[WIND_COLOR_BANDS.length - 1];
  return light ? last.lightColor : last.color;
}

export class WindField {
  private cells: WindCell[];

  constructor(cells: WindCell[]) {
    this.cells = cells;
  }

  // 역거리가중(IDW) 보간 — 격자가 성기므로 전 cell 가중 합.
  sample(lon: number, lat: number): { u: number; v: number; speed: number } {
    let su = 0;
    let sv = 0;
    let sw = 0;
    for (const c of this.cells) {
      const dx = lon - c.lon;
      const dy = lat - c.lat;
      const w = 1 / (dx * dx + dy * dy + 1e-6);
      su += c.u * w;
      sv += c.v * w;
      sw += w;
    }
    const u = sw ? su / sw : 0;
    const v = sw ? sv / sw : 0;
    return { u, v, speed: Math.hypot(u, v) };
  }
}
