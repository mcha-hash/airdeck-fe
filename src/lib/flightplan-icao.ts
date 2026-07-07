// FlightplanResponse + schedule + aircraft 데이터를 ICAO Doc 4444 Appendix 2
// FPL 메시지 전문(raw)으로 조립. docs/12-fpl-icao-doc4444.md 매핑 기준.
//
// 한계: Item 9 WTC(wake turbulence) 와 Item 10(장비/감시) 은 현재 데이터 모델
// (FlightplanResponse / AircraftResponse) 에 컬럼이 없어 생략된다. 항공기 마스터에
// 해당 필드가 추가되면 input.wakeTurbulence / input.equipment 로 채워 출력 가능.

import { formatSpeedKt, formatAltitudeFt, KT_TO_KMH, FT_TO_M } from "./units";

export interface IcaoFplInput {
  callsign?: string | null; // Item 7
  flightRules?: string | null; // Item 8a (I/V/Y/Z)
  flightType?: string | null; // Item 8b (S/N/G/M/X)
  aircraftModel?: string | null; // Item 9 type (예: H160)
  wakeTurbulence?: string | null; // Item 9 WTC (L/M/H/J) — 없으면 생략
  equipment?: string | null; // Item 10 (예: SBDGM1RY/LB1U2V2) — 없으면 생략
  departureAerodrome?: string | null; // Item 13a
  departureTime?: string | null; // Item 13b — "HH:mm[:ss]"
  cruisingSpeed?: string | null; // Item 15a (예: N0130)
  cruisingLevel?: string | null; // Item 15b (예: VFR/A025)
  route?: string | null; // Item 15c
  destinationAerodrome?: string | null; // Item 16a
  totalEet?: string | null; // Item 16b — "HHmm"
  alternateAerodrome?: string | null; // Item 16c
  secondAlternate?: string | null; // Item 16d
  dof?: string | null; // Item 18 DOF/ — "YYYY-MM-DD"
  operator?: string | null; // Item 18 OPR/
  regMark?: string | null; // Item 18 REG/
  selcalCode?: string | null; // Item 18 SEL/
  departureAlternate?: string | null; // Item 18 DEP/
  otherInfo?: string | null; // Item 18 raw
  endurance?: string | null; // Item 19 E/ — "HHmm"
  personsOnBoard?: number | null; // Item 19 P/
  emergencyEquipment?: string | null; // Item 19 raw (R/U/V/E/S/P/D/M/J/L/F)
  pilotInCommand?: string | null; // Item 19 C/
  supplementaryInfo?: string | null; // Item 19 raw
}

/** ICAO 4-letter 미지정/좌표 운항 비행장 placeholder. */
const ZZZZ = "ZZZZ";

// ── ICAO Item 15 디코더 (온스크린 단위 힌트용) ──────────────────────────────
// FPL 입력은 ICAO 인코딩 문자열(N0165 / A025) 이라 사용자가 단위를 직관하기 어렵다.
// 표준 단위(kt/ft)와 변환 단위(km/h/m)를 풀어 힌트로 보여주기 위한 디코더.

/** ICAO Item 15a 순항속도 디코드. N####=kt, K####=km/h, M###=Mach(0.XX). 미해석 시 null. */
export function decodeIcaoSpeed(
  raw: string | null | undefined,
): { kt?: number; mach?: number } | null {
  const s = (raw ?? "").trim().toUpperCase();
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^N(\d{3,4})$/))) return { kt: Number.parseInt(m[1], 10) };
  if ((m = s.match(/^K(\d{3,4})$/)))
    return { kt: Math.round(Number.parseInt(m[1], 10) / KT_TO_KMH) };
  if ((m = s.match(/^M(\d{2,3})$/)))
    return { mach: Number.parseInt(m[1], 10) / 100 };
  return null;
}

