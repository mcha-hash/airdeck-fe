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

const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

// D) 일별 활동시간 1개 — 일(1~31)·월(0~11, 원문에 월명 있을 때만)·UTC 분 단위 구간.
interface DaySlot {
  day: number;
  month: number | null;
  fromMin: number;
  toMin: number;
}

// D)(일별 활동시간) 파싱 — "29 0100-0900, 30 0000-0900" / "JUN 30 1100-1124, JUL 01 1055-1120".
// 한 일자에 슬롯이 여럿인 "27 0848-0853 0907-0934" 형태도 모두 수집한다.
// 지원 밖 문법(MON-FRI·SR-SS·H24 등)·역전 구간은 null → 호출부가 D) 없는 것으로 간주(표시 유지).
function parseDaySlots(fullText: string): DaySlot[] | null {
  const d = fullText.match(/\bD\)([\s\S]*?)(?=\b[EFG]\)|$)/);
  if (!d) return null;
  const slots: DaySlot[] = [];
  for (const chunk of d[1].split(",")) {
    // 각 항목: [월명] 일자 뒤로 HHMM-HHMM 이 1개 이상.
    const head = chunk.match(/^\s*([A-Z]{3})?\s*(\d{1,2})\s+(?=\d{4}-\d{4})/);
    if (!head) return null; // 미지원 문법 — 전체 폴백
    const month = head[1] ? MONTHS.indexOf(head[1]) : null;
    if (month === -1) return null;
    const day = Number(head[2]);
    if (day < 1 || day > 31) return null;
    const rest = chunk.slice(head[0].length);
    const ranges = rest.match(/\d{4}-\d{4}/g);
    // HHMM-HHMM 외 잔여 토큰이 붙어 있으면(예 "0900-1700 EXC SAT") 해석 불가 → 폴백.
    if (!ranges || rest.replace(/\d{4}-\d{4}|\s/g, "") !== "") return null;
    for (const r of ranges) {
      const fromMin = Number(r.slice(0, 2)) * 60 + Number(r.slice(2, 4));
      const toMin = Number(r.slice(5, 7)) * 60 + Number(r.slice(7, 9));
      // 자정 넘김(2200-0200)·역전은 실데이터에 없음. 잘못 계산하느니 폴백.
      if (toMin <= fromMin) return null;
      slots.push({ day, month, fromMin, toMin });
    }
  }
  return slots.length ? slots : null;
}

// D) 슬롯이 [fromMs, toMs] 와 겹치는지 — [start, end] 안의 실제 날짜를 하루씩 훑어
// 일자(월명 있으면 월까지) 가 맞는 날에 슬롯 시각을 얹어 판정한다.
// 일자만 있는 D) 의 "어느 달인지" 모호성이 이 순회로 자동 해소된다.
function slotsOverlap(
  slots: DaySlot[],
  start: number,
  end: number,
  fromMs: number,
  toMs: number,
): boolean {
  // 순회 시작점 — B) 가 없으면(-∞) 조회 구간 앞부터. 하루 여유를 둬 경계일을 포함.
  const scanFrom = Math.max(
    Number.isFinite(start) ? start : fromMs,
    fromMs - 86_400_000,
  );
  const scanTo = Math.min(Number.isFinite(end) ? end : toMs, toMs) + 86_400_000;
  for (let t = scanFrom; t <= scanTo; t += 86_400_000) {
    const d = new Date(t);
    const dayStart = Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
    );
    for (const s of slots) {
      if (s.day !== new Date(dayStart).getUTCDate()) continue;
      if (s.month !== null && s.month !== new Date(dayStart).getUTCMonth())
        continue;
      const sFrom = dayStart + s.fromMin * 60_000;
      const sTo = dayStart + s.toMin * 60_000;
      if (sFrom <= toMs && sTo >= fromMs && sFrom <= end && sTo >= start)
        return true;
    }
  }
  return false;
}

// NOTAM 유효구간 [B)시작, C)종료] 이 [fromMs, toMs] 와 겹치면 active.
// C)PERM·종료없음 → ∞(계속 유효), B/C 파싱 실패 → -∞/∞(포함, 안전).
// D)(일별 활동시간) 가 있으면 그 슬롯과도 겹쳐야 active — GPS RAIM 처럼 총 유효기간은
// 며칠이지만 실제 활동은 하루 몇 분인 NOTAM 이 종일 표시되는 과다표출을 막는다.
// D) 파싱 실패 시에는 B~C 판정만 적용(표시 유지) — NOTAM 은 누락이 과다표출보다 위험.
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
  if (!(start <= toMs && end >= fromMs)) return false;
  const slots = parseDaySlots(fullText);
  if (!slots) return true;
  return slotsOverlap(slots, start, end, fromMs, toMs);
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
  const toUtc = (time: string): number | null => {
    // BE 는 LocalTime 을 "HH:mm:ss" 로 직렬화하고 폼은 "HH:mm" 을 쓴다. 둘 다 받는다 —
    // 예전엔 "HH:mm" 만 가정해 초가 붙으면 Date.parse 가 NaN → window null → 시간
    // 필터가 통째로 꺼지고 만료 NOTAM 까지 노출됐다.
    const m = time.match(/^(\d{2}):(\d{2})/);
    if (!m) return null;
    const ms = Date.parse(`${flightDate}T${m[1]}:${m[2]}:00+09:00`); // KST 고정 오프셋
    return Number.isNaN(ms) ? null : ms;
  };
  const from = toUtc(etd || "00:00");
  let to = toUtc(eta || "23:59");
  if (from == null || to == null) return null;
  if (to < from) to += 86_400_000; // eta 익일
  return { fromMs: from, toMs: to };
}

// 공역 식별자 — 중심(소수4)+반경(m) 이 같으면 같은 공역. buildNotamFeatures 의 그룹 키이자
// 지도 하이라이트 대상 지정에 쓴다. 목록 쪽에서도 같은 값을 계산해야 하므로 함수로 고정한다.
function airspaceKey(lat: number, lon: number, radiusM: number): string {
  return `${lat.toFixed(4)},${lon.toFixed(4)},${Math.round(radiusM)}`;
}

// AipNotam 1건이 그려지는 공역의 key. Q라인 좌표가 없으면(원을 못 그림) null.
export function notamAirspaceKey(n: AipNotam): string | null {
  const g = parseQLine(n.fullText);
  return g ? airspaceKey(g.lat, g.lon, g.radiusM) : null;
}

// 공역 key → 중심·반경. 지도가 강조 대상 위치를 알아내는 역참조.
export function parseAirspaceKey(
  key: string,
): { lat: number; lon: number; radiusM: number } | null {
  const parts = key.split(",");
  if (parts.length !== 3) return null;
  const lat = Number(parts[0]);
  const lon = Number(parts[1]);
  const radiusM = Number(parts[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(radiusM))
    return null;
  return { lat, lon, radiusM };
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
  key: string; // 공역 식별자 "lat,lon,radiusM" — 클릭 시 하이라이트 대상 지정에 사용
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
    const key = airspaceKey(g.lat, g.lon, g.radiusM);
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
  for (const [key, grp] of groups) {
    out.push({
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [circleRing(grp.lat, grp.lon, grp.radiusM)],
      },
      properties: {
        key,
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
