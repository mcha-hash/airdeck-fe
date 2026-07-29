// NOTAM Q라인·본문 해석 — 원문 코드를 사람이 읽는 항목표로 푼다.
// 소비처: /notam 화면 상세, 지도 NOTAM 팝업 상세. (지오메트리는 notam-geo.ts)
//
// 한글 해석 범위는 Q라인의 traffic·purpose·scope 3개 축으로 한정한다. 값이 15개 내외로
// 고정된 ICAO enum 이라 사전이 작다. QCODE 자체(QFMAU 등)는 1000종이 넘어 사전을 두지
// 않고 BE 가 내려주는 qcodeMean(영문)을 그대로 쓴다.
import { fmtAltitude, parseNotamDtUtc } from "./notam-geo";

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

/** NOTAM 유형 — N(신규)/R(교체)/C(취소). */
const KIND: Record<string, Bilingual> = {
  N: { ko: "신규", en: "New" },
  R: { ko: "교체", en: "Replace" },
  C: { ko: "취소", en: "Cancel" },
};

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

/** yyMMddhhmm(UTC) → "2026-07-29 01:00Z". PERM 등 비수치는 원문 유지. */
function fmtFullDt(raw: string | null): string {
  if (!raw) return "";
  if (/PERM/i.test(raw)) return "PERM";
  const ms = parseNotamDtUtc(raw);
  if (ms == null) return raw;
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}Z`;
}

// 상세 항목표 라벨 — /notam 화면·지도 팝업이 공유한다. 각자 하드코딩하면 한글은 같은데
// 영문만 갈리는 사고가 난다(Effective vs Valid, Text vs Body 실제 발생).
export const NOTAM_FIELD_LABELS = {
  notamNo: { ko: "NOTAM 번호", en: "NOTAM No." },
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
  qcodeMean: string; // BE 제공 영문 의미 (없으면 빈 문자열)
  traffic: Bilingual | null;
  purpose: Bilingual | null;
  scope: Bilingual | null;
  altitude: string; // "GND–UNL"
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

  return {
    notamNo: header?.[1] ?? "",
    kind: header?.[2] ? (KIND[header[2]] ?? null) : null,
    supersedes: header?.[3] ?? null,
    fir: firCode ? (FIR[firCode] ?? { ko: firCode, en: firCode }) : null,
    qcode: qcode ?? "",
    qcodeMean: qcodeMean ?? "",
    traffic: traffic ? decodeTraffic(traffic) : null,
    purpose: purpose ? decodeLetters(purpose, PURPOSE) : null,
    scope: scope ? decodeLetters(scope, SCOPE) : null,
    altitude:
      lower !== undefined && upper !== undefined
        ? fmtAltitude(Number(lower), Number(upper))
        : "",
    location: field("A"),
    from: fmtFullDt(field("B") || null),
    to: fmtFullDt(field("C") || null),
    schedule: field("D"),
    body: field("E"),
  };
}
