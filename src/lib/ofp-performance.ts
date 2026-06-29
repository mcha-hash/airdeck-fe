// OFP(Operational Flight Plan) 기종별 성능·제원 임시 상수
// ─────────────────────────────────────────────────────────────────────────────
// ※ FE 임시 내장 데이터. BE 에 기종 성능표(FF/TAS) · TAXI fuel 컬럼이 추가되면 교체.
// ※ DEW/SOW/MTOW 는 W&B(src/lib/wb-aircraft-data.ts)에서 그대로 재사용하고,
//   여기서는 W&B 에 없는 OFP 전용 값(기준 FF/TAS, TAXI fuel, FCR, MZFW, MLDW)만 보관.
//
// 출처: 'Operational Flight Plan' 시트(K-Aviation) HL9610/AW139 예시값 역산.

/** 표준 기온감율: 1,000 ft 당 -2℃ (운항관리사 Q&A 기준) */
export const STD_LAPSE_RATE_C_PER_1000FT = 2;

/** 기종 미등록 시 TAXI fuel fallback (kg) */
export const DEFAULT_TAXI_FUEL_KG = 45;

export interface OfpAircraftPerf {
  /** 기준 연료유량 Fuel Flow (kg/hr) */
  baseFfKgHr: number;
  /** 기준 진대기속도 TAS (kt) */
  baseTasKt: number;
  /** 첫 출발 레그 TAXI 연료 기본값 (kg) */
  taxiFuelKg: number;
  /** Fuel Correction Rate — TRIP 연료/시간 보정율 (예: 0.04 = 4%) */
  fcr: number;
  /** 최대 영연료중량 MZFW (kg) */
  mzfwKg: number;
  /** 최대 착륙중량 MLDW (kg) */
  mldwKg: number;

  // ── FF/TAS 보정계수 (실측 성능데이터 확보 시 채움) ──
  // 현재 모두 0/undefined → 기준값(baseFf/baseTas) 고정 = 시트 예시 재현.
  // 실측 (TOW, 순항온도) → (FF, TAS) 관계가 확보되면 아래 계수만 채우면 변동 반영됨.
  /** TOW 1kg 증가당 FF 변화 (kg/hr) */
  ffPerKg?: number;
  /** 순항온도 1℃ 증가당 FF 변화 (kg/hr) */
  ffPerDegC?: number;
  /** 순항온도 1℃ 증가당 TAS 변화 (kt) */
  tasPerDegC?: number;
  /** 보정 기준 TOW (kg) */
  refTowKg?: number;
  /** 보정 기준 순항온도 (℃) */
  refTempC?: number;
}

export const OFP_AIRCRAFT_PERF: Record<string, OfpAircraftPerf> = {
  AW139: {
    baseFfKgHr: 405.288,
    baseTasKt: 135,
    taxiFuelKg: 45,
    fcr: 0.04,
    mzfwKg: 5400,
    mldwKg: 6400,
  },
};

export function getPerf(aircraftType: string): OfpAircraftPerf | undefined {
  return OFP_AIRCRAFT_PERF[aircraftType.toUpperCase()];
}

/**
 * 순항온도 = 지상온도 − 표준감율 × (운항고도ft / 1000)
 * 예: 지상 20℃, 3,000 ft → 20 − 2×3 = 14℃
 */
export function cruiseTempC(groundTempC: number, altitudeFt: number): number {
  return groundTempC - STD_LAPSE_RATE_C_PER_1000FT * (altitudeFt / 1000);
}

/**
 * (TOW, 순항온도) 기준 FF/TAS 산출.
 * 현재 보정계수가 비어 있으면 기준값을 그대로 반환(시트 예시 재현).
 * 계수가 채워지면 기준점 대비 선형 보정을 적용한다.
 */
export function getPerformance(
  perf: OfpAircraftPerf,
  opts?: { towKg?: number; cruiseTempC?: number }
): { ffKgHr: number; tasKt: number } {
  const refTow = perf.refTowKg ?? opts?.towKg ?? 0;
  const refTemp = perf.refTempC ?? opts?.cruiseTempC ?? 0;
  const dTow = (opts?.towKg ?? refTow) - refTow;
  const dTemp = (opts?.cruiseTempC ?? refTemp) - refTemp;

  const ffKgHr =
    perf.baseFfKgHr +
    (perf.ffPerKg ?? 0) * dTow +
    (perf.ffPerDegC ?? 0) * dTemp;
  const tasKt = perf.baseTasKt + (perf.tasPerDegC ?? 0) * dTemp;

  return { ffKgHr, tasKt };
}
