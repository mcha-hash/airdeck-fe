import type { AircraftVariant, CgEnvelopePoint } from "./wb-aircraft-data";

export const KG_PER_LB = 0.453592;
export const PAX_KG_SUMMER = 75; // 5~10월 (ICAO 권장 하계 기준)
export const PAX_KG_WINTER = 77; // 11~4월 (ICAO 권장 동계 기준)
export const COCKPIT_DEFAULT_KG_PER_PERSON = 82;
export const COCKPIT_DEFAULT_COUNT = 2;

export interface WbInputs {
  paxFwd: number;
  paxMid: number;
  paxAft: number;
  baggageKg: number;
  fuelKg: number;
  flightDate: string; // YYYY-MM-DD
  cockpitCrewCount?: number;
  cockpitCrewKgPerPerson?: number;
}

export interface WbRow {
  key:
    | "basic"
    | "cockpit"
    | "sow"
    | "paxFwd"
    | "paxMid"
    | "paxAft"
    | "baggage"
    | "zfw"
    | "fuel"
    | "tow";
  label: { ko: string; en: string };
  count?: number | null;
  weightKg: number;
  weightLb: number;
  armIn: number | null; // subtotal 행은 null
  momentDiv100: number | null;
  isSubtotal?: boolean;
  isGrandTotal?: boolean;
}

export interface WbResult {
  rows: WbRow[];
  basicEmptyWeightLb: number;
  basicEmptyArmIn: number;
  zeroFuelWeightKg: number;
  zeroFuelWeightLb: number;
  zeroFuelArmIn: number;
  takeoffWeightKg: number;
  takeoffWeightLb: number;
  totalMomentDiv100: number;
  cgIn: number;
  paxKgPerPerson: number;
  isSummer: boolean;
  withinLimits: boolean;
  exceedances: {
    maxGrossWeight?: boolean;
    baggage?: boolean;
    cgForward?: boolean;
    cgAft?: boolean;
  };
}

/**
 * Point-in-polygon (ray casting). polygon 은 시계/반시계 어느 방향이든 OK.
 * 폴리곤 경계 위 점은 inside 로 간주.
 */
