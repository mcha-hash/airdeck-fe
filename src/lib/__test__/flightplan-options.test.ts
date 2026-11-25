import { FLIGHT_RULES_OPTIONS, FLIGHT_TYPE_OPTIONS } from "../flightplan-options";
import { translate } from "@/lib/i18n";

// 기대값 근거: docs/12-fpl-icao-doc4444.md §3.1 "Item 8 — 비행 규칙/유형" 표
// flightRules(Item 8a): I/V/Y/Z, flightType(Item 8b): S/N/G/M/X
describe("FLIGHT_RULES_OPTIONS — ICAO Item 8a (docs/12 §3.1 근거)", () => {
  test("정확히 I/V/Y/Z 4종만 존재한다", () => {
    const values = FLIGHT_RULES_OPTIONS.map((o) => o.value).sort();
    expect(values).toEqual(["I", "V", "Y", "Z"]);
  });

  test("코드값은 중복 없이 고유하다", () => {
    const values = FLIGHT_RULES_OPTIONS.map((o) => o.value);
    expect(new Set(values).size).toBe(values.length);
  });

  test("모든 옵션은 ko/en 라벨을 빈 문자열 없이 보유한다", () => {
    for (const opt of FLIGHT_RULES_OPTIONS) {
      expect(translate("ko", opt.label).length).toBeGreaterThan(0);
      expect(translate("en", opt.label).length).toBeGreaterThan(0);
    }
  });

  test("V(VFR) 는 헬기 일반 운항 기본값 — FLIGHTPLAN_DEFAULTS.flightRules 와 동일 코드가 존재", () => {
    const v = FLIGHT_RULES_OPTIONS.find((o) => o.value === "V");
    expect(v && translate("en", v.label)).toMatch(/VFR/);
  });
});

describe("FLIGHT_TYPE_OPTIONS — ICAO Item 8b (docs/12 §3.1 근거)", () => {
  test("정확히 S/N/G/M/X 5종만 존재한다", () => {
    const values = FLIGHT_TYPE_OPTIONS.map((o) => o.value).sort();
    expect(values).toEqual(["G", "M", "N", "S", "X"]);
  });

  test("코드값은 중복 없이 고유하다", () => {
    const values = FLIGHT_TYPE_OPTIONS.map((o) => o.value);
    expect(new Set(values).size).toBe(values.length);
  });

  test("모든 옵션은 ko/en 라벨을 빈 문자열 없이 보유한다", () => {
    for (const opt of FLIGHT_TYPE_OPTIONS) {
      expect(translate("ko", opt.label).length).toBeGreaterThan(0);
      expect(translate("en", opt.label).length).toBeGreaterThan(0);
    }
  });

  test("G(General aviation) 는 헬기 운항 기본값 — 라벨이 일반항공을 가리킨다", () => {
    const g = FLIGHT_TYPE_OPTIONS.find((o) => o.value === "G");
    expect(g && translate("en", g.label)).toMatch(/General aviation/i);
  });
});
