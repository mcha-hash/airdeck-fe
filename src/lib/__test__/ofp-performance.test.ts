import {
  getPerf,
  getPerformance,
  cruiseTempC,
  OFP_AIRCRAFT_PERF,
  STD_LAPSE_RATE_C_PER_1000FT,
  DEFAULT_TAXI_FUEL_KG,
  type OfpAircraftPerf,
} from "../ofp-performance";

// ─────────────────────────────────────────────────────────────────────────────
// ※ 멀티레그 누적 연료/중량 계산(ofp-calc.ts)은 이미 ofp-calc.test.ts 가 커버한다.
//   본 파일은 ofp-performance.ts 가 실제로 노출하는 표면(상수·getPerf·cruiseTempC·
//   getPerformance)만 다룬다.
// ─────────────────────────────────────────────────────────────────────────────

describe("상수", () => {
  test("표준 기온감율은 1,000ft 당 2℃", () => {
    expect(STD_LAPSE_RATE_C_PER_1000FT).toBe(2);
  });

  test("기종 미등록 시 TAXI fuel fallback 은 45kg", () => {
    expect(DEFAULT_TAXI_FUEL_KG).toBe(45);
  });
});

describe("getPerf", () => {
  test("등록된 기종(AW139)은 성능 데이터를 반환한다", () => {
    expect(getPerf("AW139")).toBe(OFP_AIRCRAFT_PERF.AW139);
  });

  test("소문자로 조회해도 대소문자 무관하게 조회된다", () => {
    expect(getPerf("aw139")).toBe(OFP_AIRCRAFT_PERF.AW139);
  });

  test("미등록 기종은 undefined 를 반환한다 (0 등 임의값으로 대체하지 않음)", () => {
    expect(getPerf("B737")).toBeUndefined();
  });
});

describe("cruiseTempC (표준감율 -2℃/1000ft)", () => {
  test("지상 20℃, 3000ft → 14℃", () => {
    expect(cruiseTempC(20, 3000)).toBe(14);
  });

  test("고도 0ft → 지상온도와 동일", () => {
    expect(cruiseTempC(20, 0)).toBe(20);
  });

  test("1000ft 단위가 아닌 고도(4500ft)도 비례 계산된다", () => {
    // 25 - 2 * 4.5 = 16
    expect(cruiseTempC(25, 4500)).toBe(16);
  });

  test("지상온도가 낮고 고도가 높으면 순항온도는 음수가 될 수 있다", () => {
    // -10 - 2 * 10 = -30
    expect(cruiseTempC(-10, 10000)).toBe(-30);
  });
});

describe("getPerformance — 보정계수 없음 (현재 AW139 실데이터 상태)", () => {
  const perf = OFP_AIRCRAFT_PERF.AW139;

  test("opts 를 생략하면 기준 FF/TAS 를 그대로 반환한다", () => {
    expect(getPerformance(perf)).toEqual({ ffKgHr: 405.288, tasKt: 135 });
  });

  test("TOW/순항온도 opts 를 넣어도 보정계수가 없으면 기준값 그대로다 (시트 예시 재현)", () => {
    expect(getPerformance(perf, { towKg: 6000, cruiseTempC: 30 })).toEqual({
      ffKgHr: 405.288,
      tasKt: 135,
    });
  });
});

describe("getPerformance — 보정계수 있음 (기준점 refTowKg/refTempC 명시)", () => {
  const perf: OfpAircraftPerf = {
    baseFfKgHr: 400,
    baseTasKt: 130,
    taxiFuelKg: 45,
    fcr: 0.04,
    mzfwKg: 5000,
    mldwKg: 6000,
    ffPerKg: 0.01,
    ffPerDegC: 0.5,
    tasPerDegC: -0.2,
    refTowKg: 5000,
    refTempC: 15,
  };

  test("기준점 대비 TOW·온도 편차만큼 선형 보정된다", () => {
    // dTow = 5500-5000 = 500, dTemp = 20-15 = 5
    // ffKgHr = 400 + 0.01*500 + 0.5*5 = 407.5
    // tasKt  = 130 + (-0.2)*5 = 129
    const result = getPerformance(perf, { towKg: 5500, cruiseTempC: 20 });
    expect(result.ffKgHr).toBeCloseTo(407.5, 6);
    expect(result.tasKt).toBeCloseTo(129, 6);
  });

  test("opts 가 기준점과 동일하면 편차 0 → 기준값 그대로", () => {
    const result = getPerformance(perf, { towKg: 5000, cruiseTempC: 15 });
    expect(result).toEqual({ ffKgHr: 400, tasKt: 130 });
  });

  test("기준점보다 가벼운 TOW/낮은 온도는 음의 방향으로 보정된다", () => {
    // dTow = 4500-5000 = -500, dTemp = 10-15 = -5
    // ffKgHr = 400 + 0.01*(-500) + 0.5*(-5) = 400 - 5 - 2.5 = 392.5
    // tasKt  = 130 + (-0.2)*(-5) = 131
    const result = getPerformance(perf, { towKg: 4500, cruiseTempC: 10 });
    expect(result.ffKgHr).toBeCloseTo(392.5, 6);
    expect(result.tasKt).toBeCloseTo(131, 6);
  });
});

describe("getPerformance — 의심 동작: refTowKg/refTempC 미지정 시 보정계수가 무력화된다", () => {
  // ※ 소스 주석(ofp-performance.ts:31)은 "실측 (TOW, 순항온도) → (FF, TAS) 관계가
  //   확보되면 아래 계수만 채우면 변동 반영됨"이라 서술하지만, 실제로는 perf.refTowKg /
  //   perf.refTempC 를 함께 채우지 않으면 dTow·dTemp 가 항상 0 이 되어 계수가 있어도
  //   아무 효과가 없다. (refTow := perf.refTowKg ?? opts.towKg 로 폴백되어
  //   dTow = (opts.towKg ?? refTow) - refTow 가 opts.towKg 값에 관계없이 0으로 상쇄됨)
  const perfWithoutRef: OfpAircraftPerf = {
    baseFfKgHr: 400,
    baseTasKt: 130,
    taxiFuelKg: 45,
    fcr: 0.04,
    mzfwKg: 5000,
    mldwKg: 6000,
    ffPerKg: 0.01,
    ffPerDegC: 0.5,
    tasPerDegC: -0.2,
    // refTowKg / refTempC 미지정
  };

  test("계수를 채워도 refTowKg 가 없으면 TOW/온도 편차가 결과에 반영되지 않는다", () => {
    const result = getPerformance(perfWithoutRef, {
      towKg: 5500,
      cruiseTempC: 20,
    });
    expect(result).toEqual({ ffKgHr: 400, tasKt: 130 });
  });

  test("서로 다른 TOW 를 넣어도 refTowKg 없이는 결과가 동일하다 (보정 미적용 재확인)", () => {
    const r1 = getPerformance(perfWithoutRef, { towKg: 4000, cruiseTempC: 5 });
    const r2 = getPerformance(perfWithoutRef, { towKg: 8000, cruiseTempC: 40 });
    expect(r1).toEqual(r2);
  });
});
