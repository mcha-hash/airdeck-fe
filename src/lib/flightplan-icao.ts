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
