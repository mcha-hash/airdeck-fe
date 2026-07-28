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

export interface NotamCircle {
  lat: number;
  lon: number;
  radiusM: number;
}

// Q라인에서 마지막 좌표+반경 토큰(예 "3733N12648E005") 추출.
function qLineTail(fullText: string): string | null {
  const q = fullText.match(/Q\)([^\r\n]+)/);
  if (!q) return null;
  return q[1].trim().split("/").pop()?.trim() ?? null;
}

// Q라인 좌표+반경 토큰 → 위경도(decimal)+반경(m).
// 포맷: DDMM[N|S] DDDMM[E|W] RRR(NM). 반경 0(점 NOTAM)·과대·파싱 실패는 null.
export function parseQLine(fullText: string | undefined | null): NotamCircle | null {
  if (!fullText) return null;
  const token = qLineTail(fullText);
  if (!token) return null;
  const m = token.match(/^(\d{2})(\d{2})([NS])(\d{3})(\d{2})([EW])(\d{3})$/);
  if (!m) return null;
  const lat = (Number(m[1]) + Number(m[2]) / 60) * (m[3] === "S" ? -1 : 1);
  const lon = (Number(m[4]) + Number(m[5]) / 60) * (m[6] === "W" ? -1 : 1);
  const radiusNm = Number(m[7]);
  if (!radiusNm || radiusNm > MAX_RADIUS_NM) return null;
  return { lat, lon, radiusM: radiusNm * NM_TO_M };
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
  notamId: string;
  location: string;
  qcodeMean: string;
  effectiveStart: string;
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
    const c = parseQLine(n.fullText);
    if (!c) continue;
    if (
      bbox &&
      (c.lon < bbox[0] || c.lon > bbox[2] || c.lat < bbox[1] || c.lat > bbox[3])
    )
      continue;
    const level = notamLevel(n.fullText ?? "");
    out.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [circleRing(c.lat, c.lon, c.radiusM)],
      },
      properties: {
        notamId: n.notamNo ?? "",
        location: n.location ?? "",
        qcodeMean: n.qcodeMean ?? "",
        effectiveStart: n.effectiveStart ?? "",
        level,
        color: level === "warn" ? NOTAM_WARN_COLOR : NOTAM_INFO_COLOR,
      },
    });
  }
  return out;
}
