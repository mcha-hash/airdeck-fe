// NOTAM Q-line 지오메트리 유틸 — 원문(Q라인)의 중심좌표+반경을 파싱해 지도용 원 폴리곤으로 변환.
// 라이브 FIR(RKRR) 1244건 실측: Q라인 100% 존재·파싱 성공, 반경 max 60NM(전역 999 없음).
import type { Feature, Point, Polygon } from "geojson";
import type { components } from "@/types/api";
import { type Lang, translate } from "@/lib/i18n";

type AipNotam = components["schemas"]["AipNotam"];
type NotamRouteItem = components["schemas"]["NotamRouteResponse"];

/**
 * 두 조회 경로를 함께 받는 소비 타입.
 * - GET /aip/notam (목록·FIR) → AipNotam
 * - POST /aip/notam/route (경로 저촉) → NotamRouteResponse = AipNotam 필드 + conflict 2종
 *   (단 id·source 는 없다 — 소비처가 쓰지 않아 무해)
 * conflict 계열은 route 응답에만 있으므로 optional 로 받는다.
 */
export type NotamLike = AipNotam &
  Partial<Pick<NotamRouteItem, "conflict" | "conflictReason">>;

const NM_TO_M = 1852;
// 지도 표시 상한 — 과대 반경(FIR 전역 등)은 화면을 덮으므로 제외. 실측상 60NM 이 최대라 여유값.
const MAX_RADIUS_NM = 150;

export const NOTAM_WARN_COLOR = "#dc2626"; // 경고·위험 공역 (scope W)
export const NOTAM_INFO_COLOR = "#0891b2"; // 일반 운용정보 — route 인디고와 구분되는 시안

// 시리즈(series)별 공역 색 — 한국 AIP GEN 3.1 배분 기준 6종.
// 범주형 다색이라 시맨틱 토큰(warning/destructive/info)에 매핑하지 않는다 — 토큰은 상태
// 의미를 뜻하는데 시리즈는 서류 분류축이라 의미가 어긋난다(색상 토큰 마이그레이션 예외).
// 항로 인디고·강수 히트맵과 겹쳐도 서로 구분되도록 색상환에서 고르게 띄웠다.
// 실측(RKRR 308개 공역) 분포상 D(131)·E(123) 가 82% 를 차지하므로, 이 둘의 색상각을
// 최대한 벌린다(보라 265° ↔ 청록 175°). 나머지도 색상환에 고르게 흩었다.
// 적색(0°)은 아래 금지구역 전용으로 비워 둔다 — 적색이 "서류 분류"가 아니라 "진입 금지"를
// 뜻하게 해야 오독이 없다. 그래서 공항 2종(A·C)은 주황·앰버로 묶었다.
export const NOTAM_SERIES_COLORS: Record<string, string> = {
  A: "#ea580c", // 국제공항 — 주황 25°
  C: "#ca8a04", // 국내공항 — 앰버 45° (A 와 짝이라 인접색으로 묶는다)
  Z: "#65a30d", // 기타(항로·사격·트리거 등) — 라임 85°
  E: "#0d9488", // 임시제한구역 — 청록 175°
  G: "#2563eb", // GPS RAIM 예보 — 청색 220°
  D: "#7c3aed", // 공역(위험·제한구역) — 보라 265°. 금지구역은 아래 전용색으로 뺀다.
};

// 비행금지구역(Q코드 주제 RP) 전용색 — 시리즈 분류(D)보다 우선한다.
// 금지는 "들어가면 안 된다"는 절대 제약이라 위험·제한구역과 같은 보라로 묻히면 안 된다.
// 실측 RKRR: D 시리즈 349건 중 위험 166·제한 110·금지 58.
export const NOTAM_PROHIBITED_COLOR = "#b91c1c";

