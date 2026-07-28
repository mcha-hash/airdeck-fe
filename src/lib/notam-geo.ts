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
function notamLevel(fullText: string): "warn" | "info" {
  const q = fullText.match(/Q\)([^\r\n]+)/);
  const scope = q?.[1].split("/")[4] ?? "";
  return scope.includes("W") ? "warn" : "info";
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

export interface NotamFeatureProps {
  notamId: string; // notamNo (예 A1068/26)
  location: string; // 공항/FIR 코드
  category: string; // qcodeMean — Q코드 분류 의미
  text: string; // ecode — 실제 NOTAM 본문(E라인)
  altitude: string; // 고도대 "GND–UNL" 등
  effective: string; // 유효기간 "MM-DD HH:mm ~ ..."
  level: "warn" | "info";
  color: string;
  [key: string]: string; // mapbox feature.properties 인덱스 접근 허용
}

export type NotamFeature = Feature<Polygon, NotamFeatureProps>;

// AipNotam[] → 지도 원 Feature[]. 좌표 파싱 실패분 제외. bbox 주면 중심이 bbox 내인 것만.
export function buildNotamFeatures(
  list: AipNotam[],
  bbox: [number, number, number, number] | null,
): NotamFeature[] {
  const out: NotamFeature[] = [];
  for (const n of list) {
    const g = parseQLine(n.fullText);
    if (!g) continue;
    if (
      bbox &&
      (g.lon < bbox[0] || g.lon > bbox[2] || g.lat < bbox[1] || g.lat > bbox[3])
    )
      continue;
    const level = notamLevel(n.fullText ?? "");
    out.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [circleRing(g.lat, g.lon, g.radiusM)],
      },
      properties: {
        notamId: n.notamNo ?? "",
        location: n.location ?? "",
        category: n.qcodeMean ?? "",
        text: n.ecode ?? "",
        altitude: fmtAltitude(g.lowerFL, g.upperFL),
        effective: fmtEffective(n.fullText ?? ""),
        level,
        color: level === "warn" ? NOTAM_WARN_COLOR : NOTAM_INFO_COLOR,
      },
    });
  }
  return out;
}