/** ICAO Item 15b 순항고도 디코드. A###/F###=백 ft, S####/M####=십 m, VFR 등은 null. */
export function decodeIcaoLevel(
  raw: string | null | undefined,
): { ft?: number; fl?: number } | null {
  const s = (raw ?? "").trim().toUpperCase();
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^A(\d{2,3})$/)))
    return { ft: Number.parseInt(m[1], 10) * 100 };
  if ((m = s.match(/^F(\d{2,3})$/))) {
    const fl = Number.parseInt(m[1], 10);
    return { ft: fl * 100, fl };
  }
  if ((m = s.match(/^[SM](\d{2,4})$/)))
    return { ft: Math.round((Number.parseInt(m[1], 10) * 10) / FT_TO_M) };
  return null;
}

/**
 * ICAO Item 15 값(순항속도/고도) → 온스크린 단위 힌트 문자열.
 * 예: "N0165" → "165 kt (306 km/h)", "A025" → "2,500 ft (762 m)",
 *     "F350" → "FL350 · 35,000 ft (10,668 m)", "M082" → "Mach 0.82".
 * 해석 불가(VFR 등)면 null.
 */
export function fplUnitHint(
  raw: string | null | undefined,
  kind: "speed" | "level",
): string | null {
  if (kind === "speed") {
    const d = decodeIcaoSpeed(raw);
    if (!d) return null;
    if (typeof d.kt === "number") {
      const { primary, secondary } = formatSpeedKt(d.kt);
      return `${primary} (${secondary})`;
    }
    if (typeof d.mach === "number") return `Mach ${d.mach.toFixed(2)}`;
    return null;
  }
  const d = decodeIcaoLevel(raw);
  if (!d || typeof d.ft !== "number") return null;
  const { primary, secondary } = formatAltitudeFt(d.ft);
  return typeof d.fl === "number"
    ? `FL${String(d.fl).padStart(3, "0")} · ${primary} (${secondary})`
    : `${primary} (${secondary})`;
}

/** "HH:mm[:ss]" → "HHmm" (Item 13b/16b). 콜론 제거 후 앞 4자리. */
function toHHmm(time: string | null | undefined): string {
  if (!time) return "";
  const digits = time.replace(/[^0-9]/g, "");
  return digits.slice(0, 4).padEnd(4, "0");
}

