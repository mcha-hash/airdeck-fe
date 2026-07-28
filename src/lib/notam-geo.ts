// NOTAM Q-line 지오메트리 유틸 — 원문(Q라인)의 중심좌표+반경을 파싱해 지도용 원 폴리곤으로 변환.
// 라이브 FIR(RKRR) 1244건 실측: Q라인 100% 존재·파싱 성공, 반경 max 60NM(전역 999 없음).
import type { Feature, Polygon } from "geojson";
import type { components } from "@/types/api";

type AipNotam = components["schemas"]["AipNotam"];

const NM_TO_M = 1852;
// 지도 표시 상한 — 과대 반경(FIR 전역 등)은 화면을 덮으므로 제외. 실측상 60NM 이 최대라 여유값.
const MAX_RADIUS_NM = 150;

export const NOTAM_WARN_COLOR = "#dc2626"; // 경고·위험 공역 (scope W)
export const NOTAM_INFO_COLOR = "#0891b2"; // 일반 운용정보 — route 인디고와 구분되는 시안

export interface NotamGeo {
  lat: number;
  lon: number;
  radiusM: number;
  lowerFL: number; // Q라인 FL 하한 (0=지표)
  upperFL: number; // Q라인 FL 상한 (999=무제한)
}

// Q라인(예 "RKRR/QCMAS/IV/M/A/000/999/3733N12648E005") 파싱 → 좌표·반경·고도대.
// 필드: FIR/Qcode/traffic/purpose/scope/lower/upper/coords (뒤에서 3·2·1번째가 lower·upper·coords).
// 포맷: DDMM[N|S] DDDMM[E|W] RRR(NM). 반경 0(점 NOTAM)·과대·파싱 실패는 null.
export function parseQLine(fullText: string | undefined | null): NotamGeo | null {
  if (!fullText) return null;
  const q = fullText.match(/Q\)([^\r\n]+)/);
  if (!q) return null;
  const parts = q[1].trim().split("/");
  const token = parts[parts.length - 1]?.trim() ?? "";
  const m = token.match(/^(\d{2})(\d{2})([NS])(\d{3})(\d{2})([EW])(\d{3})$/);
  if (!m) return null;
  const lat = (Number(m[1]) + Number(m[2]) / 60) * (m[3] === "S" ? -1 : 1);
  const lon = (Number(m[4]) + Number(m[5]) / 60) * (m[6] === "W" ? -1 : 1);
  const radiusNm = Number(m[7]);
  if (!radiusNm || radiusNm > MAX_RADIUS_NM) return null;
  return {
    lat,
    lon,
    radiusM: radiusNm * NM_TO_M,
    lowerFL: Number(parts[parts.length - 3]),
    upperFL: Number(parts[parts.length - 2]),
  };
}

// FL 값 → 표기. 0=GND(지표), 999=UNL(무제한), 그 외 FLnnn.
function flLabel(n: number): string {
  if (!Number.isFinite(n)) return "";
  if (n <= 0) return "GND";
  if (n >= 999) return "UNL";
  return "FL" + String(n).padStart(3, "0");
}

// 고도대 표기 — "GND–UNL" / "FL050–FL120".
export function fmtAltitude(lowerFL: number, upperFL: number): string {
  const lo = flLabel(lowerFL);
  const hi = flLabel(upperFL);
  return lo || hi ? `${lo}–${hi}` : "";
}

// NOTAM 유효기간(fullText B)시작 C)종료, yyMMddhhmm) → "MM-DD HH:mm ~ MM-DD HH:mm".
function fmtNotamDt(s: string): string {
  const m = s.match(/^\d{2}(\d{2})(\d{2})(\d{2})(\d{2})$/);
  return m ? `${m[1]}-${m[2]} ${m[3]}:${m[4]}` : s; // PERM/EST 등은 원문
}

export function fmtEffective(fullText: string): string {
  const b = fullText.match(/\bB\)([0-9A-Z]+)/);
  const c = fullText.match(/\bC\)([0-9A-Z]+)/);
  const from = b ? fmtNotamDt(b[1]) : "";
  const to = c ? fmtNotamDt(c[1]) : "";
  return from || to ? `${from} ~ ${to}` : "";
}

