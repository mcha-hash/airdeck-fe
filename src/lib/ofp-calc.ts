// OFP(Operational Flight Plan) 멀티-레그 연료·중량 계산 엔진
// ─────────────────────────────────────────────────────────────────────────────
// 1 OFP = N 레그(운항스케줄). 각 레그가 PDF 양식의 컬럼 1개에 대응.
// 연료는 첫 레그 급유 후 레그마다 차감·이월(FOD → 다음 레그 RAMP OUT)된다.
//
// 공식 출처: 'Operational Flight Plan' 시트(K-Aviation) 예시값 역산 (단위 테스트로 검증).
// 성능값(FF/TAS/TAXI/FCR/MZFW/MLDW)은 ofp-performance.ts, 제원(DEW/SOW/MTOW)은 W&B 재사용.

import { type Lang, translate } from "@/lib/i18n";
import {
  getPerf,
  getPerformance,
  cruiseTempC,
  type OfpAircraftPerf,
} from "./ofp-performance";

export type FlightRule = "V" | "I";

export interface OfpLegInput {
  /** 운항구간 라벨 (예: "OC - 수원") */
  label: string;
  /** 연결된 운항스케줄 ID */
  scheduleId?: string;
  /** 구간 거리 (NM) */
  distanceNm: number;
  /** 운항고도 (ft) */
  cruiseAltitudeFt: number;
  /** 지상온도 (℃) */
  groundTempC: number;
  /** 대지속도 Ground Speed (kt) — 표시용 */
  groundSpeedKt?: number;
  /** 승객 수 (명) — 예약에서 auto-fill, 포지셔닝 레그는 0 */
  pax: number;
  /** 화물 (kg) — 예약에서 auto-fill, 포지셔닝 레그는 0 */
  cargoKg: number;
  /** 급유량 (kg) — 보통 첫 레그만 > 0 */
  refuelKg: number;
  /** 비행 규칙: V(VFR) | I(IFR) */
  flightRule: FlightRule;
  /** TAXI 연료 (kg). 첫 레그만 기본 적용, 이후 0 + 사용자 입력 가능 */
  taxiFuelKg: number;
  /** IFR ALTERNATE 연료 (kg) — flightRule="I" 일 때만 */
  alternateFuelKg?: number;
  /** IFR FINAL RESERVE 시간 (분) — flightRule="I" 일 때만, 기본 30분 */
  finalReserveMin?: number;
}

export interface OfpCalcInput {
  /** perf 룩업 키 (예: "AW139") */
  aircraftType: string;
  /** 표준 운용 중량 SOW (kg) — W&B: DEW + 조종석 승무원 */
  sowKg: number;
  /** 최대 이륙중량 MTOW (kg) — W&B variant.maxGrossWeightKg */
  mtowKg: number;
  /** 승객 표준체중 (kg) — W&B 계절표준(하계 75 / 동계 77) */
  paxWeightKg: number;
  legs: OfpLegInput[];
}

/** 연료/시간 한 쌍 */
export interface FuelTime {
  /** 연료 (kg) */
  fuel: number;
  /** 시간 (min) */
  time: number;
}

/** PLAN DETAIL — 레그별 연료 흐름 */
export interface OfpLegDetail {
  trip: FuelTime;
  cont: FuelTime; // CONT (10%)
  vfr: FuelTime;
  alternate: FuelTime;
  finalRes: FuelTime;
  reserve: FuelTime; // CONT + VFR + ALTERNATE + FINAL RES
  reqd: FuelTime; // TRIP + RESERVE
  disc: FuelTime; // PLN TAKEOFF − REQD (잔여 재량연료)
  plnTakeoff: FuelTime; // RAMP OUT − TAXI
  taxi: FuelTime;
  rampOut: FuelTime; // 이전레그 FOD + 급유
  fod: FuelTime; // RAMP OUT − TAXI − TRIP (다음레그로 이월)
}

/** PLAN SUMMARY — 레그별 중량·성능 */
export interface OfpLegSummary {
  label: string;
  scheduleId?: string;
  refuelKg: number;
  cruiseAltitudeFt: number;
  groundTempC: number;
  cruiseTempC: number;
  groundSpeedKt?: number;
  pax: number;
  cargoKg: number;
  pld: number; // 승객체중 + 화물
  zfw: number; // SOW + PLD
  tof: number; // = PLN TAKEOFF 연료
  tow: number; // ZFW + TOF
  tripKg: number; // = detail.trip.fuel
  ldw: number; // TOW − TRIP
  distanceNm: number;
  ffKgHr: number;
  tasKt: number;
  exceedances: {
    mtow: boolean;
    mzfw: boolean;
    mldw: boolean;
  };
}

export interface OfpLegResult {
  summary: OfpLegSummary;
  detail: OfpLegDetail;
}

export interface OfpCalcResult {
  perf: OfpAircraftPerf;
  legs: OfpLegResult[];
}

const round = Math.round;
const ceil = Math.ceil;

const fuelToMin = (fuelKg: number, ffKgHr: number): number =>
  ffKgHr > 0 ? (fuelKg / ffKgHr) * 60 : 0;
const minToFuel = (min: number, ffKgHr: number): number =>
  (min / 60) * ffKgHr;

const DEFAULT_FINAL_RESERVE_MIN = 30;

