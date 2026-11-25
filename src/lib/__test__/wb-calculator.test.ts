import {
  calculateWb,
  isSummer,
  kgToLb,
  KG_PER_LB,
  PAX_KG_SUMMER,
  PAX_KG_WINTER,
  COCKPIT_DEFAULT_COUNT,
  COCKPIT_DEFAULT_KG_PER_PERSON,
} from "../wb-calculator";
import type { AircraftVariant } from "../wb-aircraft-data";

// 테스트용 기준 기체 (HL9609 11석 값 사용)
const TEST_VARIANT: AircraftVariant = {
  id: "HL9609-11",
  regMark: "HL9609",
  variantLabel: { key: "lib.wb-aircraft-data.variantLabel" },
  seats: { fwd: 4, mid: 3, aft: 4 },
  basicEmptyWeightKg: 4659,
  basicEmptyArmIn: 210.5,
  stations: {
    cockpit: 188.5,
    paxFwd: 134.5,
    paxMid: 188.5,
    paxAft: 220.5,
    baggage: 283.5,
    fuel: 245.0,
  },
  maxGrossWeightKg: 6400,
  maxBaggageKg: 200,
  cgLimitForwardIn: 205.0,
  cgLimitAftIn: 225.0,
};

// ─────────────────────────────────────────────────────────────────────────────
// 유틸 함수 테스트
// ─────────────────────────────────────────────────────────────────────────────

describe("kgToLb", () => {
  test("1 kg = 2.20462 lb (근사)", () => {
    expect(kgToLb(1)).toBeCloseTo(1 / KG_PER_LB, 3);
  });
});

describe("isSummer", () => {
  test("6월 → Summer", () => expect(isSummer("2026-06-15")).toBe(true));
  test("10월 → Summer", () => expect(isSummer("2026-10-31")).toBe(true));
  test("11월 → Winter", () => expect(isSummer("2026-11-01")).toBe(false));
  test("4월 → Winter", () => expect(isSummer("2026-04-30")).toBe(false));
  test("5월 → Summer", () => expect(isSummer("2026-05-01")).toBe(true));
});

