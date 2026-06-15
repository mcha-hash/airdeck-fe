// 카드 기상값 → 운항 영향 판정 (정상/주의/경고).
// ⚠️ 참고용 자동 판정 — 최종 운항 판단은 PIC/디스패처 책임. 공식 항공기상 아님.
// 1차 권위는 기체 RFM(demonstrated/limit) + 운영자 OM-A. 아래 밴드는 그 보조 자문값으로,
// 인용 가능한 레퍼런스에 정렬한 기본값이다(기체별 한계로 조정·설정화 권장).
//
// 레퍼런스(출처):
// - 측풍: FAA 14 CFR §27.143/§29.143 — 전 방위 최소 17 kt demonstrated(경량 헬기 RFM 통상치).
// - 강수: WMO/NWS 강우강도 — light <2.5 / moderate 2.5–7.5 / heavy >7.5 mm/h.
//         (강수는 비행 한계가 아니라 시정·소나기 위험의 프록시)
// - 착빙: FAR 91.527·135.227(비FIKI 착빙 진입 금지) + FAA AC 91-74B(착빙 +2~−20℃) +
//         AOPA(비FIKI: 가시수분 + ≤+5℃ 착빙 예상). 보수적으로 "가시수분(강수)+≤+2℃" 를 경고.
// - 풍속/돌풍: 범용 규정 한계 없음 — 운영자 OM / offshore UK CAA CAP 437(helideck 풍환경) 참고.
//         돌풍 절대값은 난류의 근사이며, 엄밀히는 gust−mean 스프레드가 더 적절.
// - 저온 하한/고온: 기체 RFM 운용 envelope·밀도고도 성능 소관 — 해당 수치는 placeholder.

export type ImpactLevel = "ok" | "caution" | "warn";

export type ImpactKey =
  | "windSpeed"
  | "gust"
  | "crosswind"
  | "precip"
  | "temp";

// 판정 기준표 (UI 기준 표시 + 임계값 근거 공용).
export interface ImpactCriterion {
  key: ImpactKey;
  label: { ko: string; en: string };
  unit: string;
  ok: string;
  caution: string;
  warn: string;
  /** 임계값 근거(출처) — UI 에서 hover 시 노출. */
  source: { ko: string; en: string };
}

export const IMPACT_CRITERIA: ImpactCriterion[] = [
  // 풍속: 규정 단일 한계 없음 — 운영자 OM / CAP 437(helideck 풍환경) 참고.
  {
    key: "windSpeed",
    label: { ko: "풍속", en: "Wind" },
    unit: "kt",
    ok: "<25",
    caution: "25–35",
    warn: "≥35",
    source: {
      ko: "회사 운영교범 · 참고 규정 — 운영자 OM · UK CAA CAP 437",
      en: "Operator manual · reference standard — Operator OM · UK CAA CAP 437",
    },
  },
  // 돌풍: 절대값(난류 근사, 운영자 OM) + gust−mean 스프레드(Δ, 풍전단 근사) 중 나쁜 등급.
  {
    key: "gust",
    label: { ko: "돌풍", en: "Gust" },
    unit: "kt",
    ok: "<30 (Δ<10)",
    caution: "30–40 (Δ10–15)",
    warn: "≥40 (Δ≥15)",
    source: {
      ko: "회사 운영교범 — 운영자 OM (난류 근사) · 스프레드 Δ(gust−mean) 10/15kt 등급 상향",
      en: "Operator manual — Operator OM (turbulence proxy) · spread Δ(gust−mean) 10/15kt escalation",
    },
  },
  // 측풍: FAA 14 CFR §27.143/§29.143 demonstrated 17 kt 에 주의 시작점 정렬.
  {
    key: "crosswind",
    label: { ko: "측풍", en: "X-wind" },
    unit: "kt",
    ok: "<17",
    caution: "17–25",
    warn: "≥25",
    source: {
      ko: "국가 항공 규정 — FAA 14 CFR §27.143 / §29.143",
      en: "Aviation regulation — FAA 14 CFR §27.143 / §29.143",
    },
  },
  // 강수: WMO/NWS 강우강도(light/moderate/heavy = 2.5·7.5 mm/h).
  {
    key: "precip",
    label: { ko: "강수", en: "Precip" },
    unit: "mm/h",
    ok: "<2.5",
    caution: "2.5–7.5",
    warn: "≥7.5",
    source: {
      ko: "기상 표준 — WMO · NWS 강우강도",
      en: "Meteorological standard — WMO · NWS rain intensity",
    },
  },
  // 기온/착빙: FAR 91.527·135.227 + AC 91-74B + AOPA. 착빙=가시수분(강수)+≤+2℃.
  // 저온 하한(−5)·고온(40)은 기체 RFM envelope·밀도고도 성능 소관 placeholder.
  {
    key: "temp",
    label: { ko: "기온", en: "Temp" },
    unit: "℃",
    ok: "0~35",
    caution: "−5~0 / 35~40",
    warn: "<−5 / >40 / 착빙(강수+≤2℃)",
    source: {
      ko: "국가 항공 규정 · 자문 자료 — FAR 91.527 / 135.227 · FAA AC 91-74B · AOPA",
      en: "Aviation regulation · advisory — FAR 91.527 / 135.227 · FAA AC 91-74B · AOPA",
    },
  },
];