export function calculateOfp(input: OfpCalcInput, lang: Lang): OfpCalcResult {
  const perf = getPerf(input.aircraftType);
  if (!perf) {
    throw new Error(
      translate(lang, "lib.ofp-calc.performanceDataMissing", { aircraftType: input.aircraftType }),
    );
  }

  const legs: OfpLegResult[] = [];
  let prevFodFuel = 0;

  for (const leg of input.legs) {
    const tempCruise = cruiseTempC(leg.groundTempC, leg.cruiseAltitudeFt);

    // 중량 선계산 (FF/TAS 보정 입력용). 현재 보정계수 0 → 결과 불변.
    const pld = leg.pax * input.paxWeightKg + leg.cargoKg;
    const zfw = input.sowKg + pld;

    const { ffKgHr, tasKt } = getPerformance(perf, {
      towKg: zfw, // 보정계수 도입 시 TOF 포함 반복계산 필요(현재 0이므로 무관)
      cruiseTempC: tempCruise,
    });

    // ── PLAN DETAIL ──
    const tripFuelRaw = (leg.distanceNm / tasKt) * ffKgHr * (1 + perf.fcr);
    const tripTimeRaw = (leg.distanceNm / tasKt) * (1 + perf.fcr) * 60;
    const trip: FuelTime = { fuel: round(tripFuelRaw), time: ceil(tripTimeRaw) };

    const contFuel = ceil(tripFuelRaw * 0.1);
    const cont: FuelTime = {
      fuel: contFuel,
      time: ceil(fuelToMin(contFuel, ffKgHr)),
    };

    const isVfr = leg.flightRule === "V";
    const vfrFuel = isVfr ? ceil(minToFuel(20, ffKgHr)) : 0;
    const vfr: FuelTime = { fuel: vfrFuel, time: isVfr ? 20 : 0 };

    const altFuel = !isVfr ? leg.alternateFuelKg ?? 0 : 0;
    const alternate: FuelTime = {
      fuel: altFuel,
      time: round(fuelToMin(altFuel, ffKgHr)),
    };

    const finalMin = !isVfr
      ? leg.finalReserveMin ?? DEFAULT_FINAL_RESERVE_MIN
      : 0;
    const finalFuel = !isVfr ? ceil(minToFuel(finalMin, ffKgHr)) : 0;
    const finalRes: FuelTime = { fuel: finalFuel, time: finalMin };

    const reserveFuel = contFuel + vfrFuel + altFuel + finalFuel;
    const reserve: FuelTime = {
      fuel: reserveFuel,
      time: cont.time + vfr.time + alternate.time + finalRes.time,
    };

    const reqdFuel = trip.fuel + reserveFuel;
    const reqd: FuelTime = {
      fuel: reqdFuel,
      time: round(fuelToMin(reqdFuel, ffKgHr)),
    };

    const taxiFuel = leg.taxiFuelKg;
    const taxi: FuelTime = {
      fuel: taxiFuel,
      time: round(fuelToMin(taxiFuel, ffKgHr)),
    };

    const rampOutFuel = prevFodFuel + leg.refuelKg;
    const rampOut: FuelTime = {
      fuel: rampOutFuel,
      time: round(fuelToMin(rampOutFuel, ffKgHr)),
    };

    const plnTakeoffFuel = rampOutFuel - taxiFuel;
    const plnTakeoff: FuelTime = {
      fuel: plnTakeoffFuel,
      time: round(fuelToMin(plnTakeoffFuel, ffKgHr)),
    };

    const discFuel = plnTakeoffFuel - reqdFuel;
    const disc: FuelTime = {
      fuel: discFuel,
      time: round(fuelToMin(discFuel, ffKgHr)),
    };

    const fodFuel = rampOutFuel - taxiFuel - trip.fuel;
    const fod: FuelTime = {
      fuel: fodFuel,
      time: round(fuelToMin(fodFuel, ffKgHr)),
    };

    // ── PLAN SUMMARY ──
    const tof = plnTakeoffFuel;
    const tow = zfw + tof;
    const ldw = tow - trip.fuel;

    const summary: OfpLegSummary = {
      label: leg.label,
      scheduleId: leg.scheduleId,
      refuelKg: leg.refuelKg,
      cruiseAltitudeFt: leg.cruiseAltitudeFt,
      groundTempC: leg.groundTempC,
      cruiseTempC: tempCruise,
      groundSpeedKt: leg.groundSpeedKt,
      pax: leg.pax,
      cargoKg: leg.cargoKg,
      pld,
      zfw,
      tof,
      tow,
      tripKg: trip.fuel,
      ldw,
      distanceNm: leg.distanceNm,
      ffKgHr,
      tasKt,
      exceedances: {
        mtow: tow > input.mtowKg,
        mzfw: zfw > perf.mzfwKg,
        mldw: ldw > perf.mldwKg,
      },
    };

    legs.push({
      summary,
      detail: {
        trip,
        cont,
        vfr,
        alternate,
        finalRes,
        reserve,
        reqd,
        disc,
        plnTakeoff,
        taxi,
        rampOut,
        fod,
      },
    });

    prevFodFuel = fodFuel;
  }

  return { perf, legs };
}

/**
 * TAXI 연료 기본값 규칙: 첫 출발 레그만 기종 기본값, 이후 레그는 0.
 * 사용자가 임의값을 입력하면 override 가 우선.
 */
export function defaultTaxiFuelKg(
  legIndex: number,
  perf: OfpAircraftPerf,
  override?: number
): number {
  if (override !== undefined) return override;
  return legIndex === 0 ? perf.taxiFuelKg : 0;
}
