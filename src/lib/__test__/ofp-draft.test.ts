import {
  buildOfpDraft,
  draftToCalcInput,
  restoreSavedLegs,
  copyRouteInputs,
  type OfpDraft,
} from "../ofp-draft";
import type { Aircraft } from "@/services/aircraft";
import type { Schedule } from "@/services/schedule";

// ─────────────────────────────────────────────────────────────────────────────
// buildOfpDraft — 제원 출처 우선순위(W&B 마스터 → BE 기체 마스터)와, 어느 쪽에도
// 없을 때 폴백 수치(0/6400)로 채우지 않고 미확정(undefined)으로 두는지 검증 (안전 핵심).
// 6400 은 실재 HL9609/HL9610 의 MTOW 와 같아, 과거 폴백이면 조회 실패가 정상값처럼 보였다.
// ─────────────────────────────────────────────────────────────────────────────

let seq = 0;
function mkSchedule(p: {
  aircraftId?: string;
  flightDate?: string;
  etd?: string;
}): Schedule {
  return {
    id: `S${++seq}`,
    aircraftId: p.aircraftId,
    flightDate: p.flightDate,
    etd: p.etd,
  } as unknown as Schedule;
}

function mkAircraft(p: Partial<Aircraft> & { registrationNo: string }): Aircraft {
  return p as Aircraft;
}

describe("buildOfpDraft — 기체 제원 조회 실패", () => {
  test("어느 마스터에도 없는 등록기호는 dewKg/sowKg/mtowKg 가 undefined (폴백 0/6400 아님)", () => {
    const draft = buildOfpDraft([mkSchedule({ aircraftId: "HL0000" })]);
    expect(draft.dewKg).toBeUndefined();
    expect(draft.sowKg).toBeUndefined();
    expect(draft.mtowKg).toBeUndefined();
  });

  test("스케줄에 aircraftId 자체가 없는 경우도 undefined", () => {
    const draft = buildOfpDraft([mkSchedule({})]);
    expect(draft.dewKg).toBeUndefined();
    expect(draft.sowKg).toBeUndefined();
    expect(draft.mtowKg).toBeUndefined();
  });

  test("기체 마스터 응답에 중량 필드가 비어 있으면 여전히 undefined", () => {
    const draft = buildOfpDraft(
      [mkSchedule({ aircraftId: "HL0000" })],
      mkAircraft({ registrationNo: "HL0000" }),
    );
    expect(draft.dewKg).toBeUndefined();
    expect(draft.mtowKg).toBeUndefined();
  });
});

describe("buildOfpDraft — BE 기체 마스터 보충", () => {
  test("W&B 마스터에 없는 등록기호는 기체 마스터의 중량으로 채운다", () => {
    const draft = buildOfpDraft(
      [mkSchedule({ aircraftId: "HL1001" })],
      mkAircraft({
        registrationNo: "HL1001",
        emptyWeightKg: 4200,
        maxWeightKg: 6800,
      }),
    );
    expect(draft.dewKg).toBe(4200);
    expect(draft.mtowKg).toBe(6800);
    expect(draft.sowKg).toBeGreaterThan(4200);
    expect(() => draftToCalcInput(draft, "ko")).not.toThrow();
  });

  test("W&B 마스터에 있는 등록기호는 기체 마스터가 아닌 W&B 실측값을 쓴다", () => {
    const draft = buildOfpDraft(
      [mkSchedule({ aircraftId: "HL9610" })],
      mkAircraft({
        registrationNo: "HL9610",
        emptyWeightKg: 3685,
        maxWeightKg: 9999,
      }),
    );
    expect(draft.dewKg).toBe(4657);
    expect(draft.mtowKg).toBe(6400);
  });

  test("등록기호가 다른 기체 마스터 응답은 무시한다", () => {
    const draft = buildOfpDraft(
      [mkSchedule({ aircraftId: "HL1001" })],
      mkAircraft({
        registrationNo: "HL1002",
        emptyWeightKg: 4220,
        maxWeightKg: 6800,
      }),
    );
    expect(draft.dewKg).toBeUndefined();
    expect(draft.mtowKg).toBeUndefined();
  });
});