// ── 다크 계열 베이스맵(dark/satellite) 전용 라벨 글자색 ──────────────────────────
// 위 원색들은 지도 원(circle)·경계선(line) 색으로는 괜찮지만, 다크 배경 위 작은 글자(12px)
// 색으로 쓰면 명도가 낮은 색은 배경에 묻힌다(대략적 WCAG 대비, 다크 배경 대비 luminance
// ~0.02 가정): D 보라(#7c3aed) ~2.6:1, G 청색(#2563eb) ~2.9:1, 금지 적색(#b91c1c) ~2.3:1,
// E 청록(#0d9488) ~4.0:1(경계) — 모두 권장 4.5:1 미달. A·C·Z 는 원색만으로 4.2~5.1:1 로
// 충분해 그대로 쓴다(다크 전용 변형을 안 둔다). 채도는 유지한 채 명도만 올린 Tailwind 400
// 톤 근사치(violet-400/blue-400/teal-400/red-400)로 각 ~5.4~8.1:1 확보. 지도 원·경계선
// 색(NOTAM_SERIES_COLORS/NOTAM_PROHIBITED_COLOR)은 그대로 두고 라벨 글자에만 적용한다 —
// 원이 라벨보다 시각적으로 우선해야 하기 때문.
export const NOTAM_SERIES_LABEL_COLORS_DARK: Record<string, string> = {
  D: "#a78bfa", // violet-400 — 원색(#7c3aed) 대비 ~2.6:1 → ~5.5:1
  E: "#2dd4bf", // teal-400 — 원색(#0d9488) 대비 ~4.0:1 → ~8.1:1
  G: "#60a5fa", // blue-400 — 원색(#2563eb) 대비 ~2.9:1 → ~5.9:1
};
export const NOTAM_PROHIBITED_COLOR_DARK = "#f87171"; // red-400 — 원색(#b91c1c) 대비 ~2.3:1 → ~5.4:1

// 다크 계열 베이스맵에서 라벨 halo 색 — 흰색(라이트 전용) 대신 배경에 가까운 어두운 톤을
// 써서 halo 가 "밝은 알약" 처럼 튀지 않게 한다(경계 구분용 최소 halo).
export const NOTAM_LABEL_HALO_DARK = "#0f172a";

/**
 * 비행금지구역 NOTAM 인지 — Q코드 주제 2글자가 "RP".
 * qcodeMean("Prohibited area (specify) / …") 로도 판정 가능하지만 실측 58/58 로 결과가
 * 같고, 코드 쪽이 언어·문구 변경에 영향받지 않아 이쪽을 쓴다.
 */
export function isProhibitedNotam(n: Pick<AipNotam, "qcode">): boolean {
  return (n.qcode ?? "").trim().slice(1, 3).toUpperCase() === "RP";
}
// 사전에 없는 시리즈(수집원 확장 등)는 회색으로 떨어뜨린다 — 색을 임의 배정해
// 기존 6색과 헷갈리게 만드는 것보다 "분류 미상"이 드러나는 편이 안전하다.
export const NOTAM_SERIES_FALLBACK_COLOR = "#64748b";

// 한 공역에 여러 시리즈가 섞였을 때의 대표 시리즈 우선순위(앞일수록 우선).
// 실측 302개 공역 중 17개(5.6%)가 혼재다. 운항 영향이 큰 순서 — 공역 제한(E·D)이
// 공항 정보(A·C)보다, 그 둘이 항로 기타(Z)·GPS 예보(G)보다 앞선다.
// 지도 라벨(클러스터 병기·정렬)도 같은 순서를 써야 표기가 어긋나지 않아 export 한다.
export const SERIES_PRIORITY = ["E", "D", "A", "C", "Z", "G"];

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

/** Q라인 하한 고도(FL). parseQLine 과 달리 좌표·반경이 없어도 읽는다. 읽을 수 없으면 null. */
export function notamLowerFL(fullText: string | undefined | null): number | null {
  const q = (fullText ?? "").match(/Q\)([^\r\n]+)/);
  if (!q) return null;
  const parts = q[1].trim().split("/");
  const lower = (parts[parts.length - 3] ?? "").trim();
  return /^\d{3}$/.test(lower) ? Number(lower) : null;
}

/** FPL 순항고도 → FL. "A025"(2,500ft)=25, "F050"=50. "VFR"·미입력 등 읽을 수 없으면 null. */
export function cruisingLevelToFL(level: string | undefined | null): number | null {
  const m = (level ?? "").trim().toUpperCase().match(/^([AF])(\d{3})$/);
  return m ? Number(m[2]) : null;
}

/**
 * 하한 고도가 순항고도보다 높은 NOTAM 을 걷어낸다 — 헬기가 들어갈 일 없는 고고도 공역(현업 요청).
 * 순항고도를 모르거나(null) NOTAM 하한을 읽을 수 없으면 남긴다(안전측).
 */
