// NOTAM Q라인·본문 해석 — 원문 코드를 사람이 읽는 항목표로 푼다.
// 소비처: /notam 화면 상세, 지도 NOTAM 팝업 상세. (지오메트리는 notam-geo.ts)
//
// 한글 해석 범위는 Q라인의 traffic·purpose·scope 3개 축으로 한정한다. 값이 15개 내외로
// 고정된 ICAO enum 이라 사전이 작다. QCODE(QFMAU 등)는 "Q + 주제 2글자 + 상태 2글자"
// 조합이라 조합 수 자체는 많지만(주제 ~200종 · 상태 ~60종), 각 축은 고정 enum 이다.
// 다만 이 코드-축(2글자) 자체를 정확히 사전화하려면 ICAO 공식 표가 필요하고 틀리게
// 외우면 오역 위험이 크다. 대신 BE 가 이미 "주제 / 상태" 조합 결과를 qcodeMean(영문)
// 두 조각으로 잘라 내려주므로, 그 영문 구(句) 를 한글 사전에 대조해 병기한다.
// 사전은 BE 실제 응답(RKRR FIR 전수) 에 등장한 값만 담는다 — 추정 키를 넣으면 매칭이
// 조용히 실패한다. 사전에 없는 조각은 영문 원문을 그대로 남긴다.
import { fmtAltitude, fmtAltitudeKo, parseNotamDtUtc } from "./notam-geo";

export interface Bilingual {
  ko: string;
  en: string;
}

/** Q라인 traffic(2번째) — 대상 비행방식. */
const TRAFFIC: Record<string, Bilingual> = {
  I: { ko: "계기비행(IFR)", en: "IFR" },
  V: { ko: "시계비행(VFR)", en: "VFR" },
  IV: { ko: "계기비행(IFR) 및 시계비행(VFR)", en: "IFR and VFR" },
  K: { ko: "점검표(체크리스트)", en: "Checklist" },
};

/** Q라인 purpose(3번째) — 글자별 의미 조합. */
const PURPOSE: Record<string, Bilingual> = {
  N: { ko: "즉시 주의", en: "Immediate attention" },
  B: { ko: "PIB 포함", en: "PIB entry" },
  O: { ko: "항공기 운항", en: "Flight operations" },
  M: { ko: "기타(비운항)", en: "Miscellaneous" },
  K: { ko: "점검표(체크리스트)", en: "Checklist" },
};

/** Q라인 scope(4번째) — 글자별 의미 조합. */
const SCOPE: Record<string, Bilingual> = {
  A: { ko: "비행장", en: "Aerodrome" },
  E: { ko: "항로", en: "En-route" },
  W: { ko: "항행 경고", en: "Navigation warning" },
  K: { ko: "점검표(체크리스트)", en: "Checklist" },
};

/** 비행정보구역(FIR) — 국내 단일 구역만 해석하고 그 외는 코드 그대로. */
const FIR: Record<string, Bilingual> = {
  RKRR: { ko: "인천비행정보구역", en: "Incheon FIR" },
};

// NOTAM 시리즈 — 한국 AIP GEN 3.1 의 배분 기준. 지도 공역 색 범례와 상세 항목표가 공유한다.
// 배열인 이유는 범례 표시 순서(AIP 정의 순)를 고정하기 위해서다.
export const NOTAM_SERIES_LEGEND: { code: string; label: Bilingual }[] = [
  { code: "A", label: { ko: "국제공항", en: "International" } },
  { code: "C", label: { ko: "국내공항", en: "Domestic" } },
  { code: "D", label: { ko: "공역", en: "Airspace" } },
  { code: "E", label: { ko: "임시제한", en: "Temp. restricted" } },
  { code: "G", label: { ko: "GPS RAIM", en: "GPS RAIM" } },
  { code: "Z", label: { ko: "기타", en: "Other" } },
];

/** 시리즈 문자 → 뜻. 사전 밖 문자(수집원 확장 등)는 null — 호출부가 문자만 표기한다. */
export function decodeSeries(series: string): Bilingual | null {
  return NOTAM_SERIES_LEGEND.find((s) => s.code === series)?.label ?? null;
}

/** NOTAM 유형 — N(신규)/R(교체)/C(취소). */
const KIND: Record<string, Bilingual> = {
  N: { ko: "신규", en: "New" },
  R: { ko: "교체", en: "Replace" },
  C: { ko: "취소", en: "Cancel" },
};