describe("buildOfpDraft — 정상 등록기호 (회귀 방지)", () => {
  test("HL9610 은 마스터 값 그대로 dewKg/sowKg/mtowKg 를 채운다", () => {
    const draft = buildOfpDraft([mkSchedule({ aircraftId: "HL9610" })]);
    // HL9610-11: basicEmptyWeightKg=4657, maxGrossWeightKg=6400
    // SOW = DEW + 조종석 인원 × 1인당 kg (wb-calculator COCKPIT_DEFAULT_*)
    expect(draft.dewKg).toBe(4657);
    expect(draft.mtowKg).toBe(6400);
    expect(draft.sowKg).toBeDefined();
    expect(draft.sowKg).toBeGreaterThan(draft.dewKg!);
  });
});

describe("draftToCalcInput — 기체 제원 미확정 시 계산 차단", () => {
  test("dewKg/mtowKg 가 undefined 인 드래프트는 예외를 던진다 (NaN·0 전파 금지)", () => {
    const draft = buildOfpDraft([mkSchedule({ aircraftId: "HL0000" })]);
    expect(() => draftToCalcInput(draft, "ko")).toThrow();
  });

  test("정상 등록기호 드래프트는 예외 없이 OfpCalcInput 을 반환한다", () => {
    const draft = buildOfpDraft([mkSchedule({ aircraftId: "HL9610" })]);
    const input = draftToCalcInput(draft, "ko");
    expect(input.sowKg).toBe(draft.sowKg);
    expect(input.mtowKg).toBe(6400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 저장 입력값 복원 / 이전 OFP 노선 고정값 복사
// ─────────────────────────────────────────────────────────────────────────────

function twoLegDraft(): OfpDraft {
  const draft = buildOfpDraft([
    { id: "A", aircraftId: "HL9609", flightDate: "2026-10-14", etd: "09:00:00", departureHeliportId: "RKSS", arrivalHeliportId: "RKBE", passengerCount: 3 },
    { id: "B", aircraftId: "HL9609", flightDate: "2026-10-14", etd: "10:00:00", departureHeliportId: "RKBE", arrivalHeliportId: "RKSS", passengerCount: 0 },
  ] as unknown as Schedule[]);
  return draft;
}

describe("restoreSavedLegs", () => {
  test("같은 스케줄 레그에 저장한 입력값을 모두 되돌린다 (운항종류 제외)", () => {
    const restored = restoreSavedLegs(twoLegDraft(), [
      { scheduleId: "B", rule: "I", distanceNm: 30, refuelKg: 0, altitudeFt: 2500, groundTempC: 20, groundSpeedKt: 120, pax: 5, cargoKg: 10, taxiFuelKg: 0 },
    ]);
    expect(restored.legs[0].distanceNm).toBe(0); // 저장값 없는 레그는 그대로
    expect(restored.legs[1]).toMatchObject({
      distanceNm: 30,
      cruiseAltitudeFt: 2500,
      groundTempC: 20,
      groundSpeedKt: 120,
      pax: 5,
      cargoKg: 10,
      flightRule: "V",
    });
  });

  test("저장값이 없으면 드래프트를 그대로 돌려준다", () => {
    const draft = twoLegDraft();
    expect(restoreSavedLegs(draft, [])).toBe(draft);
  });
});

describe("copyRouteInputs", () => {
  const prev = [
    { sector: "RKSS - RKBE", distanceNm: 30, refuelKg: 1150, altitudeFt: 3000, groundSpeedKt: 130, taxiFuelKg: 45, pax: 9, cargoKg: 50, groundTempC: 30 },
    { sector: "RKBE - RKSS", distanceNm: 30, refuelKg: 0, altitudeFt: 3000, groundSpeedKt: 130, taxiFuelKg: 0, pax: 9, cargoKg: 50, groundTempC: 30 },
  ];

  test("구간 순서가 같으면 거리·급유·고도·GS·TAXI 만 복사하고 승객·화물·지상온도는 유지", () => {
    const copied = copyRouteInputs(twoLegDraft(), prev)!;
    expect(copied.legs[0]).toMatchObject({
      distanceNm: 30,
      refuelKg: 1150,
      cruiseAltitudeFt: 3000,
      groundSpeedKt: 130,
      taxiFuelKg: 45,
      pax: 3,
      cargoKg: 0,
      groundTempC: 15,
    });
  });

  test("구간 순서나 개수가 다르면 null", () => {
    expect(copyRouteInputs(twoLegDraft(), [prev[1], prev[0]])).toBeNull();
    expect(copyRouteInputs(twoLegDraft(), [prev[0]])).toBeNull();
  });
});
