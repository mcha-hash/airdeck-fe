import { buildOfpPdfRequest } from "../ofp-pdf-request";
import type { OfpDraft, OfpLegDraft } from "../ofp-draft";
import type { OfpCalcResult, OfpLegResult, FuelTime } from "../ofp-calc";

const ft = (fuel: number, time: number): FuelTime => ({ fuel, time });

function leg(overrides: Partial<OfpLegDraft> = {}): OfpLegDraft {
  return {
    label: "OC - 수원",
    distanceNm: 30,
    cruiseAltitudeFt: 3000,
    groundTempC: 15,
    groundSpeedKt: 130,
    pax: 4,
    cargoKg: 0,
    refuelKg: 200,
    flightRule: "V",
    taxiFuelKg: 45,
    ...overrides,
  };
}

function legResult(overrides: Partial<OfpLegResult> = {}): OfpLegResult {
  return {
    summary: {
      label: "OC - 수원",
      refuelKg: 200,
      cruiseAltitudeFt: 3000,
      groundTempC: 15,
      cruiseTempC: 9,
      pax: 4,
      cargoKg: 0,
      pld: 300,
      zfw: 5000,
      tof: 500,
      tow: 5500,
      tripKg: 150,
      ldw: 5350,
      distanceNm: 30,
      ffKgHr: 400,
      tasKt: 135,
      exceedances: { mtow: false, mzfw: false, mldw: false },
    },
    detail: {
      trip: ft(150, 20),
      cont: ft(15, 2),
      vfr: ft(30, 4),
      alternate: ft(0, 0),
      finalRes: ft(0, 0),
      reserve: ft(45, 6),
      reqd: ft(195, 26),
      disc: ft(5, 1),
      plnTakeoff: ft(200, 27),
      taxi: ft(45, 6),
      rampOut: ft(245, 33),
      fod: ft(95, 13),
    },
    ...overrides,
  };
}

function draft(overrides: Partial<OfpDraft> = {}): OfpDraft {
  return {
    aircraftType: "AW139",
    regMark: "HL9610",
    dewKg: 3500,
    sowKg: 3700,
    mtowKg: 6400,
    paxWeightKg: 75,
    legs: [leg()],
    ...overrides,
  };
}

function calc(overrides: Partial<OfpCalcResult> = {}): OfpCalcResult {
  return {
    perf: {
      baseFfKgHr: 405.288,
      baseTasKt: 135,
      taxiFuelKg: 45,
      fcr: 0.04,
      mzfwKg: 5400,
      mldwKg: 6400,
    },
    legs: [legResult()],
    ...overrides,
  };
}

