// 카드 기상값 → 운항 영향 판정 (정상/주의/경고).
// ⚠️ 참고용 자동 판정 — 최종 운항 판단은 PIC/디스패처 책임. 공식 항공기상 아님.
// 임계값은 헬기 일반 가정치 — 운영 매뉴얼/기체 한계로 조정 필요(추후 설정화).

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
}

export const IMPACT_CRITERIA: ImpactCriterion[] = [
  { key: "windSpeed", label: { ko: "풍속", en: "Wind" }, unit: "kt", ok: "<25", caution: "25–35", warn: "≥35" },
  { key: "gust", label: { ko: "돌풍", en: "Gust" }, unit: "kt", ok: "<30", caution: "30–40", warn: "≥40" },
  { key: "crosswind", label: { ko: "측풍", en: "X-wind" }, unit: "kt", ok: "<15", caution: "15–25", warn: "≥25" },
  { key: "precip", label: { ko: "강수", en: "Precip" }, unit: "mm/h", ok: "<2", caution: "2–10", warn: "≥10" },
  {
    key: "temp",
    label: { ko: "기온", en: "Temp" },
    unit: "℃",
    ok: "0~35",
    caution: "−5~0 / 35~40",
    warn: "<−5 / >40 · 결빙",
  },
];

const band = (v: number, caution: number, warn: number): ImpactLevel =>
  v >= warn ? "warn" : v >= caution ? "caution" : "ok";

export const windSpeedLevel = (kt: number): ImpactLevel => band(kt, 25, 35);
export const gustLevel = (kt: number): ImpactLevel => band(kt, 30, 40);
export const crosswindLevel = (kt: number): ImpactLevel => band(kt, 15, 25);
export const precipLevel = (mm: number): ImpactLevel => band(mm, 2, 10);
export function tempLevel(temp: number, precip: number): ImpactLevel {
  // 결빙 위험: 강수 + 0℃ 근처
  if (precip >= 0.1 && temp >= -2 && temp <= 2) return "warn";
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
    { key: "gust", level: gustLevel(p.windGust) },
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