/** "YYYY-MM-DD" → "YYMMDD" (Item 18 DOF/). */
function toDofYYMMDD(dof: string | null | undefined): string {
  if (!dof) return "";
  const m = dof.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${m[1].slice(2)}${m[2]}${m[3]}`;
}

function trimOrEmpty(v: string | null | undefined): string {
  return v ? v.trim() : "";
}

/**
 * ICAO FPL 메시지 전문 생성. 빈 필드는 placeholder(ZZZZ) 또는 생략.
 * 반환 예: (FPL-HL9201-VG-H160-ZZZZ0500-N0130VFR DCT-ZZZZ0100-DOF/250626 ...-E/0200 P/2 ...)
 */
export function buildIcaoFplMessage(input: IcaoFplInput): string {
  const fields: string[] = [];

  // Item 7 — 항공기 식별 (콜사인 ?? 등록기호)
  fields.push(trimOrEmpty(input.callsign) || trimOrEmpty(input.regMark) || ZZZZ);

  // Item 8 — 비행 규칙 + 유형
  const item8 = `${trimOrEmpty(input.flightRules)}${trimOrEmpty(input.flightType)}`;
  fields.push(item8 || "VG");

  // Item 9 — 기종 (+ WTC) / Item 10 — 장비
  const model = trimOrEmpty(input.aircraftModel) || ZZZZ;
  const wtc = trimOrEmpty(input.wakeTurbulence);
  const item9 = wtc ? `${model}/${wtc}` : model;
  const item10 = trimOrEmpty(input.equipment);
  fields.push(item10 ? `${item9}-${item10}` : item9);

  // Item 13 — 출발 비행장 + EOBT
  const depAd = trimOrEmpty(input.departureAerodrome) || ZZZZ;
  fields.push(`${depAd}${toHHmm(input.departureTime)}`);

  // Item 15 — 순항속도 + 고도 + 경로
  const speed = trimOrEmpty(input.cruisingSpeed);
  const level = trimOrEmpty(input.cruisingLevel);
  const route = trimOrEmpty(input.route) || "DCT";
  fields.push(`${speed}${level} ${route}`.trim());

  // Item 16 — 도착 비행장 + EET (+ 교체 비행장)
  const destAd = trimOrEmpty(input.destinationAerodrome) || ZZZZ;
  const alts = [
    trimOrEmpty(input.alternateAerodrome),
    trimOrEmpty(input.secondAlternate),
  ]
    .filter(Boolean)
    .join(" ");
  fields.push(
    `${destAd}${trimOrEmpty(input.totalEet)}${alts ? ` ${alts}` : ""}`,
  );

  // Item 18 — 기타 정보
  const item18Parts: string[] = [];
  const dof = toDofYYMMDD(input.dof);
  if (dof) item18Parts.push(`DOF/${dof}`);
  if (trimOrEmpty(input.operator))
    item18Parts.push(`OPR/${trimOrEmpty(input.operator)}`);
  if (trimOrEmpty(input.regMark))
    item18Parts.push(`REG/${trimOrEmpty(input.regMark)}`);
  if (trimOrEmpty(input.selcalCode))
    item18Parts.push(`SEL/${trimOrEmpty(input.selcalCode)}`);
  if (trimOrEmpty(input.departureAlternate))
    item18Parts.push(`DEP/${trimOrEmpty(input.departureAlternate)}`);
  if (trimOrEmpty(input.otherInfo))
    item18Parts.push(trimOrEmpty(input.otherInfo));
  fields.push(item18Parts.join(" ") || "0");

  // Item 19 — 보충 정보
  const item19Parts: string[] = [];
  if (trimOrEmpty(input.endurance))
    item19Parts.push(`E/${trimOrEmpty(input.endurance)}`);
  if (typeof input.personsOnBoard === "number" && input.personsOnBoard >= 0)
    item19Parts.push(`P/${input.personsOnBoard}`);
  if (trimOrEmpty(input.emergencyEquipment))
    item19Parts.push(trimOrEmpty(input.emergencyEquipment));
  if (trimOrEmpty(input.pilotInCommand))
    item19Parts.push(`C/${trimOrEmpty(input.pilotInCommand)}`);
  if (trimOrEmpty(input.supplementaryInfo))
    item19Parts.push(trimOrEmpty(input.supplementaryInfo));
  if (item19Parts.length > 0) fields.push(item19Parts.join(" "));

  // ICAO 표기 — Item 7·8 은 첫 줄에 함께, 이후 각 Item 은 `-` 로 시작하는 새 줄.
  // 마지막 줄 끝에 닫는 괄호. (otherInfo/supplementaryInfo 내부 줄바꿈은 그대로 유지)
  const [f7, f8, ...rest] = fields;
  const lines = [`(FPL-${f7}-${f8}`, ...rest.map((f) => `-${f}`)];
  return `${lines.join("\n")} )`;
}

// ── ATS 전문(제출용) 조립 — 다중레그 + AFTN 헤더 ────────────────────────────
// ICAO Doc 4444 App 2 전문에 사내 제출 헤더(제목·Input Time·AFTN 라우팅)와
// 다중착륙(연결편) Field 15 구간 EET·Field 18 DEP/DEST 평문설명을 더한 전체 문서.
// buildIcaoFplMessage(단일레그 본문)는 그대로 두고 이 함수가 상위에서 조립한다.

/** ATS 전문 Field 15 continuation 산출용 leg. */
export interface AtsFplLeg {
  /** 이 구간의 도착 지점 ICAO 코드(없으면 ZZZZ). */
  toCode?: string | null;
  /** 구간 소요(비행)시간 "HHmm" — ETD→ETA 파생. */
  segmentEet?: string | null;
  /** 트립 시작부터 누적 EET "HHmm". */
  cumulativeEet?: string | null;
}

/** 사내 제출 헤더(전문 상단). 값 없으면 해당 줄 생략. */
export interface AtsFplHeader {
  /** 문서 제목. 기본 "ATS 비행계획서". */
  title?: string | null;
  /** 작성/입력 시각 "YYYY-MM-DD HH:mm:ss". */
  inputTime?: string | null;
  /** 전송 채널/식별(예: 콜사인 라인 CVA5391). */
  channelId?: string | null;
  /** AFTN 우선순위(예: FF). addresses 와 함께 있을 때만 출력. */
  aftnPriority?: string | null;
  /** AFTN 8-letter 수신지시자 목록. */
  aftnAddresses?: string[] | null;
  /** 제출 DTG "DDHHmm"(예: 182234). */
  filingDtg?: string | null;
  /** AFTN 발신지시자(예: RKSSKAAO). */
  originator?: string | null;
}

export interface AtsFplInput extends IcaoFplInput {
  header?: AtsFplHeader | null;
  /** 다중레그(연결편) 구간. 2건 이상이면 Field 15 를 구간별로 조립. 비거나 1건이면 단일레그. */
  legs?: AtsFplLeg[] | null;
  /** Item 18 DEP/ — ZZZZ 출발 비행장 평문설명(ASCII). 출발지가 ZZZZ 일 때만 출력. */
  departureName?: string | null;
  /** Item 18 DEST/ — ZZZZ 목적지 평문설명(ASCII). 목적지가 ZZZZ 일 때만 출력. */
  destinationName?: string | null;
  /** 구간 EET 가 ETD→ETA 파생값이라 SOP 미확정 → true 면 "EET 확인필요" 주석 표기. */
  eetUncertain?: boolean;
}

/** ETD·ETA("HH:mm[:ss]") → 구간 소요시간 "HHmm". 음수/파싱불가면 "". 익일 도착(eta<etd) 보정. */
export function eetFromEtdEta(
  etd: string | null | undefined,
  eta: string | null | undefined,
): string {
  const toMin = (t: string | null | undefined): number | null => {
    if (!t) return null;
    const d = t.replace(/[^0-9]/g, "");
    if (d.length < 4) return null;
    const h = Number.parseInt(d.slice(0, 2), 10);
    const m = Number.parseInt(d.slice(2, 4), 10);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  };
  const a = toMin(etd);
  const b = toMin(eta);
  if (a === null || b === null) return "";
  let diff = b - a;
  if (diff < 0) diff += 24 * 60; // 자정 넘김
  return minutesToHHmm(diff);
}

/** 분 → "HHmm" (4자리). */
export function minutesToHHmm(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}`;
}

