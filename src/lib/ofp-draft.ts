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
import type { Aircraft } from "@/services/aircraft";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import type { components } from "@/types/api";
import { translate, type Lang } from "@/lib/i18n";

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
  /** W&B 마스터·기체 마스터 어디에도 제원이 없으면 미확정(undefined) — 화면/PDF 는 "—" 표시. */
  dewKg: number | undefined;
  sowKg: number | undefined;
  mtowKg: number | undefined;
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

/**
 * 선택된 스케줄들로 OFP 드래프트 구성 (정렬·기체제원·기본값 채움).
 *
 * `aircraft` — BE 기체 마스터(GET /aircrafts/{registrationNo}) 응답. W&B 마스터에 없는
 * 등록기호의 DEW/MTOW 를 여기서 보충한다. 등록기호가 다른 응답은 무시.
 */
export function buildOfpDraft(
  schedules: Schedule[],
  aircraft?: Aircraft | null,
): OfpDraft {
  const sorted = sortSchedules(schedules);
  const regMark = sorted[0]?.aircraftId ?? "";
  const variant = getVariantByReg(regMark)[0];
  const perf = getPerf(DEFAULT_AIRCRAFT_TYPE);

  // 제원 출처 우선순위: W&B 마스터(운영 manifest 실측·검증본) → BE 기체 마스터.
  // 어느 쪽에도 없으면 폴백 수치(과거 0/6400) 대신 미확정으로 둔다.
  // 6400 은 실재 HL9609/HL9610 의 MTOW 와 같아 폴백이면 조회 실패가 정상값처럼 보였다.
  const master =
    aircraft && aircraft.registrationNo === regMark ? aircraft : undefined;
  const dewKg = variant?.basicEmptyWeightKg ?? master?.emptyWeightKg;
  const sowKg =
    dewKg !== undefined
      ? dewKg + COCKPIT_DEFAULT_COUNT * COCKPIT_DEFAULT_KG_PER_PERSON
      : undefined;
  const mtowKg = variant?.maxGrossWeightKg ?? master?.maxWeightKg;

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

/**
 * 드래프트 → 계산 엔진 입력.
 * SOW/MTOW 가 미확정(기체 제원 조회 실패)이면 계산 자체를 막는다 — ZFW/TOW/LDW 등
 * 모든 하위 계산이 SOW 에, 초과 판정이 MTOW 에 의존하므로 잘못된 판정을 만들 바엔 차단한다.
 */
export function draftToCalcInput(draft: OfpDraft, lang: Lang): OfpCalcInput {
  if (draft.sowKg === undefined || draft.mtowKg === undefined) {
    // 메시지는 OFP 탭의 계산 오류 영역에 그대로 노출된다.
    throw new Error(
      translate(lang, "lib.ofp-draft.aircraftSpecMissing", {
        regMark: draft.regMark || translate(lang, "lib.ofp-draft.unregistered"),
      }),
    );
  }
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

type SavedOfpLeg = components["schemas"]["OfpLeg"];

const SAVED_TO_DRAFT = {
  distanceNm: "distanceNm",
  refuelKg: "refuelKg",
  altitudeFt: "cruiseAltitudeFt",
  groundSpeedKt: "groundSpeedKt",
  taxiFuelKg: "taxiFuelKg",
  groundTempC: "groundTempC",
  pax: "pax",
  cargoKg: "cargoKg",
} as const;

/** 노선 운항에서 매번 같은 값 — 이전 OFP 불러오기 대상. 승객·화물·지상온도는 그날 값이라 제외. */
const ROUTE_FIELDS = ["distanceNm", "refuelKg", "altitudeFt", "groundSpeedKt", "taxiFuelKg"] as const;
const ALL_FIELDS = Object.keys(SAVED_TO_DRAFT) as (keyof typeof SAVED_TO_DRAFT)[];

/** 저장된 레그 입력값 중 정의된 숫자만 드래프트 필드로 옮긴다. */
function pickNumbers(
  s: SavedOfpLeg,
  fields: readonly (keyof typeof SAVED_TO_DRAFT)[],
): Partial<OfpLegDraft> {
  const patch: Partial<OfpLegDraft> = {};
  for (const f of fields) {
    const v = s[f];
    if (typeof v === "number") patch[SAVED_TO_DRAFT[f]] = v;
  }
  return patch;
}

/**
 * 이 OFP 에 저장해 둔 입력값 복원 — 같은 스케줄 레그에 저장값을 덮는다.
 * 운항종류는 스케줄(basic 탭) 정본을 미러링하는 읽기전용 값이라 복원하지 않는다.
 */
export function restoreSavedLegs(
  draft: OfpDraft,
  saved: readonly SavedOfpLeg[] | undefined | null,
): OfpDraft {
  if (!saved?.length) return draft;
  return {
    ...draft,
    legs: draft.legs.map((l) => {
      const s = saved.find((x) => x.scheduleId && x.scheduleId === l.scheduleId);
      return s ? { ...l, ...pickNumbers(s, ALL_FIELDS) } : l;
    }),
  };
}

/**
 * 이전 OFP 의 노선 고정값(거리·급유·운항고도·GS·TAXI)을 레그 순서대로 복사한다.
 * 구간 순서가 완전히 같을 때만 복사하고, 아니면 null.
 */
export function copyRouteInputs(
  draft: OfpDraft,
  source: readonly SavedOfpLeg[] | undefined | null,
): OfpDraft | null {
  if (!source?.length || !sameSectors(draft, source)) return null;
  return {
    ...draft,
    legs: draft.legs.map((l, i) => ({ ...l, ...pickNumbers(source[i], ROUTE_FIELDS) })),
  };
}

/** 저장된 레그의 구간 순서가 드래프트와 같은지 (예: "RKSS - RKBE" → "RKBE - RKTV" …). */
export function sameSectors(
  draft: OfpDraft,
  source: readonly SavedOfpLeg[],
): boolean {
  return (
    source.length === draft.legs.length &&
    source.every((s, i) => s.sector === draft.legs[i].label)
  );
}
