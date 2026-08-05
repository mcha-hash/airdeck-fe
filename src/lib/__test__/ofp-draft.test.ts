import { buildOfpDraft, draftToCalcInput } from "../ofp-draft";
import type { Schedule } from "@/services/schedule";

// ─────────────────────────────────────────────────────────────────────────────
// buildOfpDraft — 기체 마스터(wb-aircraft-data) 조회 실패 시 폴백 수치(0/6400)로
// 채우지 않고 미확정(undefined)으로 두는지 검증 (안전 핵심).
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

describe("buildOfpDraft — 기체 제원 조회 실패", () => {
  test("마스터에 없는 등록기호는 dewKg/sowKg/mtowKg 가 undefined (폴백 0/6400 아님)", () => {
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
    expect(() => draftToCalcInput(draft)).toThrow();
  });

  test("정상 등록기호 드래프트는 예외 없이 OfpCalcInput 을 반환한다", () => {
    const draft = buildOfpDraft([mkSchedule({ aircraftId: "HL9610" })]);
    const input = draftToCalcInput(draft);
    expect(input.sowKg).toBe(draft.sowKg);
    expect(input.mtowKg).toBe(6400);
  });
});
