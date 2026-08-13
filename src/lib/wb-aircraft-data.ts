// AW-139 W&B 기준값 — 출처: docs/archive/첨부 2. AW139 W&B Manifest(2025.05.07) (1).xlsx
// 검증 일자: 2026-05-12 (sheet1 / sheet3 / sheet4 / BEW 시트 셀 직접 확인)
//
// 검증된 정확값:
// - BEW 시트 (sheet9) row 7~12 의 C(kg) / G(arm IN) 컬럼
// - 각 manifest 시트 (sheet1=HL9609/9610 11석, sheet3=HL9487, sheet4=HL9698) 의 F열 (Arm IN)
// - 7석 변형 (sheet2 hidden) → BEW!row31/32 참조하나 해당 row 비어있음 → 운영 데이터 미완성 상태
//   → 본 코드에서 7석 variant 제외. BEW 입력 후 추가 권장.
//
// ※ 좌석 수와 좌석 위치(arm) 가 기체마다 다름. variant 마다 stations 직접 정의 (COMMON 공유 X)
// ※ CG 엔벨로프 폴리곤은 placeholder — TCDS/RFM Appendix A 로 보정 필요

export interface SeatLayout {
  fwd: number;
  mid: number;
  aft: number;
}

export interface AircraftStations {
  cockpit: number; // arm (IN)
  paxFwd: number; // PAX FWD 가 없는 variant 는 0
  paxMid: number;
  paxAft: number;
  baggage: number;
  fuel: number;
}

/** CG envelope 폴리곤 꼭짓점. 시계방향 순서 (외곽선 추적용). x=CG IN, y=GW LB. */
export interface CgEnvelopePoint {
  cgIn: number;
  weightLb: number;
}

export interface AircraftVariant {
  id: string; // 고유 식별자
  regMark: string; // 등록 기호
  variantLabel: { ko: string; en: string };
  seats: SeatLayout;
  basicEmptyWeightKg: number;
  basicEmptyArmIn: number;
  stations: AircraftStations;
  maxGrossWeightKg: number;
  maxBaggageKg: number;
  cgLimitForwardIn: number; // 대표값 fallback (cgEnvelope 가 정확한 한계)
  cgLimitAftIn: number; // 대표값 fallback
  /** CG envelope 폴리곤. 있으면 withinLimits 검사 시 point-in-polygon 으로 판정. */
  cgEnvelope?: CgEnvelopePoint[];
}

// ─── CG Envelope 폴리곤 (placeholder — TCDS 보정 필요) ────────────────────────
// 시계 방향. 좌하단 → 좌측 → 좌상단 → 우상단 → 우측 → 우하단
const CG_ENVELOPE_6400KG: CgEnvelopePoint[] = [
  { cgIn: 197, weightLb: 9700 },
  { cgIn: 197, weightLb: 11500 },
  { cgIn: 200, weightLb: 14112 },
  { cgIn: 217, weightLb: 14112 },
  { cgIn: 220, weightLb: 12500 },
  { cgIn: 220, weightLb: 9700 },
];
const CG_ENVELOPE_7000KG: CgEnvelopePoint[] = [
  { cgIn: 197, weightLb: 9700 },
  { cgIn: 197, weightLb: 12500 },
  { cgIn: 200, weightLb: 15435 },
  { cgIn: 217, weightLb: 15435 },
  { cgIn: 220, weightLb: 13800 },
  { cgIn: 220, weightLb: 9700 },
];

const CG_FWD_PLACEHOLDER = 197.0;
const CG_AFT_PLACEHOLDER = 220.0;

