// NOTAM Q라인·본문 해석 — 원문 코드를 사람이 읽는 항목표로 푼다.
// 소비처: /notam 화면 상세, 지도 NOTAM 팝업 상세. (지오메트리는 notam-geo.ts)
//
// 한글 해석 범위는 Q라인의 traffic·purpose·scope 3개 축으로 한정한다. 값이 15개 내외로
// 고정된 ICAO enum 이라 사전이 작다. QCODE(QFMAU 등)는 "Q + 주제 2글자 + 상태 2글자"
// 조합이라 조합 수 자체는 많지만(주제 ~200종 · 상태 ~60종), 각 축은 고정 enum 이다.
// 다만 이 코드-축(2글자) 자체를 정확히 사전화하려면 ICAO 공식 표가 필요하고 틀리게
// 외우면 오역 위험이 크다. 대신 BE 가 이미 "주제 / 상태" 조합 결과를 qcodeMean(영문)
// 두 조각으로 잘라 내려주므로, 그 영문 구(句) 를 문구 키 표에 대조해 화면 언어로 옮긴다.
// 사전은 BE 실제 응답(RKRR FIR 전수) 에 등장한 값만 담는다 — 추정 키를 넣으면 매칭이
// 조용히 실패한다. 사전에 없는 조각은 영문 원문을 그대로 남긴다.
import { type Lang, type MessageKey, type Msg, translate } from "@/lib/i18n";
import { fmtAltitudeDetail, parseNotamDtUtc } from "./notam-geo";

export type Bilingual = Msg;

/** Q라인 traffic(2번째) — 대상 비행방식. */
const TRAFFIC: Record<string, Bilingual> = {
  I: { key: "lib.notam-decode.i" },
  V: { key: "lib.notam-decode.v" },
  IV: { key: "lib.notam-decode.iv" },
  K: { key: "lib.notam-decode.k" },
};

/** Q라인 purpose(3번째) — 글자별 의미 조합. */
const PURPOSE: Record<string, Bilingual> = {
  N: { key: "lib.notam-decode.n" },
  B: { key: "lib.notam-decode.b" },
  O: { key: "lib.notam-decode.o" },
  M: { key: "lib.notam-decode.m" },
  K: { key: "lib.notam-decode.k" },
};

/** Q라인 scope(4번째) — 글자별 의미 조합. */
const SCOPE: Record<string, Bilingual> = {
  A: { key: "lib.notam-decode.a" },
  E: { key: "lib.notam-decode.e" },
  W: { key: "lib.notam-decode.w" },
  K: { key: "lib.notam-decode.k" },
};

/** 비행정보구역(FIR) — 국내 단일 구역만 해석하고 그 외는 코드 그대로. */
const FIR: Record<string, Bilingual> = {
  RKRR: { key: "lib.notam-decode.rkrr" },
};

// NOTAM 시리즈 — 한국 AIP GEN 3.1 의 배분 기준. 지도 공역 색 범례와 상세 항목표가 공유한다.
// 배열인 이유는 범례 표시 순서(AIP 정의 순)를 고정하기 위해서다.
export const NOTAM_SERIES_LEGEND: { code: string; label: Bilingual }[] = [
  { code: "A", label: { key: "lib.notam-decode.label" } },
  { code: "C", label: { key: "lib.notam-decode.label_2" } },
  { code: "D", label: { key: "lib.notam-decode.label_3" } },
  { code: "E", label: { key: "lib.notam-decode.label_4" } },
  { code: "G", label: { key: "lib.notam-decode.label_5" } },
  { code: "Z", label: { key: "lib.notam-decode.label_6" } },
];

/** 시리즈 문자 → 뜻. 사전 밖 문자(수집원 확장 등)는 null — 호출부가 문자만 표기한다. */
export function decodeSeries(series: string): Bilingual | null {
  return NOTAM_SERIES_LEGEND.find((s) => s.code === series)?.label ?? null;
}

/** NOTAM 유형 — N(신규)/R(교체)/C(취소). */
const KIND: Record<string, Bilingual> = {
  N: { key: "lib.notam-decode.n_2" },
  R: { key: "lib.notam-decode.r" },
  C: { key: "lib.notam-decode.c" },
};

