import {
  deriveCurrencyStatus,
  worstCurrencyStatus,
  summaryWorstStatus,
  findCurrencyAttention,
  bucketCurrency,
  fromApiCrewCurrency,
  CURRENCY_WARN_DAYS,
  type CrewCurrencySummaryItem,
} from "../crew-currency";
import type { components } from "@/types/api";

// 기준일 고정 — 2026-06-23 자정
const TODAY = new Date("2026-06-23T00:00:00");

describe("deriveCurrencyStatus — 신호등 파생", () => {
  test("미충족이면 EXPIRED (currentUntil 무관)", () => {
    expect(
      deriveCurrencyStatus({ met: false, currentUntil: null }, TODAY),
    ).toBe("EXPIRED");
    expect(
      deriveCurrencyStatus({ met: false, currentUntil: "2026-12-31" }, TODAY),
    ).toBe("EXPIRED");
  });

  test("충족 + 만료 여유 충분하면 VALID", () => {
    // 기준일 +60일 → warnDays(15) 초과
    expect(
      deriveCurrencyStatus({ met: true, currentUntil: "2026-08-22" }, TODAY),
    ).toBe("VALID");
  });

  test("충족 + currentUntil 이 warnDays 이내면 WARNING", () => {
    // 기준일 +10일 (<=15)
    expect(
      deriveCurrencyStatus({ met: true, currentUntil: "2026-07-03" }, TODAY),
    ).toBe("WARNING");
    // 경계: 정확히 15일
    expect(
      deriveCurrencyStatus({ met: true, currentUntil: "2026-07-08" }, TODAY),
    ).toBe("WARNING");
    // 16일은 VALID
    expect(
      deriveCurrencyStatus({ met: true, currentUntil: "2026-07-09" }, TODAY),
    ).toBe("VALID");
  });

  test("충족이나 currentUntil 이 null 이면 VALID (임박 판정 불가)", () => {
    expect(
      deriveCurrencyStatus({ met: true, currentUntil: null }, TODAY),
    ).toBe("VALID");
  });

  test("warnDays 커스텀 적용", () => {
    expect(
      deriveCurrencyStatus(
        { met: true, currentUntil: "2026-07-09" },
        TODAY,
        30,
      ),
    ).toBe("WARNING");
  });
});

describe("worstCurrencyStatus — 최악 상태", () => {
  test("EXPIRED > WARNING > VALID 우선순위", () => {
    expect(worstCurrencyStatus(["VALID", "WARNING", "EXPIRED"])).toBe("EXPIRED");
    expect(worstCurrencyStatus(["VALID", "WARNING", "VALID"])).toBe("WARNING");
    expect(worstCurrencyStatus(["VALID", "VALID"])).toBe("VALID");
  });
});

describe("summaryWorstStatus — 요약 항목 대표 상태", () => {
  const base: CrewCurrencySummaryItem = {
    employeeNo: "P001",
    crewName: "홍길동",
    recentFlight: { met: true, currentUntil: "2026-08-30" },
    nightFlight: { met: true, currentUntil: "2026-09-13" },
    instrument: { met: true, currentUntil: "2026-09-20" },
  };

  test("모두 충족·여유면 VALID", () => {
    expect(summaryWorstStatus(base, TODAY)).toBe("VALID");
  });

  test("한 요건이라도 미충족이면 EXPIRED", () => {
    expect(
      summaryWorstStatus(
        { ...base, nightFlight: { met: false, currentUntil: null } },
        TODAY,
      ),
    ).toBe("EXPIRED");
  });

  test("미충족 없고 임박만 있으면 WARNING", () => {
    expect(
      summaryWorstStatus(
        { ...base, instrument: { met: true, currentUntil: "2026-06-30" } },
        TODAY,
      ),
    ).toBe("WARNING");
  });

  test("CURRENCY_WARN_DAYS 기본값 = 15", () => {
    expect(CURRENCY_WARN_DAYS).toBe(15);
  });
});

