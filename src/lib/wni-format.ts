// WNI 기상 화면 공용 순수 함수 — 상태→표시 매핑, 풍향 회전, 색 척도, 시각 표기, 레이더 범위 도형.
import type { MessageKey } from "@/lib/i18n";
import {
  crosswindLevel,
  precipLevel,
  tempLevel,
  windSpeedLevel,
  worstLevel,
  type ImpactLevel,
} from "@/lib/flight-weather-impact";
import type {
  WniBlockStatus,
  WniFeatureStatus,
  WniLowLevelPoint,
  WniLowLevelPointStatus,
  WniRadarFrame,
  WniSurfaceWx,
} from "@/services/wni";

// ─── 상태 → 표시 ────────────────────────────────────────────────────────────
// value: 값을 그대로 보여준다 / sample: 값이지만 견본임을 밝힌다 / 나머지: 값 대신 상태와 사유.
export type WniBlockKind =
  | "value"
  | "sample"
  | "unavailable"
  | "notConfigured"
  | "noData"
  | "specPending";

export type WniTone = "ok" | "info" | "warn" | "muted";

export interface WniStateView {
  kind: WniBlockKind;
  label: MessageKey;
  tone: WniTone;
  /** data 를 값으로 그려도 되는가 */
  hasValue: boolean;
}

const BLOCK_VIEW: Record<WniBlockStatus, WniStateView> = {
  OK: { kind: "value", label: "wni.state.live", tone: "ok", hasValue: true },
  SAMPLE: { kind: "sample", label: "wni.state.sample", tone: "info", hasValue: true },
  UNAVAILABLE: { kind: "unavailable", label: "wni.state.unavailable", tone: "warn", hasValue: false },
  NOT_CONFIGURED: { kind: "notConfigured", label: "wni.state.notConfigured", tone: "muted", hasValue: false },
  NO_DATA: { kind: "noData", label: "wni.state.noData", tone: "muted", hasValue: false },
  SPEC_PENDING: { kind: "specPending", label: "wni.state.specPending", tone: "info", hasValue: false },
};

// 모르는 상태 값이 오면 값을 그리지 않는 쪽(사용 불가)으로 떨어뜨린다.
export function blockView(status: string | null | undefined): WniStateView {
  return BLOCK_VIEW[status as WniBlockStatus] ?? BLOCK_VIEW.UNAVAILABLE;
}

const FEATURE_VIEW: Record<WniFeatureStatus, WniStateView> = {
  LIVE: BLOCK_VIEW.OK,
  SAMPLE: BLOCK_VIEW.SAMPLE,
  UNAVAILABLE: BLOCK_VIEW.UNAVAILABLE,
  NOT_CONFIGURED: BLOCK_VIEW.NOT_CONFIGURED,
  SPEC_PENDING: BLOCK_VIEW.SPEC_PENDING,
};

export function featureView(status: string | null | undefined): WniStateView {
  return FEATURE_VIEW[status as WniFeatureStatus] ?? BLOCK_VIEW.UNAVAILABLE;
}

const POINT_STATUS_LABEL: Record<WniLowLevelPointStatus, MessageKey> = {
  OK: "wni.state.live",
  OUT_OF_RANGE: "wni.state.outOfRange",
  NO_TIME: "wni.state.noTime",
  UNAVAILABLE: "wni.state.unavailable",
};

export function pointStatusLabel(status: string | null | undefined): MessageKey {
  return POINT_STATUS_LABEL[status as WniLowLevelPointStatus] ?? "wni.state.unavailable";
}

export function toneClass(tone: WniTone): string {
  switch (tone) {
    case "ok":
      return "border-success/30 bg-success/10 text-success";
    case "warn":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "info":
      return "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300";
    default:
      return "border-border bg-muted text-muted-foreground";
  }
}

// ─── 값 표기 ────────────────────────────────────────────────────────────────
export const EMPTY = "—";

/** 숫자를 고정 소수 자리로. null/NaN 은 0 이 아니라 "—". */
export function fmt(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return EMPTY;
  return value.toFixed(digits);
}

/** 풍향(불어오는 방향) → 세 자리 도. 무풍(null)은 "—". */
export function fmtDirection(deg: number | null | undefined): string {
  if (deg == null || !Number.isFinite(deg)) return EMPTY;
  const d = ((Math.round(deg) % 360) + 360) % 360;
  return `${String(d).padStart(3, "0")}°`;
}

// 위쪽을 가리키는 화살표 아이콘을 "바람이 가는 방향"으로 돌릴 각도.
// 풍향은 불어오는 방향이므로 180° 를 더한다(대시보드 기상 스트립과 같은 규칙). 무풍은 null.
export function windArrowRotation(deg: number | null | undefined): number | null {
  if (deg == null || !Number.isFinite(deg)) return null;
  return (((deg + 180) % 360) + 360) % 360;
}

export type AlongTrackKind = "head" | "tail" | "none";