// QCODE 해설(qcodeMean) "주제 / 상태" 중 주제 조각 → 문구 키. 왼쪽은 BE 원문 소문자로,
// 데이터 대조용이다(화면 문구는 언어 파일에만 둔다. en 값은 BE 원문 표기 그대로).
// 2026-08-05 RKRR FIR 전수(2,191건) 에 실제로 등장한 42종 — 추정 키가 아니라 실측이다.
// (전에는 축약 키를 추정으로 넣어 최다 항목인 "Runway (specify runway)" 조차 매칭되지
//  않았다.) 수집 범위 밖의 값은 매칭되지 않고 영문 원문이 그대로 남는다 — 정보 손실 없음.
const QCODE_TOPIC: Record<string, MessageKey> = {
  "gnss airfield-specific operations (specify operation)": "lib.notam-decode.topicGnssAirfield",
  "gnss area-wide operations (specify operation)": "lib.notam-decode.topicGnssAreaWide",
  "temporary restricted area (specify area)": "lib.notam-decode.topicTempRestrictedArea",
  "danger area (specify)": "lib.notam-decode.topicDangerArea",
  "restricted area": "lib.notam-decode.topicRestrictedArea",
  "prohibited area (specify)": "lib.notam-decode.topicProhibitedArea",
  "airspace reservation (specify)": "lib.notam-decode.topicAirspaceReservation",
  "military operating area": "lib.notam-decode.topicMilitaryOperatingArea",
  "missile, gun or rocket firing": "lib.notam-decode.topicFiring",
  "parachute jumping exercise, paragliding or hang gliding": "lib.notam-decode.topicParachute",
  "unmanned aircraft": "lib.notam-decode.topicUnmannedAircraft",
  "flight information region": "lib.notam-decode.topicFir",
  "ats route (specify)": "lib.notam-decode.topicAtsRoute",
  "flow control procedure": "lib.notam-decode.topicFlowControl",
  "aerodrome": "lib.notam-decode.a",
  "runway (specify runway)": "lib.notam-decode.topicRunway",
  "taxiway(s) (specify)": "lib.notam-decode.topicTaxiway",
  "taxiing guidance system": "lib.notam-decode.topicTaxiingGuidance",
  "movement area": "lib.notam-decode.topicMovementArea",
  "apron": "lib.notam-decode.topicApron",
  "parking area": "lib.notam-decode.topicParkingArea",
  "aircraft stands (specify)": "lib.notam-decode.topicAircraftStands",
  "declared distances (specify runway)": "lib.notam-decode.topicDeclaredDistances",
  "obstacle(specify details)": "lib.notam-decode.topicObstacle",
  "instrument landing system (specify runway)": "lib.notam-decode.topicIls",
  "glide path (ils) (specify runway)": "lib.notam-decode.topicGlidePath",
  "localizer (not associated with ils)": "lib.notam-decode.topicLocalizer",
  "dme associated with ils": "lib.notam-decode.topicDmeIls",
  "vor/dme": "lib.notam-decode.topicVorDme",
  "vortac": "lib.notam-decode.topicVortac",
  "tacan": "lib.notam-decode.topicTacan",
  "terminal area surveillance radar": "lib.notam-decode.topicTar",
  "precision approach radar (specify runway)": "lib.notam-decode.topicPar",
  "secondary surveillance radar": "lib.notam-decode.topicSsr",
  "surface movement radar": "lib.notam-decode.topicSmr",
  "approach lighting system (specify runway and type)": "lib.notam-decode.topicApproachLighting",
  "instrument approach procedure (specify type and runway)": "lib.notam-decode.topicInstrumentApproach",
  "standard instrument departure (specify route designator)": "lib.notam-decode.topicSid",
  "air/ground facility (specify service and frequency)": "lib.notam-decode.topicAirGround",
  "selective calling system": "lib.notam-decode.topicSelcal",
  "meteorological service (specify type)": "lib.notam-decode.topicMetService",
  "checklist": "lib.notam-decode.k",
};