const band = (v: number, caution: number, warn: number): ImpactLevel =>
  v >= warn ? "warn" : v >= caution ? "caution" : "ok";

// 풍속: 운영자 OM / CAP 437 참고(규정 단일 한계 없음).
export const windSpeedLevel = (kt: number): ImpactLevel => band(kt, 25, 35);

// 돌풍 스프레드(gust−mean) 임계(kt) — 난류·풍전단 위험 근사.
// 절대 gust 값만으로는 변동폭을 못 잡으므로(예: 23kt/G25 안정 vs 10kt/G25 위험)
// gust−mean 차이를 별도 축으로 함께 판정한다.
export const GUST_SPREAD_CAUTION_KT = 10;
export const GUST_SPREAD_WARN_KT = 15;
export const gustSpreadLevel = (spread: number): ImpactLevel =>
  band(spread, GUST_SPREAD_CAUTION_KT, GUST_SPREAD_WARN_KT);

// 돌풍: 절대값(난류 근사) + gust−mean 스프레드(풍전단 근사) 중 나쁜 등급.
// windSpeed 미지정 시 절대값만 판정(하위호환).
export function gustLevel(gust: number, windSpeed?: number): ImpactLevel {
  const absLevel = band(gust, 30, 40);
  if (windSpeed == null) return absLevel;
  return worstLevel([absLevel, gustSpreadLevel(Math.max(0, gust - windSpeed))]);
}
// 측풍: FAA 14 CFR §27.143/§29.143 demonstrated 17 kt 기준.
export const crosswindLevel = (kt: number): ImpactLevel => band(kt, 17, 25);
// 강수: WMO/NWS 강우강도 — moderate(2.5)/heavy(7.5) mm/h 경계.
export const precipLevel = (mm: number): ImpactLevel => band(mm, 2.5, 7.5);
export function tempLevel(temp: number, precip: number): ImpactLevel {
  // 착빙(비FIKI): 가시수분(강수 ≥0.1mm) + 기온 ≤ +2℃ → 경고.
  // 근거: FAR 91.527/135.227(착빙 진입 금지) + FAA AC 91-74B + AOPA.
  if (precip >= 0.1 && temp <= 2) return "warn";
  // 저온 하한/고온은 기체 RFM 운용 envelope·밀도고도 성능 소관 — placeholder.
  if (temp < -5 || temp > 40) return "warn";
  if (temp < 0 || temp > 35) return "caution";
  return "ok";
}

const ORDER: Record<ImpactLevel, number> = { ok: 0, caution: 1, warn: 2 };
export function worstLevel(levels: ImpactLevel[]): ImpactLevel {
  return levels.reduce<ImpactLevel>(
    (m, l) => (ORDER[l] > ORDER[m] ? l : m),
    "ok",
  );
}

// 한 지점의 항목별 판정 + 종합. crosswind 미산정(노선 없음) 시 null.
export interface PointImpact {
  rows: { key: ImpactKey; level: ImpactLevel }[];
  overall: ImpactLevel;
}
export function assessPoint(p: {
  windSpeed: number;
  windGust: number;
  precip: number;
  temp: number;
  crosswind: number | null;
}): PointImpact {
  const rows: { key: ImpactKey; level: ImpactLevel }[] = [
    { key: "windSpeed", level: windSpeedLevel(p.windSpeed) },
    { key: "gust", level: gustLevel(p.windGust, p.windSpeed) },
    ...(p.crosswind != null
      ? [{ key: "crosswind" as ImpactKey, level: crosswindLevel(p.crosswind) }]
      : []),
    { key: "precip", level: precipLevel(p.precip) },
    { key: "temp", level: tempLevel(p.temp, p.precip) },
  ];
  return { rows, overall: worstLevel(rows.map((r) => r.level)) };
}

export function impactDotClass(level: ImpactLevel): string {
  return level === "warn"
    ? "bg-red-500"
    : level === "caution"
      ? "bg-amber-500"
      : "bg-green-500";
}
export function impactTextClass(level: ImpactLevel): string {
  return level === "warn"
    ? "text-red-600 dark:text-red-400"
    : level === "caution"
      ? "text-amber-600 dark:text-amber-400"
      : "text-green-600 dark:text-green-400";
}
export function impactLabel(level: ImpactLevel): { ko: string; en: string } {
  return level === "warn"
    ? { ko: "경고", en: "Warn" }
    : level === "caution"
      ? { ko: "주의", en: "Caution" }
      : { ko: "정상", en: "OK" };
}