// QCODE 해설(qcodeMean) "주제 / 상태" 중 주제 조각. 키는 BE 원문 소문자.
// 2026-08-05 RKRR FIR 전수(2,191건) 에 실제로 등장한 42종 — 추정 키가 아니라 실측이다.
// (전에는 축약 키를 추정으로 넣어 최다 항목인 "Runway (specify runway)" 조차 매칭되지
//  않았다.) 수집 범위 밖의 값은 매칭되지 않고 영문 원문이 그대로 남는다 — 정보 손실 없음.
const QCODE_TOPIC_KO: Record<string, string> = {
  "gnss airfield-specific operations (specify operation)":
    "위성항법(GNSS) 비행장별 운용(내용 명시)",
  "gnss area-wide operations (specify operation)":
    "위성항법(GNSS) 광역 운용(내용 명시)",
  "temporary restricted area (specify area)": "임시 비행제한구역(구역 명시)",
  "danger area (specify)": "위험구역(구역 명시)",
  "restricted area": "비행제한구역",
  "prohibited area (specify)": "비행금지구역(구역 명시)",
  "airspace reservation (specify)": "공역 예약(구역 명시)",
  "military operating area": "군 작전구역",
  "missile, gun or rocket firing": "미사일·포·로켓 사격",
  "parachute jumping exercise, paragliding or hang gliding":
    "낙하산 강하·패러글라이딩·행글라이딩",
  "unmanned aircraft": "무인항공기",
  "flight information region": "비행정보구역(FIR)",
  "ats route (specify)": "항공교통업무(ATS) 항로(항로 명시)",
  "flow control procedure": "교통흐름 조절 절차",
  "aerodrome": "비행장",
  "runway (specify runway)": "활주로(활주로 명시)",
  "taxiway(s) (specify)": "유도로(유도로 명시)",
  "taxiing guidance system": "지상유도시스템",
  "movement area": "이동지역",
  "apron": "계류장",
  "parking area": "주기 구역",
  "aircraft stands (specify)": "항공기 주기장(주기장 명시)",
  "declared distances (specify runway)": "공시거리(활주로 명시)",
  "obstacle(specify details)": "장애물(세부사항 명시)",
  "instrument landing system (specify runway)": "계기착륙시설(ILS, 활주로 명시)",
  "glide path (ils) (specify runway)": "활공각시설(ILS 글라이드패스, 활주로 명시)",
  "localizer (not associated with ils)": "로컬라이저(ILS 미연계)",
  "dme associated with ils": "ILS 연계 거리측정시설(DME)",
  "vor/dme": "전방향표지·거리측정시설(VOR/DME)",
  "vortac": "전방향표지·전술항행표지(VORTAC)",
  "tacan": "전술항행표지(TACAN)",
  "terminal area surveillance radar": "터미널구역 감시레이더(TAR)",
  "precision approach radar (specify runway)":
    "정밀접근레이더(PAR, 활주로 명시)",
  "secondary surveillance radar": "2차 감시레이더(SSR)",
  "surface movement radar": "지상이동 감시레이더(SMR)",
  "approach lighting system (specify runway and type)":
    "진입등시설(활주로·종류 명시)",
  "instrument approach procedure (specify type and runway)":
    "계기접근절차(종류·활주로 명시)",
  "standard instrument departure (specify route designator)":
    "표준계기출발절차(SID, 경로명 명시)",
  "air/ground facility (specify service and frequency)":
    "공대지 통신시설(업무·주파수 명시)",
  "selective calling system": "선택호출장치(SELCAL)",
  "meteorological service (specify type)": "기상업무(종류 명시)",
  "checklist": "점검표(체크리스트)",
};

// QCODE 해설(qcodeMean) "주제 / 상태" 중 상태 조각. 위와 같은 전수 수집 기준 17종.
const QCODE_STATUS_KO: Record<string, string> = {
  "plain language": "평문 기술",
  "activated": "활성화",
  "deactivated": "비활성화",
  "unserviceable": "사용 불가(고장)",
  "not available (specify reason if appropriate)": "사용 불가(사유 명시)",
  "closed": "폐쇄",
  "cancelled": "취소",
  "installed": "설치 완료",
  "erected": "설치됨(장애물)",
  "resumed normal operation": "정상 운용 재개",
  "will take place . . . (specify)": "시행 예정(내용 명시)",
  "limited to  . . .(specify)": "제한 운용(내용 명시)",
  "hours of service are now ... (specify)": "운영시간 변경(시간 명시)",
  "work in progress": "공사 중",
  "changed": "변경",
  "trigger": "트리거(AIRAC 개정 예고)",
  "checklist": "점검표(체크리스트)",
};

// BE qcodeMean("주제 / 상태" 영문) 을 한글로 병기.
// 구분자는 공백을 포함한 " / " 다 — 맨"/" 로 자르면 주제 안에 슬래시가 든 값("VOR/DME",
// "Air/ground facility …", 실측 18건) 이 3조각이 돼 통째로 매칭에 실패한다.
// 구분자가 정확히 1개가 아니면(형식이 깨진 경우) 원문을 그대로 양쪽에 둔다 — 잘못 쪼개
// 엉뚱하게 매핑하는 것보다 안전하다.
// 각 조각은 사전에 있으면 한글로, 없으면 영문 원문 그대로 — 정보 손실 없음.
function decodeQcodeMean(mean: string | null | undefined): Bilingual | null {
  const raw = (mean ?? "").trim();
  if (!raw) return null;
  const parts = raw.split(" / ");
  if (parts.length !== 2) return { ko: raw, en: raw };
  const [topic, status] = parts.map((p) => p.trim());
  const topicKo = QCODE_TOPIC_KO[topic.toLowerCase()] ?? topic;
  const statusKo = QCODE_STATUS_KO[status.toLowerCase()] ?? status;
  return { ko: `${topicKo} / ${statusKo}`, en: raw };
}