// QCODE 해설(qcodeMean) "주제 / 상태" 중 상태 조각. 위와 같은 전수 수집 기준 17종.
const QCODE_STATUS: Record<string, MessageKey> = {
  "plain language": "lib.notam-decode.statusPlainLanguage",
  "activated": "lib.notam-decode.statusActivated",
  "deactivated": "lib.notam-decode.statusDeactivated",
  "unserviceable": "lib.notam-decode.statusUnserviceable",
  "not available (specify reason if appropriate)": "lib.notam-decode.statusNotAvailable",
  "closed": "lib.notam-decode.statusClosed",
  "cancelled": "lib.notam-decode.statusCancelled",
  "installed": "lib.notam-decode.statusInstalled",
  "erected": "lib.notam-decode.statusErected",
  "resumed normal operation": "lib.notam-decode.statusResumedNormal",
  "will take place . . . (specify)": "lib.notam-decode.statusWillTakePlace",
  "limited to  . . .(specify)": "lib.notam-decode.statusLimitedTo",
  "hours of service are now ... (specify)": "lib.notam-decode.statusHoursChanged",
  "work in progress": "lib.notam-decode.statusWorkInProgress",
  "changed": "lib.notam-decode.statusChanged",
  "trigger": "lib.notam-decode.statusTrigger",
  "checklist": "lib.notam-decode.k",
};

// BE qcodeMean("주제 / 상태" 영문) 을 lang 언어로 옮긴다.
// 구분자는 공백을 포함한 " / " 다 — 맨"/" 로 자르면 주제 안에 슬래시가 든 값("VOR/DME",
// "Air/ground facility …", 실측 18건) 이 3조각이 돼 통째로 매칭에 실패한다.
// 구분자가 정확히 1개가 아니면(형식이 깨진 경우) 원문을 그대로 둔다 — 잘못 쪼개
// 엉뚱하게 매핑하는 것보다 안전하다.
// 각 조각은 사전에 있으면 번역문으로, 없으면 영문 원문 그대로 — 정보 손실 없음.
function decodeQcodeMean(mean: string | null | undefined, lang: Lang): string | null {
  const raw = (mean ?? "").trim();
  if (!raw) return null;
  const parts = raw.split(" / ");
  if (parts.length !== 2) return raw;
  const [topic, status] = parts.map((p) => p.trim());
  const topicKey = QCODE_TOPIC[topic.toLowerCase()];
  const statusKey = QCODE_STATUS[status.toLowerCase()];
  const topicText = topicKey ? translate(lang, topicKey) : topic;
  const statusText = statusKey ? translate(lang, statusKey) : status;
  return `${topicText} / ${statusText}`;
}

// 글자 조합(예 purpose "BO", scope "AE") 을 글자별 사전으로 풀어 이어 붙인다.
// 사전에 없는 글자는 원문자를 남겨 정보 손실을 막는다.
function decodeLetters(
  letters: string,
  dict: Record<string, Bilingual>,
  lang: Lang,
): string {
  return [...letters]
    .map((ch) => (dict[ch] ? translate(lang, dict[ch]) : ch))
    .join(", ");
}

// traffic 은 "IV" 를 통째로 쓰는 관례가 있어 조합 우선 조회 후 글자별로 폴백.
function decodeTraffic(letters: string, lang: Lang): string {
  return TRAFFIC[letters] ? translate(lang, TRAFFIC[letters]) : decodeLetters(letters, TRAFFIC, lang);
}

/**
 * yyMMddhhmm(UTC) → "2026-07-29 01:00Z (07-29 10:00 KST)". PERM 등 비수치는 원문 유지.
 * NOTAM 원문 기준은 UTC 라 그대로 앞세우고, 운항자가 바로 읽도록 한국시각을 괄호로 병기한다.
 * (날짜가 바뀌는 경우가 잦아 KST 쪽도 월-일을 함께 적는다.)
 */