const ATS_INDENT = "     "; // Field 15/18 continuation 5칸 들여쓰기 (샘플 정렬)

/**
 * ATS 비행계획서 전문(제출용) 전체 문서 문자열 생성.
 * - header: 제목/Input Time/AFTN 라우팅(있는 값만).
 * - legs 2건 이상: Field 15 를 `<speed><level> DCT <wp><seg>/<cum>` 구간줄로 조립.
 * - departureName/destinationName: 출발·목적지가 ZZZZ 일 때만 Field 18 `DEP/`·`DEST/` 로 평문 출력.
 * 반환은 여러 줄 문자열(모노스페이스 렌더용).
 */
export function buildAtsFplTelegram(input: AtsFplInput): string {
  const out: string[] = [];
  const h = input.header ?? {};

  // ── 헤더 ──
  out.push(h.title?.trim() || "ATS 비행계획서");
  out.push("");
  if (h.inputTime?.trim()) out.push(`Input Time : ${h.inputTime.trim()}`);
  if (h.channelId?.trim()) out.push(h.channelId.trim());
  const addrs = (h.aftnAddresses ?? []).map((a) => a.trim()).filter(Boolean);
  if (h.aftnPriority?.trim() && addrs.length > 0)
    out.push(`${h.aftnPriority.trim()} ${addrs.join(" ")}`);
  const dtgLine = [h.filingDtg?.trim(), h.originator?.trim()]
    .filter(Boolean)
    .join(" ");
  if (dtgLine) out.push(dtgLine);

  // ── (FPL 본문 ──
  const legs = (input.legs ?? []).filter(Boolean);
  const isMultiLeg = legs.length >= 2;

  // Item 7·8·9·10·13 은 단일/다중 공통 — 기존 로직 재사용을 위해 부분 조립.
  const f7 = trimOrEmpty(input.callsign) || trimOrEmpty(input.regMark) || ZZZZ;
  const f8 = `${trimOrEmpty(input.flightRules)}${trimOrEmpty(input.flightType)}` || "VG";
  const model = trimOrEmpty(input.aircraftModel) || ZZZZ;
  const wtc = trimOrEmpty(input.wakeTurbulence);
  const item9 = wtc ? `${model}/${wtc}` : model;
  const item10 = trimOrEmpty(input.equipment);
  const f910 = item10 ? `${item9}-${item10}` : item9;
  const depAd = trimOrEmpty(input.departureAerodrome) || ZZZZ;
  const f13 = `${depAd}${toHHmm(input.departureTime)}`;

  out.push(` (FPL-${f7}-${f8}`);
  out.push(`-${f910}`);
  out.push(`-${f13}`);

  // Item 15 — 순항속도/고도 + 경로
  // 순수 VFR(flightRules="V") 은 고도 요소가 저장값 대신 리터럴 "VFR" (I/Y/Z 는 저장값 유지).
  const level =
    trimOrEmpty(input.flightRules).toUpperCase() === "V"
      ? "VFR"
      : trimOrEmpty(input.cruisingLevel);
  const speedLevel = `${trimOrEmpty(input.cruisingSpeed)}${level}`;
  if (isMultiLeg) {
    // 첫 줄: <speed><level> DCT <첫구간 도착지><seg>/<cum>, 이후 구간은 들여쓰기 DCT 줄.
    // 마지막 구간(목적지 복귀)은 Field 16 에 들어가므로 route 끝은 DCT 로 닫는다.
    const seg = (l: AtsFplLeg): string => {
      const to = trimOrEmpty(l.toCode) || ZZZZ;
      const s = trimOrEmpty(l.segmentEet);
      const c = trimOrEmpty(l.cumulativeEet);
      const eet = s || c ? `${s}/${c}` : "";
      return `DCT ${to}${eet}`.trim();
    };
    // 마지막 leg 는 목적지(Field16) 이므로 Field15 구간에서 제외, 대신 끝에 DCT.
    const routeLegs = legs.slice(0, -1);
    const first = routeLegs[0];
    const firstLine = `${speedLevel} ${first ? seg(first) : "DCT"}`.trim();
    out.push(`-${firstLine}`);
    for (const l of routeLegs.slice(1)) out.push(`${ATS_INDENT}${seg(l)}`);
    out.push(`${ATS_INDENT}DCT`);
  } else {
    const route = trimOrEmpty(input.route) || "DCT";
    out.push(`-${`${speedLevel} ${route}`.trim()}`);
  }

  // Item 16 — 도착 + 총 EET (+ 교체)
  const lastLeg = legs[legs.length - 1];
  const destAd =
    trimOrEmpty(input.destinationAerodrome) ||
    trimOrEmpty(lastLeg?.toCode) ||
    ZZZZ;
  const totalEet =
    trimOrEmpty(input.totalEet) || trimOrEmpty(lastLeg?.cumulativeEet);
  const alts = [
    trimOrEmpty(input.alternateAerodrome),
    trimOrEmpty(input.secondAlternate),
  ]
    .filter(Boolean)
    .join(" ");
  out.push(`-${destAd}${totalEet}${alts ? ` ${alts}` : ""}`);

  // Item 18 — 기타. ICAO Doc 4444 Appendix 2 지시자 순서: DEP, DEST, DOF, REG, SEL, OPR, TALT, otherInfo.
  // DEP/DEST 는 평문(공백 포함)이라 각자 독립 줄, 나머지 단축 지시자는 한 줄에 묶는다.
  const f18: string[] = [];
  if (depAd === ZZZZ && trimOrEmpty(input.departureName))
    f18.push(`DEP/${trimOrEmpty(input.departureName)}`);
  if (destAd === ZZZZ && trimOrEmpty(input.destinationName))
    f18.push(`DEST/${trimOrEmpty(input.destinationName)}`);
  const inline: string[] = [];
  const dof = toDofYYMMDD(input.dof);
  if (dof) inline.push(`DOF/${dof}`);
  if (trimOrEmpty(input.regMark)) inline.push(`REG/${trimOrEmpty(input.regMark)}`);
  if (trimOrEmpty(input.selcalCode)) inline.push(`SEL/${trimOrEmpty(input.selcalCode)}`);
  if (trimOrEmpty(input.operator)) inline.push(`OPR/${trimOrEmpty(input.operator)}`);
  if (trimOrEmpty(input.departureAlternate))
    inline.push(`TALT/${trimOrEmpty(input.departureAlternate)}`);
  if (inline.length) f18.push(inline.join(" "));
  if (trimOrEmpty(input.otherInfo)) f18.push(trimOrEmpty(input.otherInfo));
  const f18Body =
    f18.length > 0
      ? f18
          .map((line, i) => (i === 0 ? line : `${ATS_INDENT}${line}`))
          .join("\n")
      : "0";
  out.push(`-${f18Body}`);

  // Item 19 — 보충 (E/ P/ 3자리 zero-pad + emergency + C/)
  const f19: string[] = [];
  if (trimOrEmpty(input.endurance)) f19.push(`E/${trimOrEmpty(input.endurance)}`);
  if (typeof input.personsOnBoard === "number" && input.personsOnBoard >= 0)
    f19.push(`P/${String(input.personsOnBoard).padStart(3, "0")}`);
  if (trimOrEmpty(input.emergencyEquipment))
    f19.push(trimOrEmpty(input.emergencyEquipment));
  if (trimOrEmpty(input.pilotInCommand))
    f19.push(`C/${trimOrEmpty(input.pilotInCommand)}`);
  const f19Body = f19.join(" ");
  out.push(`-${f19Body})`);

  // 구간 EET 가 파생값이라 SOP 미확정 주석.
  if (input.eetUncertain && isMultiLeg) {
    out.push("");
    out.push(ATS_EET_NOTE);
  }

  return out.join("\n");
}