/** 항로 방향 성분: + 정풍 / − 배풍. 크기와 종류로 나눈다. */
export function alongTrack(kt: number | null | undefined): {
  kind: AlongTrackKind;
  magnitude: number;
} | null {
  if (kt == null || !Number.isFinite(kt)) return null;
  if (kt > 0) return { kind: "head", magnitude: kt };
  if (kt < 0) return { kind: "tail", magnitude: -kt };
  return { kind: "none", magnitude: 0 };
}

export type CrossSide = "right" | "left" | "none";

/** 측풍 성분: + 오른쪽에서 / − 왼쪽에서. */
export function crossTrack(kt: number | null | undefined): {
  side: CrossSide;
  magnitude: number;
} | null {
  if (kt == null || !Number.isFinite(kt)) return null;
  if (kt > 0) return { side: "right", magnitude: kt };
  if (kt < 0) return { side: "left", magnitude: -kt };
  return { side: "none", magnitude: 0 };
}

/** "2026-12-10T08:30" → "08:30" */
export function timeHHmm(local: string | null | undefined): string {
  const m = local?.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : EMPTY;
}

/** "2026-12-10T08:30" → "12-10 08:30" */
export function dateTimeShort(local: string | null | undefined): string {
  const m = local?.match(/^\d{4}-(\d{2}-\d{2})T(\d{2}:\d{2})/);
  return m ? `${m[1]} ${m[2]}` : EMPTY;
}

