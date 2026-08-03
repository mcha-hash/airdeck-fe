import {
  resolveClearanceAlertDays,
  findExpiringClearance,
  findExpiringOpsClearance,
  findExpiringMilitaryPermit,
  bucketize,
  EXPIRY_WARN_DAYS,
  EXPIRY_CRITICAL_DAYS,
} from "../expiry-helpers";
import type { Clearance } from "@/services/heliport";
import type { OpsClearance } from "@/services/ops-clearance";
import type { MilitaryPermit } from "@/services/military-permit";

// 기준일 고정 — 2026-01-01 자정(로컬)
const TODAY = new Date("2026-01-01T00:00:00");

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(TODAY);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("resolveClearanceAlertDays", () => {
  test("설정 없음 → 기존 30/7 로 폴백", () => {
    expect(resolveClearanceAlertDays(undefined)).toEqual({
      warnDays: EXPIRY_WARN_DAYS,
      criticalDays: EXPIRY_CRITICAL_DAYS,
    });
    expect(resolveClearanceAlertDays("")).toEqual({
      warnDays: EXPIRY_WARN_DAYS,
      criticalDays: EXPIRY_CRITICAL_DAYS,
    });
  });

  test("파싱 불가·0 이하 값 → 폴백", () => {
    expect(resolveClearanceAlertDays("abc")).toEqual({
      warnDays: EXPIRY_WARN_DAYS,
      criticalDays: EXPIRY_CRITICAL_DAYS,
    });
    expect(resolveClearanceAlertDays("0")).toEqual({
      warnDays: EXPIRY_WARN_DAYS,
      criticalDays: EXPIRY_CRITICAL_DAYS,
    });
    expect(resolveClearanceAlertDays("-5")).toEqual({
      warnDays: EXPIRY_WARN_DAYS,
      criticalDays: EXPIRY_CRITICAL_DAYS,
    });
  });

  test("유효한 값 → 경고=설정값, 심각=설정값÷4 반올림", () => {
    expect(resolveClearanceAlertDays("60")).toEqual({
      warnDays: 60,
      criticalDays: 15,
    });
    expect(resolveClearanceAlertDays("45")).toEqual({
      warnDays: 45,
      criticalDays: 11, // round(11.25)
    });
    expect(resolveClearanceAlertDays("10")).toEqual({
      warnDays: 10,
      criticalDays: 3, // round(2.5)
    });
  });
});

describe("findExpiringClearance", () => {
  function makeClearance(overrides: Partial<Clearance>): Clearance {
    return {
      id: "cl-1",
      heliportId: "RKSS",
      clearanceType: "LANDING",
      validTo: "2026-01-15",
      ...overrides,
    };
  }

  test("기본 warnDays(30일) 이내만 포함, 만료된 건 제외", () => {
    const list = [
      makeClearance({ id: "a", validTo: "2026-01-10" }), // D-9
      makeClearance({ id: "b", validTo: "2026-03-01" }), // 범위 밖
      makeClearance({ id: "c", validTo: "2025-12-31" }), // 이미 만료
    ];
    const result = findExpiringClearance(list);
    expect(result.map((r) => r.clearanceId)).toEqual(["a"]);
    expect(result[0].daysLeft).toBe(9);
  });

  test("커스텀 warnDays 적용", () => {
    const list = [makeClearance({ id: "a", validTo: "2026-02-01" })]; // D-31
    expect(findExpiringClearance(list, 30)).toHaveLength(0);
    expect(findExpiringClearance(list, 45)).toHaveLength(1);
  });

  test("heliportNameById 로 이름 조인, 매핑 없으면 undefined", () => {
    const list = [
      makeClearance({ id: "a", heliportId: "RKSS", validTo: "2026-01-10" }),
      makeClearance({ id: "b", heliportId: "RKPC", validTo: "2026-01-10" }),
    ];
    const result = findExpiringClearance(list, EXPIRY_WARN_DAYS, {
      RKSS: "김포공항",
    });
    expect(result.find((r) => r.clearanceId === "a")?.heliportName).toBe(
      "김포공항"
    );
    expect(
      result.find((r) => r.clearanceId === "b")?.heliportName
    ).toBeUndefined();
  });
});

describe("findExpiringOpsClearance", () => {
  function makeOps(overrides: Partial<OpsClearance>): OpsClearance {
    return {
      clearanceNo: "OPS-1",
      validTo: "2026-01-10",
      status: "ACTIVE",
      ...overrides,
    };
  }

  test("EXPIRED/SUSPENDED 는 제외", () => {
    const list = [
      makeOps({ clearanceNo: "a", status: "ACTIVE" }),
      makeOps({ clearanceNo: "b", status: "EXPIRED" }),
      makeOps({ clearanceNo: "c", status: "SUSPENDED" }),
      makeOps({ clearanceNo: "d", status: "DRAFT" }),
    ];
    const result = findExpiringOpsClearance(list);
    expect(result.map((r) => r.clearanceNo).sort()).toEqual(["a", "d"]);
  });

  test("warnDays 범위 밖은 제외", () => {
    const list = [makeOps({ clearanceNo: "a", validTo: "2026-03-01" })];
    expect(findExpiringOpsClearance(list)).toHaveLength(0);
  });
});

describe("findExpiringMilitaryPermit", () => {
  function makePermit(overrides: Partial<MilitaryPermit>): MilitaryPermit {
    return {
      permitNo: "MIL-1",
      validTo: "2026-01-10",
      status: "ACTIVE",
      ...overrides,
    };
  }

  test("EXPIRED/SUSPENDED 는 제외", () => {
    const list = [
      makePermit({ permitNo: "a", status: "ACTIVE" }),
      makePermit({ permitNo: "b", status: "EXPIRED" }),
      makePermit({ permitNo: "c", status: "SUSPENDED" }),
    ];
    const result = findExpiringMilitaryPermit(list);
    expect(result.map((r) => r.permitNo)).toEqual(["a"]);
  });
});

describe("bucketize", () => {
  test("기본 criticalDays(7일) 적용", () => {
    expect(bucketize([1, 7, 8, 30])).toEqual({
      total: 4,
      critical: 2,
      warn: 2,
    });
  });

  test("커스텀 criticalDays 적용", () => {
    expect(bucketize([1, 7, 8, 30], 15)).toEqual({
      total: 4,
      critical: 3,
      warn: 1,
    });
  });
});