export const AW139_VARIANTS: AircraftVariant[] = [
  // ─── HL9609 (11석) ─────────────────────────────────────────────────────────
  // BEW: BEW!row8 → 4659 kg, 209.0295276 IN
  // Stations: sheet1 F열 (Cockpit=111, FWD=134.5, MID=188.5, AFT=220.5, Bag=283.5, Fuel=245)
  {
    id: "HL9609-11",
    regMark: "HL9609",
    variantLabel: { ko: "11석", en: "11 seats" },
    seats: { fwd: 4, mid: 3, aft: 4 },
    basicEmptyWeightKg: 4659,
    basicEmptyArmIn: 209.03,
    stations: {
      cockpit: 111.0,
      paxFwd: 134.5,
      paxMid: 188.5,
      paxAft: 220.5,
      baggage: 283.5,
      fuel: 245.0,
    },
    maxGrossWeightKg: 6400,
    maxBaggageKg: 200,
    cgLimitForwardIn: CG_FWD_PLACEHOLDER,
    cgLimitAftIn: CG_AFT_PLACEHOLDER,
    cgEnvelope: CG_ENVELOPE_6400KG,
  },

  // ─── HL9610 (11석) ─────────────────────────────────────────────────────────
  // BEW: BEW!row9 → 4657 kg, 208.482283 IN
  // Stations: sheet1 공유 (HL9609 와 같은 시트, 좌석 위치 동일)
  {
    id: "HL9610-11",
    regMark: "HL9610",
    variantLabel: { ko: "11석", en: "11 seats" },
    seats: { fwd: 4, mid: 3, aft: 4 },
    basicEmptyWeightKg: 4657,
    basicEmptyArmIn: 208.48,
    stations: {
      cockpit: 111.0,
      paxFwd: 134.5,
      paxMid: 188.5,
      paxAft: 220.5,
      baggage: 283.5,
      fuel: 245.0,
    },
    maxGrossWeightKg: 6400,
    maxBaggageKg: 200,
    cgLimitForwardIn: CG_FWD_PLACEHOLDER,
    cgLimitAftIn: CG_AFT_PLACEHOLDER,
    cgEnvelope: CG_ENVELOPE_6400KG,
  },

  // ─── HL9487 (6석 — PAX FWD 없음, MID 2석 + AFT 4석) ───────────────────────
  // BEW: BEW!row7 → 4726 kg, 208.5082689 IN
  // Stations: sheet3 F열 (Cockpit=111, MID=186.0, AFT=219.0, Bag=283.5, Fuel=245)
  // ※ PAX FWD 행 자체가 sheet3 에 없음
  {
    id: "HL9487-6",
    regMark: "HL9487",
    variantLabel: { ko: "6석 (VIP)", en: "6 seats (VIP)" },
    seats: { fwd: 0, mid: 2, aft: 4 },
    basicEmptyWeightKg: 4726,
    basicEmptyArmIn: 208.51,
    stations: {
      cockpit: 111.0,
      paxFwd: 0, // 미사용
      paxMid: 186.0,
      paxAft: 219.0,
      baggage: 283.5,
      fuel: 245.0,
    },
    maxGrossWeightKg: 6400,
    maxBaggageKg: 200,
    cgLimitForwardIn: CG_FWD_PLACEHOLDER,
    cgLimitAftIn: CG_AFT_PLACEHOLDER,
    cgEnvelope: CG_ENVELOPE_6400KG,
  },

  // ─── HL9698 (6석 — PAX FWD 없음, MID 2석 + AFT 4석, Max Gross 7000 kg) ────
  // BEW: BEW!row12 → 4883.5 kg, 208.878346 IN
  // Stations: sheet4 F열 (Cockpit=111, MID=4679/25.4=184.21, AFT=5566/25.4=219.13, Bag=283.5, Fuel=245)
  {
    id: "HL9698-6",
    regMark: "HL9698",
    variantLabel: { ko: "6석 (VIP)", en: "6 seats (VIP)" },
    seats: { fwd: 0, mid: 2, aft: 4 },
    basicEmptyWeightKg: 4883.5,
    basicEmptyArmIn: 208.88,
    stations: {
      cockpit: 111.0,
      paxFwd: 0, // 미사용
      paxMid: 184.21,
      paxAft: 219.13,
      baggage: 283.5,
      fuel: 245.0,
    },
    maxGrossWeightKg: 7000,
    maxBaggageKg: 200,
    cgLimitForwardIn: CG_FWD_PLACEHOLDER,
    cgLimitAftIn: CG_AFT_PLACEHOLDER,
    cgEnvelope: CG_ENVELOPE_7000KG,
  },

  // ─── 7석 변형 (HL9609 7석, HL9610 7석) ────────────────────────────────────
  // sheet2 (hidden) 가 BEW!C31/C32 를 참조하나 BEW 시트 row 31/32 는 비어있음
  // → 운영 BEW 데이터 미입력 상태이므로 본 코드에서 제외.
  // BEW 측정값 입력 후 다음과 같은 형태로 추가:
  //   { id: "HL9609-7", regMark: "HL9609", variantLabel: { ko: "7석", en: "7 seats" }, ... }
];

export function getVariant(id: string): AircraftVariant | undefined {
  return AW139_VARIANTS.find((v) => v.id === id);
}

export function getVariantByReg(regMark: string): AircraftVariant[] {
  return AW139_VARIANTS.filter((v) => v.regMark === regMark);
}