export function isPointInEnvelope(
  cgIn: number,
  weightLb: number,
  polygon: CgEnvelopePoint[]
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].cgIn;
    const yi = polygon[i].weightLb;
    const xj = polygon[j].cgIn;
    const yj = polygon[j].weightLb;
    const intersect =
      yi > weightLb !== yj > weightLb &&
      cgIn < ((xj - xi) * (weightLb - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/** date 의 월이 5~10이면 Summer, 나머지는 Winter */
export function isSummer(date: string): boolean {
  const month = new Date(date).getMonth() + 1; // 1-indexed
  return month >= 5 && month <= 10;
}

function makeRow(
  key: WbRow["key"],
  label: { ko: string; en: string },
  weightKg: number,
  armIn: number | null,
  count?: number | null,
  isSubtotal?: boolean,
  isGrandTotal?: boolean
): WbRow {
  const weightLb = kgToLb(weightKg);
  const momentDiv100 =
    armIn !== null ? (armIn * weightLb) / 100 : null;

  return {
    key,
    label,
    count: count ?? null,
    weightKg,
    weightLb,
    armIn,
    momentDiv100,
    isSubtotal,
    isGrandTotal,
  };
}

export function calculateWb(
  variant: AircraftVariant,
  inputs: WbInputs
): WbResult {
  const {
    paxFwd,
    paxMid,
    paxAft,
    baggageKg,
    fuelKg,
    flightDate,
    cockpitCrewCount = COCKPIT_DEFAULT_COUNT,
    cockpitCrewKgPerPerson = COCKPIT_DEFAULT_KG_PER_PERSON,
  } = inputs;

  const summer = isSummer(flightDate);
  const paxKg = summer ? PAX_KG_SUMMER : PAX_KG_WINTER;
  const s = variant.stations;

  // 행별 무게 계산
  const basicWeightKg = variant.basicEmptyWeightKg;
  const cockpitWeightKg = cockpitCrewCount * cockpitCrewKgPerPerson;
  const sowWeightKg = basicWeightKg + cockpitWeightKg;

  const paxFwdWeightKg = paxFwd * paxKg;
  const paxMidWeightKg = paxMid * paxKg;
  const paxAftWeightKg = paxAft * paxKg;

  const zfwWeightKg =
    sowWeightKg + paxFwdWeightKg + paxMidWeightKg + paxAftWeightKg + baggageKg;

  const towWeightKg = zfwWeightKg + fuelKg;

  // 행 배열 구성
  const basicRow = makeRow(
    "basic",
    { ko: "기본 중량 (BEW)", en: "Basic Empty Weight" },
    basicWeightKg,
    variant.basicEmptyArmIn
  );

  const cockpitRow = makeRow(
    "cockpit",
    { ko: "조종석 승무원", en: "Cockpit Crew" },
    cockpitWeightKg,
    s.cockpit,
    cockpitCrewCount
  );

  // SOW: subtotal — arm/moment 는 moment 합산에서 역산
  const sowLb = kgToLb(sowWeightKg);
  const sowMomentSum =
    (basicRow.momentDiv100 ?? 0) + (cockpitRow.momentDiv100 ?? 0);
  const sowArmIn = sowLb > 0 ? (sowMomentSum * 100) / sowLb : null;

  const sowRow: WbRow = {
    key: "sow",
    label: { ko: "표준 운용 중량 (SOW)", en: "Standard Operating Weight" },
    count: null,
    weightKg: sowWeightKg,
    weightLb: sowLb,
    armIn: sowArmIn,
    momentDiv100: sowMomentSum,
    isSubtotal: true,
  };

  const paxFwdRow = makeRow(
    "paxFwd",
    {
      ko: `PAX FWD (${variant.seats.fwd}석)`,
      en: `PAX FWD (${variant.seats.fwd} seats)`,
    },
    paxFwdWeightKg,
    s.paxFwd,
    paxFwd
  );

  const paxMidRow = makeRow(
    "paxMid",
    {
      ko: `PAX MID (${variant.seats.mid}석)`,
      en: `PAX MID (${variant.seats.mid} seats)`,
    },
    paxMidWeightKg,
    s.paxMid,
    paxMid
  );

  const paxAftRow = makeRow(
    "paxAft",
    {
      ko: `PAX AFT (${variant.seats.aft}석)`,
      en: `PAX AFT (${variant.seats.aft} seats)`,
    },
    paxAftWeightKg,
    s.paxAft,
    paxAft
  );

  const baggageRow = makeRow(
    "baggage",
    { ko: "수하물", en: "Baggage" },
    baggageKg,
    s.baggage
  );

  // ZFW: subtotal
  const zfwLb = kgToLb(zfwWeightKg);
  const zfwMomentSum =
    sowMomentSum +
    (paxFwdRow.momentDiv100 ?? 0) +
    (paxMidRow.momentDiv100 ?? 0) +
    (paxAftRow.momentDiv100 ?? 0) +
    (baggageRow.momentDiv100 ?? 0);
  const zfwArmIn = zfwLb > 0 ? (zfwMomentSum * 100) / zfwLb : null;

  const zfwRow: WbRow = {
    key: "zfw",
    label: { ko: "영연료 중량 (ZFW)", en: "Zero Fuel Weight" },
    count: null,
    weightKg: zfwWeightKg,
    weightLb: zfwLb,
    armIn: zfwArmIn,
    momentDiv100: zfwMomentSum,
    isSubtotal: true,
  };

  const fuelRow = makeRow(
    "fuel",
    { ko: "연료", en: "Fuel" },
    fuelKg,
    s.fuel
  );

  // TOW: grand total
  const towLb = kgToLb(towWeightKg);
  const totalMomentDiv100 =
    zfwMomentSum + (fuelRow.momentDiv100 ?? 0);
  const towArmIn = towLb > 0 ? (totalMomentDiv100 * 100) / towLb : null;

  const towRow: WbRow = {
    key: "tow",
    label: { ko: "이륙 중량 (TOW)", en: "Takeoff Weight" },
    count: null,
    weightKg: towWeightKg,
    weightLb: towLb,
    armIn: towArmIn,
    momentDiv100: totalMomentDiv100,
    isGrandTotal: true,
  };

  // CG 계산
  const cgIn = towLb > 0 ? (totalMomentDiv100 * 100) / towLb : 0;

  // CG 한계 검사 — envelope polygon 이 있으면 point-in-polygon, 없으면 fwd/aft 직선
  let cgForwardExceed = false;
  let cgAftExceed = false;
  if (variant.cgEnvelope && variant.cgEnvelope.length >= 3 && towLb > 0) {
    const inEnvelope = isPointInEnvelope(cgIn, towLb, variant.cgEnvelope);
    if (!inEnvelope) {
      // envelope 중앙 X 기준으로 fwd / aft 분류 (대략적 분기)
      const xs = variant.cgEnvelope.map((p) => p.cgIn);
      const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
      if (cgIn < midX) cgForwardExceed = true;
      else cgAftExceed = true;
    }
  } else {
    cgForwardExceed = cgIn < variant.cgLimitForwardIn;
    cgAftExceed = cgIn > variant.cgLimitAftIn;
  }

  const exceedances = {
    maxGrossWeight: towWeightKg > variant.maxGrossWeightKg,
    baggage: baggageKg > variant.maxBaggageKg,
    cgForward: cgForwardExceed,
    cgAft: cgAftExceed,
  };

  const withinLimits =
    !exceedances.maxGrossWeight &&
    !exceedances.baggage &&
    !exceedances.cgForward &&
    !exceedances.cgAft;

  return {
    rows: [
      basicRow,
      cockpitRow,
      sowRow,
      paxFwdRow,
      paxMidRow,
      paxAftRow,
      baggageRow,
      zfwRow,
      fuelRow,
      towRow,
    ],
    basicEmptyWeightLb: kgToLb(basicWeightKg),
    basicEmptyArmIn: variant.basicEmptyArmIn,
    zeroFuelWeightKg: zfwWeightKg,
    zeroFuelWeightLb: zfwLb,
    zeroFuelArmIn: zfwArmIn ?? variant.basicEmptyArmIn,
    takeoffWeightKg: towWeightKg,
    takeoffWeightLb: towLb,
    totalMomentDiv100,
    cgIn,
    paxKgPerPerson: paxKg,
    isSummer: summer,
    withinLimits,
    exceedances,
  };
}