describe("buildOfpPdfRequest — draft+calc → OfpPdfRequest 매핑", () => {
  test("header 는 draft 제원 + calc.perf 파생값(mzfw/mldw/fcr) 을 조합한다", () => {
    const req = buildOfpPdfRequest(draft(), calc());
    expect(req.header).toEqual({
      reg: "HL9610",
      type: "AW139",
      dew: 3500,
      sow: 3700,
      mtow: 6400,
      mzfw: 5400,
      mldw: 6400,
      fcr: 0.04,
      units: "Kg, NM, MIN, ft",
    });
  });

  test("aircraftRegNo 는 regMark 를 그대로 echo", () => {
    const req = buildOfpPdfRequest(draft({ regMark: "HL1234" }), calc());
    expect(req.aircraftRegNo).toBe("HL1234");
  });

  test("meta 미제공 시 ofpNo/revision/mel/remarks 는 모두 undefined", () => {
    const req = buildOfpPdfRequest(draft(), calc());
    expect(req.ofpNo).toBeUndefined();
    expect(req.revision).toBeUndefined();
    expect(req.mel).toBeUndefined();
    expect(req.remarks).toBeUndefined();
  });

  test("meta 제공 시 그대로 전달된다", () => {
    const req = buildOfpPdfRequest(draft(), calc(), {
      ofpNo: "OFP-20260805-001",
      revision: "1",
      mel: "M-01",
      remarks: "비고",
    });
    expect(req.ofpNo).toBe("OFP-20260805-001");
    expect(req.revision).toBe("1");
    expect(req.mel).toBe("M-01");
    expect(req.remarks).toBe("비고");
  });

  test("legs 는 INPUT 필드를 BE 스키마 키로 리네이밍한다 (sector←label, rule←flightRule, altitudeFt←cruiseAltitudeFt 등)", () => {
    const req = buildOfpPdfRequest(
      draft({ legs: [leg({ scheduleId: "sch-1", label: "OC - 김포", flightRule: "I" })] }),
      calc(),
    );
    expect(req.legs?.[0]).toEqual({
      scheduleId: "sch-1",
      sector: "OC - 김포",
      rule: "I",
      refuelKg: 200,
      altitudeFt: 3000,
      groundTempC: 15,
      groundSpeedKt: 130,
      distanceNm: 30,
      pax: 4,
      cargoKg: 0,
      taxiFuelKg: 45,
    });
  });

  test("results.detail.taxi 는 FuelMin 객체가 아니라 fuel 값만 보낸다 (시간은 서버가 FF 로 파생)", () => {
    const req = buildOfpPdfRequest(
      draft(),
      calc({ legs: [legResult({ detail: { ...legResult().detail, taxi: ft(45, 6) } })] }),
    );
    expect(req.results?.[0].detail?.taxi).toBe(45);
  });

  test("results.detail 의 나머지 필드는 {fuel, min} 쌍으로 매핑된다", () => {
    const req = buildOfpPdfRequest(draft(), calc());
    expect(req.results?.[0].detail?.trip).toEqual({ fuel: 150, min: 20 });
    expect(req.results?.[0].detail?.rampOut).toEqual({ fuel: 245, min: 33 });
    expect(req.results?.[0].detail?.fod).toEqual({ fuel: 95, min: 13 });
  });

  test("results.summary 는 계산 결과 요약을 BE 키(pld/zfw/tof/tow/trip/ldw/ff/tas)로 리네이밍한다", () => {
    const req = buildOfpPdfRequest(draft(), calc());
    expect(req.results?.[0].summary).toEqual({
      pld: 300,
      zfw: 5000,
      tof: 500,
      tow: 5500,
      trip: 150,
      ldw: 5350,
      ff: 400,
      tas: 135,
    });
  });

  describe("skds — leg 별 SKD 표기", () => {
    test("첫 leg(index 0)는 날짜 접두 + ETD-ETA 조립", () => {
      const req = buildOfpPdfRequest(
        draft({
          legs: [
            leg({ flightDate: "2026-06-16", etd: "08:00", eta: "08:30" }),
          ],
        }),
        calc(),
      );
      // YYYY-MM-DD → YYMMDD 변환 규칙 (ofp-pdf-document 와 동일)
      expect(req.skds?.[0]).toBe("260616 / 08:00 - 08:30");
    });

    test("두 번째 이후 leg 는 날짜 없이 시간만 표기", () => {
      const req = buildOfpPdfRequest(
        draft({
          legs: [
            leg({ flightDate: "2026-06-16", etd: "08:00", eta: "08:30" }),
            leg({ etd: "09:00", eta: "09:20" }),
          ],
        }),
        calc({ legs: [legResult(), legResult()] }),
      );
      expect(req.skds?.[1]).toBe("09:00 - 09:20");
    });

    test("etd/eta/flightDate 모두 없으면 첫 leg 도 '-' 로 표기", () => {
      const req = buildOfpPdfRequest(draft({ legs: [leg()] }), calc());
      expect(req.skds?.[0]).toBe("-");
    });

    test("etd/eta 없이 flightDate 만 있으면 날짜만 표기 (구분자 없음)", () => {
      const req = buildOfpPdfRequest(
        draft({ legs: [leg({ flightDate: "2026-06-16" })] }),
        calc(),
      );
      expect(req.skds?.[0]).toBe("260616");
    });

    test("두 번째 leg 에 etd/eta 가 모두 없으면 '-' 로 표기", () => {
      const req = buildOfpPdfRequest(
        draft({ legs: [leg({ flightDate: "2026-06-16", etd: "08:00" }), leg()] }),
        calc({ legs: [legResult(), legResult()] }),
      );
      expect(req.skds?.[1]).toBe("-");
    });

    test("ETD 만 있고 ETA 가 없으면 ETD 만 단독 표기(구간 구분자 없음)", () => {
      const req = buildOfpPdfRequest(
        draft({ legs: [leg({ flightDate: "2026-06-16", etd: "08:00" })] }),
        calc(),
      );
      expect(req.skds?.[0]).toBe("260616 / 08:00");
    });
  });
});
