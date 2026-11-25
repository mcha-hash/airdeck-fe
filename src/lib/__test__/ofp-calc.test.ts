import { calculateOfp, type OfpCalcInput } from "../ofp-calc";
import { cruiseTempC } from "../ofp-performance";

// ─────────────────────────────────────────────────────────────────────────────
// 'Operational Flight Plan' 시트(K-Aviation) 예시 재현 검증
//   기체: HL9610 / AW139, SOW=4821(=DEW 4657 + 조종석 2×82), MTOW=6400
//   노선: OC-수원 / 수원-구미 / 구미-수원 / 수원-OC (4 레그)
//   ※ 시트 원본은 TAXI 를 전 레그 45kg, 승객체중 77kg(동계값)로 계산 → 그대로 입력해 재현.
// ─────────────────────────────────────────────────────────────────────────────

const SHEET_INPUT: OfpCalcInput = {
  aircraftType: "AW139",
  sowKg: 4821,
  mtowKg: 6400,
  paxWeightKg: 77,
  legs: [
    {
      label: "OC - 수원",
      distanceNm: 30,
      cruiseAltitudeFt: 3000,
      groundTempC: 20,
      groundSpeedKt: 130,
      pax: 0,
      cargoKg: 5,
      refuelKg: 1150,
      flightRule: "V",
      taxiFuelKg: 45,
    },
    {
      label: "수원 - 구미",
      distanceNm: 98,
      cruiseAltitudeFt: 3000,
      groundTempC: 18,
      groundSpeedKt: 130,
      pax: 4,
      cargoKg: 15,
      refuelKg: 0,
      flightRule: "V",
      taxiFuelKg: 45,
    },
    {
      label: "구미 - 수원",
      distanceNm: 98,
      cruiseAltitudeFt: 3000,
      groundTempC: 19,
      groundSpeedKt: 130,
      pax: 3,
      cargoKg: 20,
      refuelKg: 0,
      flightRule: "V",
      taxiFuelKg: 45,
    },
    {
      label: "수원 - OC",
      distanceNm: 30,
      cruiseAltitudeFt: 3000,
      groundTempC: 22,
      groundSpeedKt: 130,
      pax: 3,
      cargoKg: 60,
      refuelKg: 0,
      flightRule: "V",
      taxiFuelKg: 45,
    },
  ],
};

describe("cruiseTempC (표준감율 -2℃/1000ft)", () => {
  test("지상 20℃, 3000ft → 14℃", () => {
    expect(cruiseTempC(20, 3000)).toBe(14);
  });
});

describe("calculateOfp — 시트 PLAN SUMMARY 재현", () => {
  const { legs } = calculateOfp(SHEET_INPUT, "en");

  // [pld, zfw, tof, tow, trip, ldw]
  const expected = [
    [5, 4826, 1105, 5931, 94, 5837],
    [323, 5144, 966, 6110, 306, 5804],
    [251, 5072, 615, 5687, 306, 5381],
    [291, 5112, 264, 5376, 94, 5282],
  ];

  legs.forEach((leg, i) => {
    const s = leg.summary;
    const [pld, zfw, tof, tow, trip, ldw] = expected[i];
    test(`leg${i + 1} ${s.label}`, () => {
      expect(s.pld).toBe(pld);
      expect(s.zfw).toBe(zfw);
      expect(s.tof).toBe(tof);
      expect(s.tow).toBe(tow);
      expect(s.tripKg).toBe(trip);
      expect(s.ldw).toBe(ldw);
    });
  });

  test("FF/TAS 기준값 고정 (405.288 / 135)", () => {
    legs.forEach((leg) => {
      expect(leg.summary.ffKgHr).toBeCloseTo(405.288, 3);
      expect(leg.summary.tasKt).toBe(135);
    });
  });
});

describe("calculateOfp — 시트 PLAN DETAIL 재현 (연료/시간)", () => {
  const { legs } = calculateOfp(SHEET_INPUT, "en");

  // 각 레그: [trip, cont, vfr, reserve, reqd, disc, plnTakeoff, taxi, rampOut, fod]
  // 값은 [fuel, time]
  const expected = [
    {
      trip: [94, 14], cont: [10, 2], vfr: [136, 20], reserve: [146, 22],
      reqd: [240, 36], disc: [865, 128], plnTakeoff: [1105, 164],
      taxi: [45, 7], rampOut: [1150, 170], fod: [1011, 150],
    },
    {
      trip: [306, 46], cont: [31, 5], vfr: [136, 20], reserve: [167, 25],
      reqd: [473, 70], disc: [493, 73], plnTakeoff: [966, 143],
      taxi: [45, 7], rampOut: [1011, 150], fod: [660, 98],
    },
    {
      trip: [306, 46], cont: [31, 5], vfr: [136, 20], reserve: [167, 25],
      reqd: [473, 70], disc: [142, 21], plnTakeoff: [615, 91],
      taxi: [45, 7], rampOut: [660, 98], fod: [309, 46],
    },
    {
      trip: [94, 14], cont: [10, 2], vfr: [136, 20], reserve: [146, 22],
      reqd: [240, 36], disc: [24, 4], plnTakeoff: [264, 39],
      taxi: [45, 7], rampOut: [309, 46], fod: [170, 25],
    },
  ];

  legs.forEach((leg, i) => {
    const d = leg.detail;
    const e = expected[i];
    describe(`leg${i + 1} ${leg.summary.label}`, () => {
      (Object.keys(e) as (keyof typeof e)[]).forEach((row) => {
        test(`${row}`, () => {
          expect([d[row].fuel, d[row].time]).toEqual(e[row]);
        });
      });
    });
  });
});