export function belowCruiseOnly<T extends NotamLike>(list: T[], cruiseFL: number | null): T[] {
  if (cruiseFL === null) return list;
  return list.filter((n) => {
    const lower = notamLowerFL(n.fullText);
    return lower === null || lower <= cruiseFL;
  });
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

// FL 값 → 풀이 라벨(상세 항목표 전용, flLabel 의 병기 버전).
function flLabelDetail(n: number, lang: Lang): string {
  if (!Number.isFinite(n)) return "";
  if (n <= 0) return translate(lang, "lib.notam-geo.ground");
  if (n >= 999) return translate(lang, "lib.notam-geo.unlimited");
  return translate(lang, "lib.notam-geo.flightLevel", { fl: String(n).padStart(3, "0") });
}

// 고도대 풀이 병기 — ko "GND–UNL (지표~무제한)". GND/UNL/FLnnn 표기가 낯선 사용자를 위해
// 원문 뒤에 괄호로 뜻을 더한다(en 은 문구 파일에서 원문만 남긴다). /notam 상세·지도 팝업
// 상세 항목표 전용 — 요약 배지·PDF 는 공간이 좁아 fmtAltitude() 원문만 그대로 쓴다.
export function fmtAltitudeDetail(lowerFL: number, upperFL: number, lang: Lang): string {
  const raw = fmtAltitude(lowerFL, upperFL);
  if (!raw) return raw;
  const lo = flLabelDetail(lowerFL, lang);
  const hi = flLabelDetail(upperFL, lang);
  return lo || hi
    ? translate(lang, "lib.notam-geo.altitudeDetail", { altitude: raw, lower: lo, upper: hi })
    : raw;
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

// AipNotam 1건이 그려지는 공역의 key.
// E) 본문에 다각형이 있으면 그 형상 기준(중심·외접반경), 없으면 Q라인 원 기준.
// buildNotamFeatures 가 만드는 feature 의 key 와 반드시 같아야 목록→지도 강조가 동작한다.
export function notamAirspaceKey(n: AipNotam): string | null {
  const rings = parseBoundedPolygons(n.ecode || n.fullText);
  if (rings.length > 0) {
    const b = polygonBounds(rings[0]);
    return airspaceKey(b.lat, b.lon, b.radiusM);
  }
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

// ── E) 본문 다각형 파싱 ──────────────────────────────────────────────────────
// Q라인은 "중심+반경" 근사치만 준다(실측 1264건 중 92.8%가 5NM 고정값). 정확한 구역은
// E) 본문에 "AREA BOUNDED BY <좌표…>" 로 적히는 경우가 있어 그걸 읽어 실제 형상을 그린다.
//
// 파싱은 보수적으로 — 조금이라도 확신이 없으면 null 을 돌려 Q라인 원으로 폴백한다.
// 원은 항상 실제 구역보다 넓으므로(과다표출), 잘못된 다각형보다 안전하다.

// 한국 FIR 대략 경계 — 본문의 고도·주파수·일자 숫자열을 좌표로 오인하는 것을 막는 방어선.
const KR_LAT_MIN = 32;
const KR_LAT_MAX = 40;
const KR_LON_MIN = 123;
const KR_LON_MAX = 133;
// 다각형이 이보다 크면 파싱이 어긋난 것으로 보고 폐기(실측 최대 외접반경 385m).
const MAX_POLY_RADIUS_M = 60 * NM_TO_M;

// DDMMSS[.dd] → 도. 초 단위 표기(Q라인의 분 단위와 다르다).
function dmsToDeg(v: string, degDigits: 2 | 3): number {
  const d = Number(v.slice(0, degDigits));
  const m = Number(v.slice(degDigits, degDigits + 2));
  const s = Number(v.slice(degDigits + 2));
  return d + m / 60 + s / 3600;
}

/**
 * E) 본문에서 "BOUNDED BY" 다각형 링을 뽑는다. 없으면 빈 배열.
 *
 * 실데이터 함정 — 원문이 68자 근처에서 줄바꿈되며 좌표 토큰 한가운데를 쪼갠다
 * ("345 843.76N", "37331 2N1264254E"). 그래서 공백을 모두 제거한 뒤 매칭한다.
 * 대신 오인식 위험이 커지므로 (1) BOUNDED BY 이후 구간으로 범위를 좁히고
 * (2) 6자리+N/S, 7자리+E/W 고정폭을 요구하고 (3) 한국 FIR 경계로 값을 검증한다.
 *
 * @returns GeoJSON 링 배열([lon,lat][] · 첫 점으로 닫힘). 링당 좌표 3개 이상만 남는다.
 */
export function parseBoundedPolygons(
  text: string | undefined | null,
): [number, number][][] {
  if (!text) return [];
  const upper = text.toUpperCase();
  if (!upper.includes("BOUNDED BY")) return [];
  const rings: [number, number][][] = [];
  // "BOUNDED BY" 가 여러 번 나오면(구역 1·2…) 각각을 별도 링으로 본다.
  const segments = upper.split("BOUNDED BY").slice(1);
  for (const segRaw of segments) {
    // 줄바꿈으로 쪼개진 토큰을 잇기 위해 공백 제거. 고정폭 + 경계검증이 오인식을 막는다.
    const seg = segRaw.replace(/\s+/g, "");
    const re = /(\d{6}(?:\.\d+)?)([NS])(\d{7}(?:\.\d+)?)([EW])/g;
    const pts: [number, number][] = [];
    let m: RegExpExecArray | null;
    let bad = false;
    while ((m = re.exec(seg)) !== null) {
      const lat = dmsToDeg(m[1], 2) * (m[2] === "S" ? -1 : 1);
      const lon = dmsToDeg(m[3], 3) * (m[4] === "W" ? -1 : 1);
      if (
        lat < KR_LAT_MIN ||
        lat > KR_LAT_MAX ||
        lon < KR_LON_MIN ||
        lon > KR_LON_MAX
      ) {
        // 범위를 벗어난 값이 하나라도 섞이면 이 구간 전체를 신뢰하지 않는다.
        bad = true;
        break;
      }
      pts.push([lon, lat]);
    }
    if (bad || pts.length < 3) continue;
    // 링 닫기 — 원문이 첫 점을 반복하지 않는 경우가 있다.
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) pts.push([first[0], first[1]]);
    // 과대 다각형은 파싱이 어긋난 것으로 보고 버린다.
    if (polygonBounds(pts).radiusM > MAX_POLY_RADIUS_M) continue;
    rings.push(pts);
  }
  return rings;
}

/** 링의 중심(좌표 평균)과 외접반경(m) — 공역 key·카메라 이동에 쓴다. */
export function polygonBounds(ring: [number, number][]): {
  lat: number;
  lon: number;
  radiusM: number;
} {
  let sLat = 0;
  let sLon = 0;
  for (const [lon, lat] of ring) {
    sLat += lat;
    sLon += lon;
  }
  const lat = sLat / ring.length;
  const lon = sLon / ring.length;
  const mPerLon = 111_320 * Math.cos((lat * Math.PI) / 180);
  let radiusM = 0;
  for (const [plon, plat] of ring) {
    const dy = (plat - lat) * 111_320;
    const dx = (plon - lon) * mPerLon;
    radiusM = Math.max(radiusM, Math.hypot(dx, dy));
  }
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
  /** 분류(qcodeMean). text 가 qcodeMean 으로 폴백된 경우엔 중복 표시를 막으려 빈 문자열. */
  category: string;
  /** 본문 — ecode 우선, 비어 있으면 qcodeMean 폴백 (BE 안내 2026-07-30). */
  text: string;
  altitude: string; // "GND–UNL" 등
  effective: string; // "MM-DD HH:mm ~ ..."
  level: "warn" | "info";
  /** 시리즈 문자(A/C/D/E/G/Z). BE 필드를 그대로 쓴다 — notamNo 첫 글자와 값은 같지만
   *  비정형 번호(예 "E3700/26B02")가 있어 파생 계산보다 원본 필드가 안전하다. */
  series: string;
  /** 비행금지구역(Q코드 RP) 여부 — 지도에서 시리즈색보다 우선해 적색으로 강조한다. */
  prohibited: boolean;
  /** 경로 저촉 조회에서만 채워진다. undefined = 저촉 판정 없는 목록 조회. */
  conflict?: boolean;
  /** BE 판정 사유. conflict=false 면 "참고 — " 로 시작한다. */
  conflictReason?: string;
  /** 같은 본문으로 묶인 총 건수(1이면 중복 없음). dedupeNotamBody 가 채운다. */
  dupCount?: number;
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
// 제네릭 — route 응답의 conflict 필드가 필터를 거치며 소실되지 않게 입력 타입을 그대로 돌려준다.
export function inForceNotams<T extends AipNotam>(list: T[]): T[] {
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

/** 본문 표시용 문자열 — ecode 우선, 비어 있으면 qcodeMean. BE 안내(2026-07-30) 기준. */
export function notamBodyText(n: AipNotam): string {
  return (n.ecode ?? "").trim() || (n.qcodeMean ?? "").trim();
}

// AipNotam 1건 → 요약. 좌표 없어도(원 못 그려도) 목록엔 표시 가능.
export function summarizeAipNotam(n: NotamLike): NotamItemSummary {
  const g = parseQLine(n.fullText);
  const category = (n.qcodeMean ?? "").trim();
  const text = notamBodyText(n);
  return {
    notamId: n.notamNo ?? "",
    location: n.location ?? "",
    // text 가 qcodeMean 으로 폴백됐으면 분류 줄을 비운다 — 같은 문자열이 두 줄로 겹친다.
    category: text === category ? "" : category,
    text,
    altitude: g ? fmtAltitude(g.lowerFL, g.upperFL) : "",
    effective: fmtEffective(n.fullText ?? ""),
    level: notamLevel(n.fullText ?? ""),
    series: (n.series ?? "").trim(),
    prohibited: isProhibitedNotam(n),
    conflict: n.conflict,
    conflictReason: n.conflictReason,
  };
}

/**
 * 경로 저촉 판정에서 "참고"(conflict=false)를 걷어낸다.
 *
 * BE 는 ①거리(회랑)로만 목록을 만들고 ②시각·③항목종류는 conflict 플래그로만 알려준다.
 * 그래서 응답에는 시각·분류가 어긋난 건이 대량으로 섞여 온다(실측 RKSS→RKPC: 204건 중
 * 참고가 114건). conflict 가 undefined 인 건은 판정 자체가 없는 목록/FIR 조회분이므로 남긴다.
 */
export function conflictingOnly<T extends NotamLike>(list: T[]): T[] {
  return list.filter((n) => n.conflict !== false);
}

// 중복 비교 키 — 공항 + 본문(공백 정규화·대문자) + 공역(Q라인 중심·반경).
// 공역까지 넣는 이유: 같은 문구라도 다른 공역이면 별개 사실이고, 지도에서 원 하나가
// 통째로 사라지면 안 된다. 재발행분은 공항·본문·공역이 모두 같으므로 정상적으로 접힌다.
function dedupeKey(n: NotamLike): string {
  const body = notamBodyText(n).replace(/\s+/g, " ").trim().toUpperCase();
  // 본문을 모르면(ecode·qcodeMean 둘 다 빔) 같은 내용인지 확인할 수 없다 → 접지 않는다.
  // notamNo 를 키로 써서 각자 살려 둔다. "모름"을 "같음"으로 취급하면 안 된다.
  if (!body) return `#${n.notamNo ?? Math.random()}`;
  return [
    (n.location ?? "").toUpperCase(),
    body,
    notamAirspaceKey(n) ?? "",
  ].join("|");
}

export interface NotamDedupeResult<T> {
  /** 본문 중복을 제거한 목록 — 같은 본문 중 유효개시가 가장 늦은 1건만 남는다. */
  items: T[];
  /** 남은 건의 notamNo → 같은 본문으로 묶인 총 건수(1이면 중복 없음). */
  counts: Map<string, number>;
}

/**
 * 같은 내용이 새 번호로 재발행된 NOTAM 을 1건으로 접는다.
 *
 * AIS 는 GPS RAIM 실효처럼 동일 문구를 매일 새 번호로 다시 낸다. 실측(RKSS→RKPC, 2026-08-04)
 * 에서 저촉 90건 중 64건이 전부 "GPS RAIM OUTAGES NEW NOTAM TO FLW" 한 문구였고, 본문 기준
 * 고유 건수는 23종이었다. 취소·교체분을 걷어내는 inForceNotams 와 같은 성격의 정리다.
 */
export function dedupeNotamBody<T extends NotamLike>(list: T[]): NotamDedupeResult<T> {
  const keep = new Map<string, T>();
  const counts = new Map<string, number>();
  for (const n of list) {
    const key = dedupeKey(n);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const prev = keep.get(key);
    // 유효개시(YYMMDDhhmm 고정폭)가 늦은 쪽을 대표로 — 사전식 비교가 곧 시간순.
    if (!prev || (n.effectiveStart ?? "") > (prev.effectiveStart ?? "")) {
      keep.set(key, n);
    }
  }
  const items = [...keep.values()];
  const byNo = new Map<string, number>();
  for (const [key, n] of keep) byNo.set(n.notamNo ?? "", counts.get(key) ?? 1);
  return { items, counts: byNo };
}

/**
 * 경로 저촉 NOTAM 표시 순서 — BE 가 정렬하지 않으므로 FE 가 정한다.
 * 저촉(conflict=true) 우선 → 경고(warn) 우선 → 유효개시 빠른 순.
 * effectiveStart 는 YYMMDDhhmm 고정폭이라 사전식 비교가 곧 시간순.
 */
export function compareNotamRoute(a: NotamLike, b: NotamLike): number {
  const conflictRank = (n: NotamLike) => (n.conflict === false ? 1 : 0);
  const d1 = conflictRank(a) - conflictRank(b);
  if (d1 !== 0) return d1;
  const levelRank = (n: NotamLike) =>
    notamLevel(n.fullText ?? "") === "warn" ? 0 : 1;
  const d2 = levelRank(a) - levelRank(b);
  if (d2 !== 0) return d2;
  return (a.effectiveStart ?? "").localeCompare(b.effectiveStart ?? "");
}

export interface NotamFeatureProps {
  key: string; // 공역 식별자 "lat,lon,radiusM" — 클릭 시 하이라이트 대상 지정에 사용
  count: string; // 이 공역에 묶인 NOTAM 수 (string — mapbox properties)
  location: string; // 대표 공항/FIR 코드
  level: "warn" | "info";
  /** 대표 시리즈 문자 — 혼재 공역은 SERIES_PRIORITY 로 하나를 고른다. 미상이면 "". */
  series: string;
  /** 이 공역에 섞인 시리즈 전체(예 "A,G,Z") — 팝업에서 혼재를 알릴 때 쓴다. */
  seriesAll: string;
  /** "1"=이 공역에 비행금지구역이 하나라도 포함됨(적색 강조). 선 굵기는 다른 시리즈와 동일. */
  prohibited: string;
  color: string;
  lowAlt: string; // "1"=저고도 제한 공역(상한 < FL100), else "0"
  /** "polygon"=E) 본문의 실제 구역, "circle"=Q라인 중심+반경 근사치 */
  shape: string;
  /** 공역 반경(m). 큰 원은 fill 을 옅게 해 배경 틴트처럼 읽히지 않게 하는 데 쓴다. */
  radiusM: string;
  /** 한 NOTAM 이 구역을 여럿 가질 때의 링 번호. 원은 항상 "0" */
  ringIndex: string;
  items: string; // JSON.stringify(NotamItemSummary[]) — 클릭 팝업에서 파싱
  [key: string]: string; // mapbox feature.properties 인덱스 접근 허용
}

export type NotamFeature = Feature<Polygon, NotamFeatureProps>;

/** 혼재 공역의 대표 시리즈 — SERIES_PRIORITY 순. 사전 밖 값만 있으면 그중 첫 글자를 쓴다. */
export function pickSeries(series: Iterable<string>): string {
  const set = new Set(series);
  for (const s of SERIES_PRIORITY) if (set.has(s)) return s;
  return [...set].sort()[0] ?? "";
}

/** 시리즈 문자 → 공역 색. 사전에 없거나 비면 "분류 미상" 회색. */
export function seriesColor(series: string): string {
  return NOTAM_SERIES_COLORS[series] ?? NOTAM_SERIES_FALLBACK_COLOR;
}

/** 지도 라벨에 한 번에 몇 글자까지 보일지 — 넘치면 "+n" 으로 접는다. */
const SERIES_LABEL_MAX = 3;

/**
 * 겹친 시리즈들 → 지도 라벨 문자열. 중요도(SERIES_PRIORITY) 순으로 이어 붙인다.
 * 예: {D} → "D", {A,D} → "D,A", {A,C,D,E,G} → "E,D,A+2".
 * 사전 밖 문자는 뒤로 밀고 알파벳순 — 순서가 흔들리면 같은 자리 라벨이 매번 달라 보인다.
 */
export function seriesLabel(series: Iterable<string>): string {
  const sorted = [...new Set(series)].filter(Boolean).sort((a, b) => {
    const ra = SERIES_PRIORITY.indexOf(a);
    const rb = SERIES_PRIORITY.indexOf(b);
    if (ra !== rb) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
    return a.localeCompare(b);
  });
  if (sorted.length <= SERIES_LABEL_MAX) return sorted.join(",");
  // 다 적으면 작은 원을 넘쳐 지도를 덮는다 — 앞 3종만 쓰고 나머지는 개수로 접는다.
  return `${sorted.slice(0, SERIES_LABEL_MAX).join(",")}+${sorted.length - SERIES_LABEL_MAX}`;
}

// AipNotam[] → 지도 원 Feature[]. 좌표 파싱 실패분 제외. bbox 주면 중심이 bbox 내인 것만.
// window 주면 유효구간이 겹치는(active) NOTAM 만. 동일 좌표·반경은 원 하나로 dedup.
export function buildNotamFeatures(
  list: NotamLike[],
  bbox: [number, number, number, number] | null,
  window: NotamWindow | null = null,
): NotamFeature[] {
  const groups = new Map<
    string,
    {
      lat: number;
      lon: number;
      radiusM: number;
      /** 실제 형상 링. 없으면 중심+반경으로 원을 그린다. */
      rings: [number, number][][] | null;
      warn: boolean;
      /** 이 공역에 묶인 시리즈 문자들 (대표색 결정용). */
      series: Set<string>;
      /** 하나라도 비행금지구역이면 true — 안전측으로 공역 전체를 금지색으로 강조한다. */
      prohibited: boolean;
      maxUpper: number; // 그룹 내 상한 FL 최댓값 (저고도 판정용)
      items: NotamItemSummary[];
    }
  >();
  // 취소·교체분 제거 → 참고(저촉 아님) 제거 → 동일 본문 재발행분 접기.
  // 셋 다 "같은 사실이 여러 건으로 보이는 것"을 정리하는 같은 성격의 단계다.
  const deduped = dedupeNotamBody(conflictingOnly(inForceNotams(list)));
  for (const n of deduped.items) {
    const g = parseQLine(n.fullText);
    if (!g) continue;
    // E) 본문에 실제 구역이 적혀 있으면 그 형상으로 그린다(Q라인 원은 근사치).
    // 파싱이 안 되면 rings 가 비고, 아래에서 Q라인 원으로 폴백한다.
    const rings = parseBoundedPolygons(n.ecode || n.fullText);
    if (
      bbox &&
      (g.lon < bbox[0] || g.lon > bbox[2] || g.lat < bbox[1] || g.lat > bbox[3])
    )
      continue;
    if (window && !isNotamActive(n.fullText ?? "", window.fromMs, window.toMs))
      continue;
    // 다각형이 있으면 그 형상 기준으로, 없으면 Q라인 원 기준으로 묶는다.
    // (notamAirspaceKey 와 반드시 같은 규칙 — 어긋나면 목록→지도 강조가 조용히 죽는다)
    // 다각형 건은 각자 자기 구역을 가지므로 원 그룹에 섞이지 않는다. 같은 원 안의
    // 좌표 없는 NOTAM 들은 그대로 원으로 남아 누락되지 않는다.
    const b = rings.length > 0 ? polygonBounds(rings[0]) : g;
    const key = airspaceKey(b.lat, b.lon, b.radiusM);
    let grp = groups.get(key);
    if (!grp) {
      grp = {
        lat: b.lat,
        lon: b.lon,
        radiusM: b.radiusM,
        rings: rings.length > 0 ? rings : null,
        warn: false,
        series: new Set<string>(),
        prohibited: false,
        maxUpper: 0,
        items: [],
      };
      groups.set(key, grp);
    }
    const s = summarizeAipNotam(n);
    s.dupCount = deduped.counts.get(n.notamNo ?? "") ?? 1;
    if (s.level === "warn") grp.warn = true;
    if (s.series) grp.series.add(s.series);
    if (s.prohibited) grp.prohibited = true;
    grp.maxUpper = Math.max(
      grp.maxUpper,
      Number.isFinite(g.upperFL) ? g.upperFL : 999,
    );
    grp.items.push(s);
  }
  const out: NotamFeature[] = [];
  for (const [key, grp] of groups) {
    // 실제 구역(rings)이 있으면 그대로, 없으면 중심+반경 근사 원.
    // 구역이 여러 개면 Polygon 여러 링이 아니라 MultiPolygon 이 맞지만, 소비처
    // (mapbox fill/line, 하이라이트 필터)가 Polygon 하나를 전제하므로 링을 각각
    // 별도 feature 로 낸다. key 는 같아 하이라이트는 함께 걸린다.
    const shapes: [number, number][][] =
      grp.rings ?? [circleRing(grp.lat, grp.lon, grp.radiusM)];
    const series = pickSeries(grp.series);
    shapes.forEach((ring, i) => {
      out.push({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: {
          key,
          count: String(grp.items.length),
          location: grp.items[0]?.location ?? "",
          level: grp.warn ? "warn" : "info",
          series,
          // 정렬해 둬야 같은 조합이 항상 같은 문자열이 된다(팝업 표기 흔들림 방지).
          seriesAll: [...grp.series].sort().join(","),
          prohibited: grp.prohibited ? "1" : "0",
          // 금지구역은 시리즈 분류색을 덮는다 — 안전 제약이 분류보다 우선한다.
          color: grp.prohibited ? NOTAM_PROHIBITED_COLOR : seriesColor(series),
          // 그룹 상한이 모두 FL100 미만이면 저고도 제한 공역(점선 강조).
          lowAlt: grp.maxUpper < LOW_ALT_FL ? "1" : "0",
          // "polygon" = E) 본문의 실제 구역, "circle" = Q라인 중심+반경 근사.
          shape: grp.rings ? "polygon" : "circle",
          radiusM: String(Math.round(grp.radiusM)),
          // 같은 key 안에서 링을 구분(팝업 dedup 용). 원은 항상 0.
          ringIndex: String(i),
          items: JSON.stringify(grp.items),
        },
      });
    });
  }
  return out;
}

export interface NotamLabelFeatureProps {
  /**
   * 이 중심에 겹친 시리즈 전부를 중요도 순으로 이어 붙인 라벨 문자열(예 "D", "A,D").
   * 겹친 것을 생략하는 것보다 다 보여주는 편이 낫다는 결정 — 한 글자만 쓰면 같은 자리의
   * 다른 시리즈가 화면에서 사라진다. 색은 대표 1종만 쓰므로 글자 수와 색은 일치하지 않을 수 있다.
   */
  series: string;
  /**
   * 대표 시리즈 1글자 — 색·정렬 우선순위 판정용. 표시용 `series` 는 "E,A" 처럼 여러 글자가
   * 될 수 있어 mapbox `match` 로 못 거른다. 그래서 판정은 반드시 이 값으로 한다.
   */
  rep: string;
  /** 대표 시리즈(rep) 기준 색. 금지구역이 섞이면 금지색이 이긴다. */
  color: string;
  /** "1"=이 중심에 비행금지구역이 하나라도 포함됨. */
  prohibited: string;
  [key: string]: string; // mapbox feature.properties 인덱스 접근 허용
}

/**
 * buildNotamFeatures() 출력 → 공역 중심 라벨(시리즈 문자 1글자) Point Feature[].
 *
 * 동심원(같은 중심, 반경만 다름)은 buildNotamFeatures 단계에서 key(중심+반경)가 달라
 * 별개 원으로 남으므로, 여기서 좌표를 소수 3자리로 반올림해 다시 병합한다 — 안 하면
 * 라벨이 겹친 자리에 여러 개 겹쳐 찍힌다. 같은 key 가 다각형 링(ringIndex) 여러 개로
 * 쪼개진 경우는 원본 key 단위로 한 번만 반영해 중복 집계를 막는다.
 */
export function buildNotamLabelFeatures(
  features: NotamFeature[],
): Feature<Point, NotamLabelFeatureProps>[] {
  const groups = new Map<
    string,
    {
      lat: number;
      lon: number;
      series: Set<string>;
      prohibited: boolean;
      /** 이미 반영한 원본 airspace key — 같은 원의 다른 ring(ringIndex) 중복 반영 방지. */
      seenKeys: Set<string>;
    }
  >();
  for (const f of features) {
    const center = parseAirspaceKey(f.properties.key);
    if (!center) continue;
    const mergeKey = `${center.lat.toFixed(3)},${center.lon.toFixed(3)}`;
    let grp = groups.get(mergeKey);
    if (!grp) {
      grp = {
        lat: center.lat,
        lon: center.lon,
        series: new Set<string>(),
        prohibited: false,
        seenKeys: new Set<string>(),
      };
      groups.set(mergeKey, grp);
    }
    if (grp.seenKeys.has(f.properties.key)) continue;
    grp.seenKeys.add(f.properties.key);
    // 대표(series)가 아니라 그 원에 실제로 섞인 전체(seriesAll)를 모은다 — 라벨은
    // "이 자리에 무엇이 있는지"를 빠짐없이 보여야 한다. seriesAll 이 비면 대표로 폴백.
    for (const s of (f.properties.seriesAll || f.properties.series || "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)) {
      grp.series.add(s);
    }
    if (f.properties.prohibited === "1") grp.prohibited = true;
  }
  const out: Feature<Point, NotamLabelFeatureProps>[] = [];
  for (const grp of groups.values()) {
    const rep = pickSeries(grp.series); // 색 결정용 대표 1종
    if (!rep) continue; // 시리즈 미상 — 빈 글자 렌더 방지
    out.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [grp.lon, grp.lat] },
      properties: {
        series: seriesLabel(grp.series),
        rep,
        color: grp.prohibited ? NOTAM_PROHIBITED_COLOR : seriesColor(rep),
        prohibited: grp.prohibited ? "1" : "0",
      },
    });
  }
  return out;
}
