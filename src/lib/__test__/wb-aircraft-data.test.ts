import {
  AW139_VARIANTS,
  getVariant,
  getVariantByReg,
} from "../wb-aircraft-data";
import { kgToLb } from "../wb-calculator";

// ─────────────────────────────────────────────────────────────────────────────
// getVariant — 등록기호/id 없을 때 조용한 기본값(0) 반환 여부 검증 (안전 핵심)
// ─────────────────────────────────────────────────────────────────────────────

describe("getVariant", () => {
  test("존재하는 id 로 조회 시 정확한 variant 를 반환한다 (HL9609-11)", () => {
    const variant = getVariant("HL9609-11");
    expect(variant).toBeDefined();
    expect(variant?.regMark).toBe("HL9609");
    expect(variant?.basicEmptyWeightKg).toBe(4659);
    expect(variant?.maxGrossWeightKg).toBe(6400);
  });

  test("마스터에 없는 id 는 undefined 를 반환한다 (0·기본값 fallback 아님)", () => {
    const variant = getVariant("UNKNOWN-ID");
    expect(variant).toBeUndefined();
  });

  test("빈 문자열 id 는 undefined 를 반환한다", () => {
    expect(getVariant("")).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// getVariantByReg — 등록기호가 마스터에 없을 때 무엇을 반환하는지 (안전 핵심)
// ─────────────────────────────────────────────────────────────────────────────

describe("getVariantByReg", () => {
  test("마스터에 있는 등록기호는 매칭되는 variant 배열을 반환한다", () => {
    const result = getVariantByReg("HL9609");
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("HL9609-11");
  });

  test.each(["HL9609", "HL9610", "HL9487", "HL9698"])(
    "%s 는 현재 정확히 1개 variant 와 매칭된다 (7석 variant 미도입 상태)",
    (regMark) => {
      expect(getVariantByReg(regMark)).toHaveLength(1);
    },
  );

  test("마스터에 없는 등록기호는 빈 배열을 반환한다 (undefined·기본 variant 아님)", () => {
    const result = getVariantByReg("HL0000");
    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });

  test("소문자로 조회하면 매칭되지 않는다 (대소문자 정확 일치)", () => {
    expect(getVariantByReg("hl9609")).toEqual([]);
  });

  test("빈 문자열로 조회하면 빈 배열을 반환한다", () => {
    expect(getVariantByReg("")).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AW139_VARIANTS 데이터 무결성 — 기준값이 안전 크리티컬(W&B 계산 입력)이므로
// 실수로 잘못 수정되면 즉시 실패해야 한다.
// ─────────────────────────────────────────────────────────────────────────────

describe("AW139_VARIANTS 데이터 무결성", () => {
  test("id 는 모두 고유하다", () => {
    const ids = AW139_VARIANTS.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("regMark 는 현재 모두 고유하다 (7석 variant 미도입 상태)", () => {
    const regs = AW139_VARIANTS.map((v) => v.regMark);
    expect(new Set(regs).size).toBe(regs.length);
  });

  test("7석 variant 는 존재하지 않는다 (BEW 미측정으로 코드에서 제외됨)", () => {
    const sevenSeaters = AW139_VARIANTS.filter(
      (v) => v.seats.fwd + v.seats.mid + v.seats.aft === 7,
    );
    expect(sevenSeaters).toHaveLength(0);
  });

  test.each(AW139_VARIANTS.map((v) => [v.id, v] as const))(
    "%s: 좌석 수 합계가 variantLabel 인원수와 일치한다",
    (_id, variant) => {
      const seatTotal = variant.seats.fwd + variant.seats.mid + variant.seats.aft;
      const labelCount = Number(variant.variantLabel.en.match(/^(\d+)/)?.[1]);
      expect(seatTotal).toBe(labelCount);
    },
  );

  test.each(AW139_VARIANTS.map((v) => [v.id, v] as const))(
    "%s: maxGrossWeightKg 은 basicEmptyWeightKg 보다 크다 (유상하중 존재)",
    (_id, variant) => {
      expect(variant.maxGrossWeightKg).toBeGreaterThan(
        variant.basicEmptyWeightKg,
      );
    },
  );

  test.each(AW139_VARIANTS.map((v) => [v.id, v] as const))(
    "%s: cgLimitForwardIn 은 cgLimitAftIn 보다 작다",
    (_id, variant) => {
      expect(variant.cgLimitForwardIn).toBeLessThan(variant.cgLimitAftIn);
    },
  );

  test.each(AW139_VARIANTS.map((v) => [v.id, v] as const))(
    "%s: cgEnvelope 이 있으면 폴리곤 정점이 3개 이상이다",
    (_id, variant) => {
      if (variant.cgEnvelope) {
        expect(variant.cgEnvelope.length).toBeGreaterThanOrEqual(3);
      }
    },
  );

  test.each(AW139_VARIANTS.map((v) => [v.id, v] as const))(
    "%s: cgEnvelope 최대 weightLb 는 maxGrossWeightKg(kg→lb 환산)와 근사 일치한다",
    (_id, variant) => {
      if (!variant.cgEnvelope) return;
      const maxEnvelopeLb = Math.max(
        ...variant.cgEnvelope.map((p) => p.weightLb),
      );
      const expectedLb = kgToLb(variant.maxGrossWeightKg);
      // envelope 은 placeholder 로 소폭 반올림 여유(수 lb)가 있음 — 5lb 이내 근사만 검증
      expect(Math.abs(maxEnvelopeLb - expectedLb)).toBeLessThan(5);
    },
  );

  // ─── PAX FWD 좌석 없는 6석 VIP variant (HL9487 / HL9698) ──────────────────
  describe("6석 VIP variant (PAX FWD 좌석 없음)", () => {
    test.each(["HL9487-6", "HL9698-6"])(
      "%s: seats.fwd = 0 이고 stations.paxFwd = 0 이다",
      (id) => {
        const variant = getVariant(id);
        expect(variant?.seats.fwd).toBe(0);
        expect(variant?.stations.paxFwd).toBe(0);
      },
    );
  });

  // ─── 기준값 회귀 방지 — Excel 원본(주석에 기재된 실측값)과 정확히 일치해야 한다 ──
  describe("기준값 회귀 방지 (Excel 원본 실측값과 일치)", () => {
    test("HL9609-11: BEW 4659kg / arm 209.03 IN (원본 209.0295276 반올림)", () => {
      const v = getVariant("HL9609-11");
      expect(v?.basicEmptyWeightKg).toBe(4659);
      expect(v?.basicEmptyArmIn).toBeCloseTo(209.03, 2);
    });

    test("HL9610-11: BEW 4657kg / arm 208.48 IN (원본 208.482283 반올림)", () => {
      const v = getVariant("HL9610-11");
      expect(v?.basicEmptyWeightKg).toBe(4657);
      expect(v?.basicEmptyArmIn).toBeCloseTo(208.48, 2);
    });

    test("HL9487-6: BEW 4726kg / arm 208.51 IN (원본 208.5082689 반올림)", () => {
      const v = getVariant("HL9487-6");
      expect(v?.basicEmptyWeightKg).toBe(4726);
      expect(v?.basicEmptyArmIn).toBeCloseTo(208.51, 2);
    });

    test("HL9698-6: BEW 4883.5kg / arm 208.88 IN (원본 208.878346 반올림), MTOW 7000kg", () => {
      const v = getVariant("HL9698-6");
      expect(v?.basicEmptyWeightKg).toBe(4883.5);
      expect(v?.basicEmptyArmIn).toBeCloseTo(208.88, 2);
      expect(v?.maxGrossWeightKg).toBe(7000);
    });

    test("HL9698-6: MID/AFT station arm 이 mm→IN 환산값(÷25.4)과 일치한다", () => {
      const v = getVariant("HL9698-6");
      // 원본: MID=4679/25.4, AFT=5566/25.4 (주석 명시)
      expect(v?.stations.paxMid).toBeCloseTo(4679 / 25.4, 2);
      expect(v?.stations.paxAft).toBeCloseTo(5566 / 25.4, 2);
    });
  });
});