/** 구간 EET 파생 주석 문구(한글 — PDF 에선 Pretendard 로 분리 렌더). */
const ATS_EET_NOTE = "* 구간 EET 는 ETD→ETA 파생 자동계산값 — SOP 확인 필요";

/**
 * ATS 전문을 폰트 분리 렌더용 파트로 분해.
 * PDF 에서 제목·주석(한글)은 Pretendard, 본문(ASCII 전문)은 Courier(모노스페이스)로
 * 나눠 그리기 위함. buildAtsFplTelegram 결과를 마커 기준으로 분할(로직 중복 없음).
 */
export function buildAtsFplParts(input: AtsFplInput): {
  title: string;
  mono: string;
  note?: string;
} {
  const full = buildAtsFplTelegram(input);
  const lines = full.split("\n");
  const title = lines[0] ?? "";
  const noteIdx = lines.findIndex((l) => l.startsWith("* "));
  const note =
    noteIdx >= 0 ? lines.slice(noteIdx).join("\n").trim() : undefined;
  const monoEnd = noteIdx >= 0 ? noteIdx : lines.length;
  const mono = lines
    .slice(1, monoEnd)
    .join("\n")
    .replace(/^\n+/, "")
    .replace(/\n+$/, "");
  return { title, mono, note };
}