// 글자 조합(예 purpose "BO", scope "AE") 을 글자별 사전으로 풀어 이어 붙인다.
// 사전에 없는 글자는 원문자를 남겨 정보 손실을 막는다.
function decodeLetters(
  letters: string,
  dict: Record<string, Bilingual>,
): Bilingual {
  const ko: string[] = [];
  const en: string[] = [];
  for (const ch of letters) {
    const hit = dict[ch];
    ko.push(hit ? hit.ko : ch);
    en.push(hit ? hit.en : ch);
  }
  return { ko: ko.join(", "), en: en.join(", ") };
}

// traffic 은 "IV" 를 통째로 쓰는 관례가 있어 조합 우선 조회 후 글자별로 폴백.
function decodeTraffic(letters: string): Bilingual {
  return TRAFFIC[letters] ?? decodeLetters(letters, TRAFFIC);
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
  notamNo: { ko: "NOTAM 번호", en: "NOTAM No." },
  series: { ko: "시리즈", en: "Series" },
  fir: { ko: "비행정보구역", en: "FIR" },
  qcode: { ko: "QCODE", en: "QCODE" },
  traffic: { ko: "비행방식", en: "Traffic" },
  purpose: { ko: "목적", en: "Purpose" },
  scope: { ko: "적용범위", en: "Scope" },
  altitude: { ko: "고도", en: "Altitude" },
  location: { ko: "대상 지점", en: "Location" },
  effective: { ko: "유효기간", en: "Effective" },
  schedule: { ko: "활동시간", en: "Schedule" },
  body: { ko: "본문", en: "Text" },
} as const satisfies Record<string, Bilingual>;

export interface NotamDecoded {
  notamNo: string;
  kind: Bilingual | null; // 신규/교체/취소
  supersedes: string | null; // 교체·취소 대상 원본 번호
  fir: Bilingual | null;
  qcode: string; // "QFMAU"
  qcodeMean: Bilingual | null; // BE 제공 "주제 / 상태" 영문 — 매칭된 조각만 한글 병기
  // 아래 3축은 해석문과 Q라인 원문 글자를 함께 낸다. 원문 위 blockquote 와 대조하거나
  // 공식 브리핑과 코드로 맞춰볼 때 해석문만으로는 어느 글자에서 나왔는지 알 수 없다.
  traffic: Bilingual | null;
  trafficCode: string; // "IV"
  purpose: Bilingual | null;
  purposeCode: string; // "NBO"
  scope: Bilingual | null;
  scopeCode: string; // "A"
  altitude: Bilingual | null; // en="GND–UNL", ko="GND–UNL (지표~무제한)"
  location: string; // A) 지점
  from: string; // B) 시작 (UTC)
  to: string; // C) 종료 (UTC)
  schedule: string; // D) 활동시간 원문
  body: string; // E) 본문
}

// 원문(fullText) → 항목표용 구조. Q라인이 없거나 필드가 모자라도 가능한 만큼 채운다.
// qcodeMean 은 원문에 없으므로 BE 값을 인자로 받는다.
export function decodeNotam(
  fullText: string | undefined | null,
  qcodeMean?: string | null,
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
      ? fmtAltitude(Number(lower), Number(upper))
      : "";

  return {
    notamNo: header?.[1] ?? "",
    kind: header?.[2] ? (KIND[header[2]] ?? null) : null,
    supersedes: header?.[3] ?? null,
    fir: firCode ? (FIR[firCode] ?? { ko: firCode, en: firCode }) : null,
    qcode: qcode ?? "",
    qcodeMean: decodeQcodeMean(qcodeMean),
    traffic: traffic ? decodeTraffic(traffic) : null,
    trafficCode: traffic ?? "",
    purpose: purpose ? decodeLetters(purpose, PURPOSE) : null,
    purposeCode: purpose ?? "",
    scope: scope ? decodeLetters(scope, SCOPE) : null,
    scopeCode: scope ?? "",
    altitude: altitude
      ? { ko: fmtAltitudeKo(Number(lower), Number(upper)), en: altitude }
      : null,
    location: field("A"),
    from: fmtFullDt(field("B") || null),
    to: fmtFullDt(field("C") || null),
    schedule: field("D"),
    body: field("E"),
  };
}