// Q라인 scope 필드(5번째)에 "W"(경고·위험 공역) 포함 여부 → 색 분류.
export function notamLevel(fullText: string): "warn" | "info" {
  const q = fullText.match(/Q\)([^\r\n]+)/);
  const scope = q?.[1].split("/")[4] ?? "";
  return scope.includes("W") ? "warn" : "info";
}

// 저고도 판정 기준 — 상한이 FL100(약 10,000ft) 미만이면 저고도 제한 공역(드론 등).
export const LOW_ALT_FL = 100;

// yyMMddhhmm(UTC) → UTC ms. EST 접미(추정) 무시. 파싱 실패 null.
export function parseNotamDtUtc(s: string): number | null {
  const m = s.replace(/EST$/i, "").match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
  if (!m) return null;
  return Date.UTC(2000 + +m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}

// NOTAM 유효구간 [B)시작, C)종료] 이 [fromMs, toMs] 와 겹치면 active.
// C)PERM·종료없음 → ∞(계속 유효), B/C 파싱 실패 → -∞/∞(포함, 안전).
export function isNotamActive(
  fullText: string,
  fromMs: number,
  toMs: number,
): boolean {
  const b = fullText.match(/\bB\)([0-9A-Z]+)/);
  const c = fullText.match(/\bC\)([0-9A-Z]+)/);
  const start = b ? (parseNotamDtUtc(b[1]) ?? -Infinity) : -Infinity;
  const end = !c
    ? Infinity
    : /PERM/i.test(c[1])
      ? Infinity
      : (parseNotamDtUtc(c[1]) ?? Infinity);
  return start <= toMs && end >= fromMs;
}

export interface NotamWindow {
  fromMs: number;
  toMs: number;
}

// 운항일(KST) + etd/eta("HH:mm") → active 판정 UTC 구간. 누락 시 당일 전체로 폴백.
// flightDate 없으면 null(필터 없음). eta < etd 면 익일로 간주.
export function notamActiveWindow(
  flightDate: string | undefined | null,
  etd?: string,
  eta?: string,
): NotamWindow | null {
  if (!flightDate) return null;
  const toUtc = (hhmm: string): number | null => {
    const ms = Date.parse(`${flightDate}T${hhmm}:00+09:00`); // KST 고정 오프셋
    return Number.isNaN(ms) ? null : ms;
  };
  const from = toUtc(etd || "00:00");
  let to = toUtc(eta || "23:59");
  if (from == null || to == null) return null;
  if (to < from) to += 86_400_000; // eta 익일
  return { fromMs: from, toMs: to };
}

// 중심+반경(m) → GeoJSON Polygon 링. 위경도 등거리 근사(소반경이라 충분).
export function circleRing(
  lat: number,
  lon: number,
  radiusM: number,
  steps = 64,
): [number, number][] {
  const ring: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return ring;
}

// NOTAM 1건 요약 — 지도 팝업·목록 팝오버 공용.
export interface NotamItemSummary {
  notamId: string;
  location: string;
  category: string; // qcodeMean
  text: string; // ecode 본문
  altitude: string; // "GND–UNL" 등
  effective: string; // "MM-DD HH:mm ~ ..."
  level: "warn" | "info";
}

// NOTAM 유형 — N(신규)/R(교체)/C(취소).
function notamKind(fullText: string): "N" | "R" | "C" | null {
  const m = fullText.match(/NOTAM([NRC])\b/);
  return m ? (m[1] as "N" | "R" | "C") : null;
}

// NOTAMR/NOTAMC 가 교체·취소하는 원본 번호(예 "NOTAMC G3995/26" → "G3995/26").
function supersededRef(fullText: string): string | null {
  const m = fullText.match(/NOTAM[RC]\s+([A-Z]\d{4}\/\d{2})/);
  return m ? m[1] : null;
}