function fmtFullDt(raw: string | null): string {
  if (!raw) return "";
  if (/PERM/i.test(raw)) return "PERM";
  const ms = parseNotamDtUtc(raw);
  if (ms == null) return raw;
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  const utc = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}Z`;
  const k = new Date(ms + 9 * 60 * 60 * 1000);
  const kst = `${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())} KST`;
  return `${utc} (${kst})`;
}

// 상세 항목표 라벨 — /notam 화면·지도 팝업이 공유한다. 각자 하드코딩하면 한글은 같은데
// 영문만 갈리는 사고가 난다(Effective vs Valid, Text vs Body 실제 발생).
export const NOTAM_FIELD_LABELS = {
  notamNo: { key: "lib.notam-decode.notamNo" },
  series: { key: "lib.notam-decode.series" },
  fir: { key: "lib.notam-decode.fir" },
  qcode: { key: "lib.notam-decode.qcode" },
  traffic: { key: "lib.notam-decode.traffic" },
  purpose: { key: "lib.notam-decode.purpose" },
  scope: { key: "lib.notam-decode.scope" },
  altitude: { key: "lib.notam-decode.altitude" },
  location: { key: "lib.notam-decode.location" },
  effective: { key: "lib.notam-decode.effective" },
  schedule: { key: "lib.notam-decode.schedule" },
  body: { key: "lib.notam-decode.body" },
} as const satisfies Record<string, Bilingual>;

export interface NotamDecoded {
  notamNo: string;
  kind: string | null; // 신규/교체/취소
  supersedes: string | null; // 교체·취소 대상 원본 번호
  fir: string | null;
  qcode: string; // "QFMAU"
  qcodeMean: string | null; // BE 제공 "주제 / 상태" 영문 — 매칭된 조각만 lang 언어로
  // 아래 3축은 해석문과 Q라인 원문 글자를 함께 낸다. 원문 위 blockquote 와 대조하거나
  // 공식 브리핑과 코드로 맞춰볼 때 해석문만으로는 어느 글자에서 나왔는지 알 수 없다.
  traffic: string | null;
  trafficCode: string; // "IV"
  purpose: string | null;
  purposeCode: string; // "NBO"
  scope: string | null;
  scopeCode: string; // "A"
  altitude: string | null; // en="GND–UNL", ko="GND–UNL (지표~무제한)"
  location: string; // A) 지점
  from: string; // B) 시작 (UTC)
  to: string; // C) 종료 (UTC)
  schedule: string; // D) 활동시간 원문
  body: string; // E) 본문
}

// 원문(fullText) → 항목표용 구조. Q라인이 없거나 필드가 모자라도 가능한 만큼 채운다.
// qcodeMean 은 원문에 없으므로 BE 값을 인자로 받는다. 해석문은 lang 언어로 만들어 돌려준다.
export function decodeNotam(
  fullText: string | undefined | null,
  qcodeMean: string | null | undefined,
  lang: Lang,
): NotamDecoded {
  const ft = fullText ?? "";
  const field = (letter: string): string => {
    // A)~E) 는 다음 필드 마커 직전까지. 본문(E)은 끝까지.
    const re = new RegExp(`\\b${letter}\\)([\\s\\S]*?)(?=\\b[A-G]\\)|$)`);
    const m = ft.match(re);
    return m ? m[1].trim().replace(/\)\s*$/, "").trim() : "";
  };
  const header = ft.match(/([A-Z]\d{4}\/\d{2})\s+NOTAM([NRC])(?:\s+([A-Z]\d{4}\/\d{2}))?/);
  const q = ft.match(/Q\)([^\r\n]+)/);
  const parts = q ? q[1].trim().split("/") : [];
  // Q라인은 FIR/Qcode/traffic/purpose/scope/lower/upper/coords 8필드 고정.
  const [firCode, qcode, traffic, purpose, scope, lower, upper] = parts;
  const altitude =
    lower !== undefined && upper !== undefined
      ? fmtAltitudeDetail(Number(lower), Number(upper), lang)
      : "";

  return {
    notamNo: header?.[1] ?? "",
    kind: header?.[2] && KIND[header[2]] ? translate(lang, KIND[header[2]]) : null,
    supersedes: header?.[3] ?? null,
    fir: firCode ? (FIR[firCode] ? translate(lang, FIR[firCode]) : firCode) : null,
    qcode: qcode ?? "",
    qcodeMean: decodeQcodeMean(qcodeMean, lang),
    traffic: traffic ? decodeTraffic(traffic, lang) : null,
    trafficCode: traffic ?? "",
    purpose: purpose ? decodeLetters(purpose, PURPOSE, lang) : null,
    purposeCode: purpose ?? "",
    scope: scope ? decodeLetters(scope, SCOPE, lang) : null,
    scopeCode: scope ?? "",
    altitude: altitude || null,
    location: field("A"),
    from: fmtFullDt(field("B") || null),
    to: fmtFullDt(field("C") || null),
    schedule: field("D"),
    body: field("E"),
  };
}