/** 예보 기준 시각 "20261210T13" → "2026-12-10 13:00 UTC" */
export function baseTimeUtcLabel(base: string | null | undefined): string {
  const m = base?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:00 UTC` : EMPTY;
}

// ─── 참고 판정 (기준은 flight-weather-impact.ts) ─────────────────────────────
// WNI 예보에는 돌풍 값이 없어 돌풍은 판정하지 않는다. 값이 하나도 없으면 판정하지 않는다(null).

export function surfaceImpact(wx: WniSurfaceWx | null | undefined): ImpactLevel | null {
  if (!wx) return null;
  const levels: ImpactLevel[] = [];
  if (wx.windSpeed != null) levels.push(windSpeedLevel(wx.windSpeed));
  if (wx.precipitation != null) levels.push(precipLevel(wx.precipitation));
  // 강수 값이 없으면(+0h) 착빙 조건은 따지지 않고 기온 범위만 본다.
  if (wx.temperature != null) levels.push(tempLevel(wx.temperature, wx.precipitation ?? 0));
  return levels.length ? worstLevel(levels) : null;
}

export function routePointImpact(p: WniLowLevelPoint): ImpactLevel | null {
  if (p.status !== "OK") return null;
  const levels: ImpactLevel[] = [];
  if (p.windSpeed != null) levels.push(windSpeedLevel(p.windSpeed));
  if (p.crosswindKt != null) levels.push(crosswindLevel(Math.abs(p.crosswindKt)));
  // 순항 고도 예보에는 강수 값이 없다 — 기온 범위만 본다.
  if (p.temperature != null) levels.push(tempLevel(p.temperature, 0));
  return levels.length ? worstLevel(levels) : null;
}

// ─── 색 척도 (연직 단면·프로파일) ────────────────────────────────────────────
// 풍속 = 크기 → 한 색상의 밝기 단계(순차). 정풍/배풍·기온 = 방향성 → 두 색상 + 무채색 가운데(발산).
// 밝은/어두운 테마는 같은 색상에서 단계를 따로 고른다: 값이 클수록 바탕에서 멀어진다.
// 색만으로 구분하지 않도록 셀에는 항상 값(또는 화살표)을 함께 쓴다.
export type WniSectionMode = "wind" | "headwind" | "temp";
export type WniTheme = "light" | "dark";

interface Swatch {
  l: number;
  c: number;
  h: number;
}

export interface WniScaleColor {
  background: string;
  ink: string;
}

export interface WniScale {
  /** 오름차순 경계. 단계 수 = thresholds.length + 1 */
  thresholds: number[];
  unit: string;
  light: Swatch[];
  dark: Swatch[];
}

const sequential = (hue: number, ls: number[], cs: number[]): Swatch[] =>
  ls.map((l, i) => ({ l, c: cs[i], h: hue }));

// [강한 음, 중간 음, 약한 음, 가운데, 약한 양, 중간 양, 강한 양]
function diverging(negHue: number, posHue: number, theme: WniTheme): Swatch[] {
  const side =
    theme === "light"
      ? [
          { l: 0.5, c: 0.14 },
          { l: 0.68, c: 0.1 },
          { l: 0.85, c: 0.05 },
        ]
      : [
          { l: 0.78, c: 0.12 },
          { l: 0.6, c: 0.11 },
          { l: 0.42, c: 0.07 },
        ];
  const mid: Swatch =
    theme === "light" ? { l: 0.93, c: 0.004, h: 250 } : { l: 0.3, c: 0.01, h: 250 };
  return [
    ...side.map((s) => ({ ...s, h: negHue })),
    mid,
    ...[...side].reverse().map((s) => ({ ...s, h: posHue })),
  ];
}

export const WNI_SCALES: Record<WniSectionMode, WniScale> = {
  // 25·35 kt 는 flight-weather-impact 의 풍속 주의·경고 경계와 맞춘다.
  wind: {
    thresholds: [5, 10, 15, 20, 25, 35],
    unit: "kt",
    light: sequential(250, [0.95, 0.88, 0.8, 0.71, 0.61, 0.5, 0.39], [0.025, 0.05, 0.08, 0.11, 0.14, 0.15, 0.14]),
    dark: sequential(250, [0.27, 0.34, 0.42, 0.51, 0.61, 0.72, 0.84], [0.04, 0.07, 0.1, 0.13, 0.14, 0.12, 0.08]),
  },
  // − 배풍(청록) / + 정풍(주황)
  headwind: {
    thresholds: [-20, -10, -3, 3, 10, 20],
    unit: "kt",
    light: diverging(195, 45, "light"),
    dark: diverging(195, 45, "dark"),
  },
  // 영하(파랑) / 0~5℃ 가운데 / 영상(주황)
  temp: {
    thresholds: [-10, -5, 0, 5, 15, 25],
    unit: "℃",
    light: diverging(250, 45, "light"),
    dark: diverging(250, 45, "dark"),
  },
};

/** 값이 속한 단계 번호(0부터). 경계값은 위 단계에 든다. */
export function scaleStep(value: number, thresholds: number[]): number {
  let step = 0;
  for (const t of thresholds) {
    if (value >= t) step += 1;
  }
  return step;
}

function swatchColor(s: Swatch): WniScaleColor {
  return {
    background: `oklch(${s.l} ${s.c} ${s.h})`,
    // 밝은 칸에는 어두운 글자, 어두운 칸에는 밝은 글자.
    ink: s.l >= 0.6 ? "oklch(0.2 0.02 250)" : "oklch(0.98 0.005 250)",
  };
}

/** 값 → 칸 색. 값이 없으면 null(색을 칠하지 않는다 — 0 으로 보이게 하지 않는다). */
export function scaleColor(
  mode: WniSectionMode,
  value: number | null | undefined,
  theme: WniTheme,
): WniScaleColor | null {
  if (value == null || !Number.isFinite(value)) return null;
  const scale = WNI_SCALES[mode];
  return swatchColor(scale[theme][scaleStep(value, scale.thresholds)]);
}

/** 범례 항목 — 단계별 색과 구간 표기("<5", "5–10", "≥35"). */
export function scaleLegend(
  mode: WniSectionMode,
  theme: WniTheme,
): { label: string; color: WniScaleColor }[] {
  const { thresholds } = WNI_SCALES[mode];
  const n = (v: number) => (v < 0 ? `−${-v}` : String(v));
  return WNI_SCALES[mode][theme].map((s, i) => ({
    color: swatchColor(s),
    label:
      i === 0
        ? `<${n(thresholds[0])}`
        : i === thresholds.length
          ? `≥${n(thresholds[i - 1])}`
          : `${n(thresholds[i - 1])}~${n(thresholds[i])}`,
  }));
}

/** 단면 셀에서 모드별로 색·값에 쓰는 숫자. */
export function sectionValue(
  mode: WniSectionMode,
  cell: { windSpeed: number | null; headwindKt: number | null; temperature: number | null },
): number | null {
  const v =
    mode === "wind" ? cell.windSpeed : mode === "headwind" ? cell.headwindKt : cell.temperature;
  return v == null || !Number.isFinite(v) ? null : v;
}

/** 부호를 살린 정수 표기("+12", "−8", "0"). */
export function fmtSigned(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return EMPTY;
  const r = Math.round(value);
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : "0";
}

// ─── 강수 레이더 ────────────────────────────────────────────────────────────
/** 처음 보여줄 프레임 = 가장 최근 관측. 관측이 없으면 첫 프레임, 프레임이 없으면 -1. */
export function latestObservedIndex(frames: Pick<WniRadarFrame, "forecast">[]): number {
  for (let i = frames.length - 1; i >= 0; i -= 1) {
    if (!frames[i].forecast) return i;
  }
  return frames.length ? 0 : -1;
}

type Ring = [number, number][];

/** bounds [west, south, east, north] → 닫힌 사각형 고리. */
export function boundsRing([w, s, e, n]: [number, number, number, number]): Ring {
  return [
    [w, s],
    [e, s],
    [e, n],
    [w, n],
    [w, s],
  ];
}

/** 자료 범위 밖을 덮는 가림 도형(세계 사각형에 bounds 구멍). */
export function outsideMaskPolygon(bounds: [number, number, number, number]): Ring[] {
  const world: Ring = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  // 구멍은 바깥 고리와 반대 방향으로 감는다.
  return [world, [...boundsRing(bounds)].reverse()];
}

export function isInsideBounds(
  lon: number,
  lat: number,
  [w, s, e, n]: [number, number, number, number],
): boolean {
  return lon >= w && lon <= e && lat >= s && lat <= n;
}

export function rgbaCss([r, g, b, a]: [number, number, number, number]): string {
  return `rgba(${r},${g},${b},${(a / 255).toFixed(2)})`;
}
