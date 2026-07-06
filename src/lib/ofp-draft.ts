// OFP 드래프트: 선택된 운항스케줄(N개) → OFP 레그 입력으로 매핑
// ─────────────────────────────────────────────────────────────────────────────
// 스케줄에 없는 OFP 전용 값(거리·운항고도·지상온도·화물·급유)은 기본값으로 두고
// 사용자가 OFP 화면에서 편집한다. 승객수는 스케줄(예약)에서 auto-fill.

import {
  isSummer,
  PAX_KG_SUMMER,
  PAX_KG_WINTER,
  COCKPIT_DEFAULT_COUNT,
  COCKPIT_DEFAULT_KG_PER_PERSON,
} from "./wb-calculator";
import { getVariantByReg } from "./wb-aircraft-data";
import { getPerf, DEFAULT_TAXI_FUEL_KG } from "./ofp-performance";
import type { FlightRule, OfpCalcInput } from "./ofp-calc";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";

// 현재 운영 fleet 은 AW139 단일. 추후 기종 다변화 시 스케줄/기체 마스터에서 도출.
const DEFAULT_AIRCRAFT_TYPE = "AW139";
const DEFAULT_CRUISE_ALT_FT = 3000;
const DEFAULT_GROUND_TEMP_C = 15;
const DEFAULT_GROUND_SPEED_KT = 130;

export interface OfpLegDraft {
  scheduleId?: string;
  label: string;
  flightDate?: string;
  /** 출발 예정 시각 "HH:MM" — PDF 표시용 */
  etd?: string;
  /** 도착 예정 시각 "HH:MM" — PDF 표시용 */
  eta?: string;
  distanceNm: number;
  cruiseAltitudeFt: number;
  groundTempC: number;
  groundSpeedKt: number;
  pax: number;
  cargoKg: number;
  refuelKg: number;
  flightRule: FlightRule;
  taxiFuelKg: number;
}

export interface OfpDraft {
  aircraftType: string;
  regMark: string;
  dewKg: number;
  sowKg: number;
  mtowKg: number;
  /** 승객 표준체중 (kg) — W&B 계절표준 */
  paxWeightKg: number;
  legs: OfpLegDraft[];
}

/**
 * 스케줄 flight rule(I·V·Y·Z) → OFP leg rule(V·I) 매핑.
 * OFP 연료계산은 VFR/IFR 2분류만 — 순수 VFR(또는 미지정) 외(I·Y·Z)는 보수적으로 IFR(ALTERNATE·FINAL 반영).
 */
function toOfpRule(rule: string | undefined | null): FlightRule {
  return rule === "V" || !rule ? "V" : "I";
}

function sortSchedules(schedules: Schedule[]): Schedule[] {
  return [...schedules].sort((a, b) => {
    const da = a.flightDate ?? "9999-99-99";
    const db = b.flightDate ?? "9999-99-99";
    if (da !== db) return da.localeCompare(db);
    const ta = a.etd ?? "99:99:99";
    const tb = b.etd ?? "99:99:99";
    return String(ta).localeCompare(String(tb));
  });
}

/** 선택된 스케줄들로 OFP 드래프트 구성 (정렬·기체제원·기본값 채움) */
export function buildOfpDraft(schedules: Schedule[]): OfpDraft {
  const sorted = sortSchedules(schedules);
  const regMark = sorted[0]?.aircraftId ?? "";
  const variant = getVariantByReg(regMark)[0];
  const perf = getPerf(DEFAULT_AIRCRAFT_TYPE);

  const dewKg = variant?.basicEmptyWeightKg ?? 0;
  const sowKg =
    dewKg + COCKPIT_DEFAULT_COUNT * COCKPIT_DEFAULT_KG_PER_PERSON;
  const mtowKg = variant?.maxGrossWeightKg ?? 6400;

  const seasonDate = sorted[0]?.flightDate;
  const paxWeightKg =
    seasonDate && isSummer(seasonDate) ? PAX_KG_SUMMER : PAX_KG_WINTER;

  const legs: OfpLegDraft[] = sorted.map((s, i) => ({
    scheduleId: s.id,
    label: `${s.departureHeliportId ?? "?"} - ${s.arrivalHeliportId ?? "?"}`,
    flightDate: s.flightDate,
    etd: formatLocalTime(s.etd),
    eta: formatLocalTime(s.eta),
    distanceNm: 0,
    cruiseAltitudeFt: DEFAULT_CRUISE_ALT_FT,
    groundTempC: DEFAULT_GROUND_TEMP_C,
    groundSpeedKt: DEFAULT_GROUND_SPEED_KT,
    pax: s.passengerCount ?? 0,
    cargoKg: 0,
    refuelKg: 0,
    // 비행 규칙 정본 = 스케줄(basic 탭). leg rule 은 이를 미러링(읽기전용, V/I 매핑).
    flightRule: toOfpRule(s.flightRule),
    // 첫 출발 레그만 기종 기본 TAXI, 이후 0 (사용자 편집 가능)
    taxiFuelKg: i === 0 ? perf?.taxiFuelKg ?? DEFAULT_TAXI_FUEL_KG : 0,
  }));

  return { aircraftType: DEFAULT_AIRCRAFT_TYPE, regMark, dewKg, sowKg, mtowKg, paxWeightKg, legs };
}

/** 드래프트 → 계산 엔진 입력 */
export function draftToCalcInput(draft: OfpDraft): OfpCalcInput {
  return {
    aircraftType: draft.aircraftType,
    sowKg: draft.sowKg,
    mtowKg: draft.mtowKg,
    paxWeightKg: draft.paxWeightKg,
    legs: draft.legs.map((l) => ({
      label: l.label,
      scheduleId: l.scheduleId,
      distanceNm: l.distanceNm,
      cruiseAltitudeFt: l.cruiseAltitudeFt,
      groundTempC: l.groundTempC,
      groundSpeedKt: l.groundSpeedKt,
      pax: l.pax,
      cargoKg: l.cargoKg,
      refuelKg: l.refuelKg,
      flightRule: l.flightRule,
      taxiFuelKg: l.taxiFuelKg,
    })),
  };
}