// 현재 유효(in-force) NOTAM 만 추림 — AIS 스트림은 취소(NOTAMC)·교체(NOTAMR) 통지와
// 그 원본을 함께 흘려보내므로 소비 측에서 반드시 정리해야 한다.
// 제거: (1) NOTAMC 취소 통지 자체, (2) 취소·교체된 원본 NOTAM 번호.
export function inForceNotams(list: AipNotam[]): AipNotam[] {
  const superseded = new Set<string>();
  for (const n of list) {
    const ft = n.fullText ?? "";
    const kind = notamKind(ft);
    if (kind === "C" || kind === "R") {
      const ref = supersededRef(ft);
      if (ref) superseded.add(ref);
    }
  }
  return list.filter((n) => {
    const ft = n.fullText ?? "";
    if (notamKind(ft) === "C") return false; // 취소 통지 자체
    if (n.notamNo && superseded.has(n.notamNo)) return false; // 취소·교체된 원본
    return true;
  });
}

// AipNotam 1건 → 요약. 좌표 없어도(원 못 그려도) 목록엔 표시 가능.
export function summarizeAipNotam(n: AipNotam): NotamItemSummary {
  const g = parseQLine(n.fullText);
  return {
    notamId: n.notamNo ?? "",
    location: n.location ?? "",
    category: n.qcodeMean ?? "",
    text: n.ecode ?? "",
    altitude: g ? fmtAltitude(g.lowerFL, g.upperFL) : "",
    effective: fmtEffective(n.fullText ?? ""),
    level: notamLevel(n.fullText ?? ""),
  };
}

export interface NotamFeatureProps {
  count: string; // 이 공역에 묶인 NOTAM 수 (string — mapbox properties)
  location: string; // 대표 공항/FIR 코드
  level: "warn" | "info";
  color: string;
  lowAlt: string; // "1"=저고도 제한 공역(상한 < FL100), else "0"
  items: string; // JSON.stringify(NotamItemSummary[]) — 클릭 팝업에서 파싱
  [key: string]: string; // mapbox feature.properties 인덱스 접근 허용
}

export type NotamFeature = Feature<Polygon, NotamFeatureProps>;

// AipNotam[] → 지도 원 Feature[]. 좌표 파싱 실패분 제외. bbox 주면 중심이 bbox 내인 것만.
// window 주면 유효구간이 겹치는(active) NOTAM 만. 동일 좌표·반경은 원 하나로 dedup.
export function buildNotamFeatures(
  list: AipNotam[],
  bbox: [number, number, number, number] | null,
  window: NotamWindow | null = null,
): NotamFeature[] {
  const groups = new Map<
    string,
    {
      lat: number;
      lon: number;
      radiusM: number;
      warn: boolean;
      maxUpper: number; // 그룹 내 상한 FL 최댓값 (저고도 판정용)
      items: NotamItemSummary[];
    }
  >();
  for (const n of inForceNotams(list)) {
    const g = parseQLine(n.fullText);
    if (!g) continue;
    if (
      bbox &&
      (g.lon < bbox[0] || g.lon > bbox[2] || g.lat < bbox[1] || g.lat > bbox[3])
    )
      continue;
    if (window && !isNotamActive(n.fullText ?? "", window.fromMs, window.toMs))
      continue;
    // 중심(소수4)+반경(m) 이 같으면 같은 공역으로 간주.
    const key = `${g.lat.toFixed(4)},${g.lon.toFixed(4)},${Math.round(g.radiusM)}`;
    let grp = groups.get(key);
    if (!grp) {
      grp = {
        lat: g.lat,
        lon: g.lon,
        radiusM: g.radiusM,
        warn: false,
        maxUpper: 0,
        items: [],
      };
      groups.set(key, grp);
    }
    const s = summarizeAipNotam(n);
    if (s.level === "warn") grp.warn = true;
    grp.maxUpper = Math.max(
      grp.maxUpper,
      Number.isFinite(g.upperFL) ? g.upperFL : 999,
    );
    grp.items.push(s);
  }
  const out: NotamFeature[] = [];
  for (const grp of groups.values()) {
    out.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [circleRing(grp.lat, grp.lon, grp.radiusM)],
      },
      properties: {
        count: String(grp.items.length),
        location: grp.items[0]?.location ?? "",
        level: grp.warn ? "warn" : "info",
        color: grp.warn ? NOTAM_WARN_COLOR : NOTAM_INFO_COLOR,
        // 그룹 상한이 모두 FL100 미만이면 저고도 제한 공역(점선 강조).
        lowAlt: grp.maxUpper < LOW_ALT_FL ? "1" : "0",
        items: JSON.stringify(grp.items),
      },
    });
  }
  return out;
}
