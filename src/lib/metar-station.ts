// 브리핑 METAR/TAF 조회 관측소 선택 — 순수 함수.
//
// 헬기장 코드(heliportCode)는 공항이 아니면 ICAO 기상 관측소 코드가 아니다(장외이착륙장 등).
// 그 코드로 /aip/metar 를 부르면 BE 가 503(무자료)을 주고 브리핑 PDF 에 "-" 가 찍힌다.
// 그래서 ① 헬기장 마스터의 icaoCode ② ICAO 형식의 헬기장 코드 ③ 좌표상 가장 가까운
// 기상 관측 공항 순으로 후보를 만들고, 호출부가 METAR 가 나올 때까지 앞에서부터 시도한다.

import type { Msg } from "@/lib/i18n";
import type { Heliport } from "@/services/heliport";

export interface MetarStation {
  icao: string;
  label: Msg;
  lat: number;
  lon: number;
}

// METAR 를 발행하는 국내 공항·비행장 (좌표는 활주로 기준점 근사 — 최근접 판정용).
export const METAR_STATIONS: readonly MetarStation[] = [
  { icao: "RKSS", label: { key: "lib.metar-station.rkss" }, lat: 37.5583, lon: 126.7906 },
  { icao: "RKSI", label: { key: "lib.metar-station.rksi" }, lat: 37.4602, lon: 126.4407 },
  { icao: "RKSM", label: { key: "lib.metar-station.rksm" }, lat: 37.4459, lon: 127.114 },
  { icao: "RKSW", label: { key: "lib.metar-station.rksw" }, lat: 37.2394, lon: 127.0071 },
  { icao: "RKSO", label: { key: "lib.metar-station.rkso" }, lat: 37.0906, lon: 127.0297 },
  { icao: "RKTP", label: { key: "lib.metar-station.rktp" }, lat: 36.704, lon: 126.4862 },
  { icao: "RKNW", label: { key: "lib.metar-station.rknw" }, lat: 37.4383, lon: 127.9604 },
  { icao: "RKNY", label: { key: "lib.metar-station.rkny" }, lat: 38.0612, lon: 128.6694 },
  { icao: "RKTU", label: { key: "lib.metar-station.rktu" }, lat: 36.7166, lon: 127.499 },
  { icao: "RKTN", label: { key: "lib.metar-station.rktn" }, lat: 35.8941, lon: 128.6587 },
  { icao: "RKTH", label: { key: "lib.metar-station.rkth" }, lat: 35.9879, lon: 129.4203 },
  { icao: "RKPU", label: { key: "lib.metar-station.rkpu" }, lat: 35.5935, lon: 129.3518 },
  { icao: "RKPK", label: { key: "lib.metar-station.rkpk" }, lat: 35.1795, lon: 128.9382 },
  { icao: "RKPS", label: { key: "lib.metar-station.rkps" }, lat: 35.0886, lon: 128.0703 },
  { icao: "RKJY", label: { key: "lib.metar-station.rkjy" }, lat: 34.8423, lon: 127.6169 },
  { icao: "RKJJ", label: { key: "lib.metar-station.rkjj" }, lat: 35.1264, lon: 126.8089 },
  { icao: "RKJB", label: { key: "lib.metar-station.rkjb" }, lat: 34.9913, lon: 126.3826 },
  { icao: "RKPC", label: { key: "lib.metar-station.rkpc" }, lat: 33.5113, lon: 126.493 },
];

const ICAO_RE = /^[A-Z]{4}$/;

/** 두 좌표 간 대권거리(km) */
function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLon = rad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export interface MetarCandidate {
  icao: string;
  /** 헬기장 자체가 아니라 인근 관측소로 대체했는지 */
  nearby: boolean;
  /** 대체 관측소일 때 표시용 이름 */
  label?: Msg;
}

/**
 * 헬기장 → METAR 조회 후보 관측소(우선순위순, 최대 max 개).
 * 앞쪽 후보가 무자료(503)이면 호출부가 다음 후보를 시도한다.
 */
export function metarCandidates(
  heliportCode: string | null | undefined,
  heliports: readonly Heliport[],
  max = 3,
): MetarCandidate[] {
  if (!heliportCode) return [];
  const h = heliports.find((hp) => hp.heliportCode === heliportCode);
  const out: MetarCandidate[] = [];
  const push = (c: MetarCandidate) => {
    if (out.length < max && !out.some((o) => o.icao === c.icao)) out.push(c);
  };

  const icao = (h?.icaoCode ?? "").trim().toUpperCase();
  if (ICAO_RE.test(icao)) push({ icao, nearby: false });
  if (ICAO_RE.test(heliportCode)) push({ icao: heliportCode, nearby: false });

  if (h && typeof h.latitude === "number" && typeof h.longitude === "number") {
    const lat = h.latitude;
    const lon = h.longitude;
    const byDistance = [...METAR_STATIONS].sort(
      (a, b) =>
        distanceKm(lat, lon, a.lat, a.lon) - distanceKm(lat, lon, b.lat, b.lon),
    );
    for (const s of byDistance) push({ icao: s.icao, nearby: true, label: s.label });
  }
  return out;
}