describe("findCurrencyAttention — 대시보드 주의 목록", () => {
  const mk = (
    employeeNo: string,
    crewName: string,
    over: Partial<CrewCurrencySummaryItem>,
  ): CrewCurrencySummaryItem => ({
    employeeNo,
    crewName,
    recentFlight: { met: true, currentUntil: "2026-12-31" },
    nightFlight: { met: true, currentUntil: "2026-12-31" },
    instrument: { met: true, currentUntil: "2026-12-31" },
    ...over,
  });

  test("빈 목록 → 빈 결과", () => {
    expect(findCurrencyAttention([], TODAY)).toEqual([]);
  });

  test("전원 충족·여유면 주의 없음", () => {
    const list = [mk("P001", "홍길동", {})];
    expect(findCurrencyAttention(list, TODAY)).toEqual([]);
  });

  test("미충족 요건은 EXPIRED·daysLeft null, 첫 깨진 요건 귀속", () => {
    const list = [
      mk("P002", "김야간", { nightFlight: { met: false, currentUntil: null } }),
    ];
    const out = findCurrencyAttention(list, TODAY);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      employeeNo: "P002",
      status: "EXPIRED",
      reason: "nightFlight",
      daysLeft: null,
    });
  });

  test("임박만 있으면 WARNING·가장 임박한 요건 귀속", () => {
    const list = [
      mk("P003", "이임박", {
        recentFlight: { met: true, currentUntil: "2026-07-05" }, // +12d
        instrument: { met: true, currentUntil: "2026-06-30" }, // +7d (더 임박)
      }),
    ];
    const out = findCurrencyAttention(list, TODAY);
    expect(out[0]).toMatchObject({
      status: "WARNING",
      reason: "instrument",
      daysLeft: 7,
    });
  });

  test("정렬: EXPIRED 먼저, 그 다음 daysLeft 오름차순", () => {
    const list = [
      mk("P004", "임박늦", { recentFlight: { met: true, currentUntil: "2026-07-07" } }), // WARN +14
      mk("P005", "만료자", { instrument: { met: false, currentUntil: null } }), // EXPIRED
      mk("P006", "임박빠", { nightFlight: { met: true, currentUntil: "2026-06-25" } }), // WARN +2
    ];
    const out = findCurrencyAttention(list, TODAY);
    expect(out.map((i) => i.employeeNo)).toEqual(["P005", "P006", "P004"]);
  });

  test("bucketCurrency — 만료/임박 집계", () => {
    const list = [
      mk("P004", "임박", { recentFlight: { met: true, currentUntil: "2026-07-07" } }),
      mk("P005", "만료", { instrument: { met: false, currentUntil: null } }),
    ];
    const out = findCurrencyAttention(list, TODAY);
    expect(bucketCurrency(out)).toEqual({ total: 2, expired: 1, warning: 1 });
  });
});

describe("fromApiCrewCurrency — BE 응답 → 표시 계약 매핑", () => {
  const api: components["schemas"]["CrewCurrencyResponse"] = {
    employeeNo: "EMP-001",
    crewName: "홍길동",
    asOfDate: "2026-07-06",
    overallCurrent: true,
    recentExperience: {
      windowDays: 90,
      requiredLandings: 3,
      actualLandings: 4,
      current: true,
      lastFlightDate: "2026-07-01",
    },
    nightExperience: {
      windowDays: 90,
      requiredLandings: 1,
      actualLandings: 0,
      current: false,
      lastFlightDate: "2026-03-01",
    },
    instrumentExperience: {
      windowMonths: 6,
      requiredHours: 6,
      actualHours: 6.5,
      requiredApproaches: 6,
      actualApproaches: 8,
      current: true,
    },
  };

  test("요건별 met(current)·카운트·lastDate 매핑", () => {
    const v = fromApiCrewCurrency(api);
    expect(v.employeeNo).toBe("EMP-001");
    expect(v.asOf).toBe("2026-07-06");
    expect(v.recentFlight).toMatchObject({
      met: true,
      required: 3,
      count: 4,
      lastDate: "2026-07-01",
    });
    expect(v.nightFlight).toMatchObject({ met: false, required: 1, count: 0 });
    expect(v.instrument).toMatchObject({
      met: true,
      requiredHours: 6,
      hours: 6.5,
      requiredApproaches: 6,
      approaches: 8,
    });
  });

  test("currentUntil 은 항상 null (BE 미제공) → 상태가 VALID/EXPIRED 로 degrade", () => {
    const v = fromApiCrewCurrency(api);
    expect(v.recentFlight.currentUntil).toBeNull();
    expect(v.nightFlight.currentUntil).toBeNull();
    expect(v.instrument.currentUntil).toBeNull();
    // 충족(current=true) → WARNING 아닌 VALID, 미충족 → EXPIRED
    expect(deriveCurrencyStatus(v.recentFlight, TODAY)).toBe("VALID");
    expect(deriveCurrencyStatus(v.nightFlight, TODAY)).toBe("EXPIRED");
  });

  test("instrument windowMonths → windowDays 근사(×30)", () => {
    expect(fromApiCrewCurrency(api).instrument.windowDays).toBe(180);
  });

  test("누락 필드는 안전 기본값(0/false/null)", () => {
    const v = fromApiCrewCurrency({});
    expect(v.employeeNo).toBe("");
    expect(v.recentFlight).toMatchObject({ met: false, required: 0, count: 0 });
    expect(deriveCurrencyStatus(v.recentFlight, TODAY)).toBe("EXPIRED");
  });
});