// ─────────────────────────────────────────────────────────────────────────────
// 케이스 1: Summer 비행 + 0 PAX + 0 baggage + 0 fuel
//   → ZFW = SOW, TOW = ZFW
// ─────────────────────────────────────────────────────────────────────────────
describe("케이스 1: Summer 비행, 0 PAX / 0 baggage / 0 fuel", () => {
  const result = calculateWb(TEST_VARIANT, {
    paxFwd: 0,
    paxMid: 0,
    paxAft: 0,
    baggageKg: 0,
    fuelKg: 0,
    flightDate: "2026-06-15",
  });

  test("isSummer = true", () => {
    expect(result.isSummer).toBe(true);
  });

  test("ZFW = SOW (PAX 없음)", () => {
    const sowKg =
      TEST_VARIANT.basicEmptyWeightKg +
      COCKPIT_DEFAULT_COUNT * COCKPIT_DEFAULT_KG_PER_PERSON;
    expect(result.zeroFuelWeightKg).toBeCloseTo(sowKg, 2);
  });

  test("TOW = ZFW (연료 없음)", () => {
    expect(result.takeoffWeightKg).toBeCloseTo(result.zeroFuelWeightKg, 2);
  });

  test("기본 rows 길이 = 10", () => {
    expect(result.rows).toHaveLength(10);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 케이스 2: Winter 비행 + 풀 로딩 (11 PAX) — PAX 77 kg/인 검증
// ─────────────────────────────────────────────────────────────────────────────
describe("케이스 2: Winter 비행, 최대 PAX (4+3+4=11)", () => {
  const result = calculateWb(TEST_VARIANT, {
    paxFwd: 4,
    paxMid: 3,
    paxAft: 4,
    baggageKg: 0,
    fuelKg: 0,
    flightDate: "2026-12-20",
  });

  test("isSummer = false (12월)", () => {
    expect(result.isSummer).toBe(false);
  });

  test("PAX kg/인 = 77 (Winter)", () => {
    expect(result.paxKgPerPerson).toBe(PAX_KG_WINTER);
  });

  test("PAX FWD 무게 = 4 × 77 = 308 kg", () => {
    const paxFwdRow = result.rows.find((r) => r.key === "paxFwd");
    expect(paxFwdRow?.weightKg).toBeCloseTo(4 * PAX_KG_WINTER, 2);
  });

  test("PAX MID 무게 = 3 × 77 = 231 kg", () => {
    const paxMidRow = result.rows.find((r) => r.key === "paxMid");
    expect(paxMidRow?.weightKg).toBeCloseTo(3 * PAX_KG_WINTER, 2);
  });

  test("PAX AFT 무게 = 4 × 77 = 308 kg", () => {
    const paxAftRow = result.rows.find((r) => r.key === "paxAft");
    expect(paxAftRow?.weightKg).toBeCloseTo(4 * PAX_KG_WINTER, 2);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 케이스 3: baggage 200 kg + fuel 800 kg + 11 PAX → withinLimits 검증
//   Summer 기준 총 중량: BEW(4659) + Cockpit(164) + PAX(11×75=825) + Bag(200) + Fuel(800)
//   = 4659 + 164 + 825 + 200 + 800 = 6648 kg > maxGross(6400) → withinLimits = false
// ─────────────────────────────────────────────────────────────────────────────
describe("케이스 3: 풀 로딩 — baggage 200 + fuel 800 + 11 PAX (Summer)", () => {
  const result = calculateWb(TEST_VARIANT, {
    paxFwd: 4,
    paxMid: 3,
    paxAft: 4,
    baggageKg: 200,
    fuelKg: 800,
    flightDate: "2026-07-01",
  });

  test("TOW 계산값 정확성", () => {
    const expectedTow =
      TEST_VARIANT.basicEmptyWeightKg +
      COCKPIT_DEFAULT_COUNT * COCKPIT_DEFAULT_KG_PER_PERSON +
      11 * PAX_KG_SUMMER +
      200 +
      800;
    expect(result.takeoffWeightKg).toBeCloseTo(expectedTow, 2);
  });

  test("baggage 200 kg → exceedances.baggage = false (한계치 정확히 허용)", () => {
    expect(result.exceedances.baggage).toBe(false);
  });

  test("TOW > maxGross → exceedances.maxGrossWeight = true", () => {
    // 4659+164+825+200+800 = 6648 > 6400
    expect(result.exceedances.maxGrossWeight).toBe(true);
  });

  test("withinLimits = false (초과 중량)", () => {
    expect(result.withinLimits).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 케이스 4: baggage 250 kg → exceedances.baggage = true
// ─────────────────────────────────────────────────────────────────────────────
describe("케이스 4: baggage 250 kg → exceedances.baggage = true", () => {
  const result = calculateWb(TEST_VARIANT, {
    paxFwd: 0,
    paxMid: 0,
    paxAft: 0,
    baggageKg: 250,
    fuelKg: 0,
    flightDate: "2026-06-01",
  });

  test("exceedances.baggage = true", () => {
    expect(result.exceedances.baggage).toBe(true);
  });

  test("withinLimits = false", () => {
    expect(result.withinLimits).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 케이스 5: CG 검증 — 알려진 입력으로 정확한 CG IN 계산
//   0 PAX, 0 baggage, 0 fuel (가장 단순한 케이스)
//   SOW = BEW + Cockpit
//   moment = BEW×arm(210.5) + Cockpit×arm(188.5)
//   CG = total_moment / total_weight (lb 기준)
// ─────────────────────────────────────────────────────────────────────────────
describe("케이스 5: CG 계산 검증 (0 PAX / 0 baggage / 0 fuel)", () => {
  const result = calculateWb(TEST_VARIANT, {
    paxFwd: 0,
    paxMid: 0,
    paxAft: 0,
    baggageKg: 0,
    fuelKg: 0,
    flightDate: "2026-08-01",
  });

  test("CG IN 계산이 예상 범위(205~225 IN) 안에 있음", () => {
    // BEW arm=210.5, Cockpit arm=188.5 → 무거운 BEW 쪽으로 쏠려 약 210 IN 부근
    expect(result.cgIn).toBeGreaterThan(200);
    expect(result.cgIn).toBeLessThan(220);
  });

  test("직접 계산과 일치", () => {
    const bewLb = kgToLb(TEST_VARIANT.basicEmptyWeightKg);
    const cockpitLb = kgToLb(
      COCKPIT_DEFAULT_COUNT * COCKPIT_DEFAULT_KG_PER_PERSON
    );
    const totalLb = bewLb + cockpitLb;
    const totalMoment =
      bewLb * TEST_VARIANT.basicEmptyArmIn +
      cockpitLb * TEST_VARIANT.stations.cockpit;
    const expectedCg = totalMoment / totalLb;
    expect(result.cgIn).toBeCloseTo(expectedCg, 2);
  });
});
