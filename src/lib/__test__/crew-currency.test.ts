import {
  deriveCurrencyStatus,
  worstCurrencyStatus,
  summaryWorstStatus,
  findCurrencyAttention,
  bucketCurrency,
  fromApiCrewCurrency,
  buildRecencyEvents,
  buildInstrumentEvents,
  buildNightCandidates,
  isNightTime,
  nightContribution,
  performedCount,
  CURRENCY_WARN_DAYS,
  type CrewCurrencySummaryItem,
} from "../crew-currency";
import type { components } from "@/types/api";
import type { Schedule } from "@/services/schedule";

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
      actualTakeoffs: 5,
      actualLandings: 4,
      current: true,
      lastFlightDate: "2026-07-01",
      currentUntil: "2026-09-29",
    },
    nightExperience: {
      windowDays: 90,
      requiredLandings: 1,
      actualTakeoffs: 0,
      actualLandings: 0,
      current: false,
      lastFlightDate: "2026-03-01",
      currentUntil: null,
    },
    instrumentExperience: {
      windowMonths: 6,
      requiredHours: 6,
      actualHours: 6.5,
      requiredApproaches: 6,
      actualApproaches: 8,
      current: true,
      currentUntil: "2026-11-15",
    },
  };

  test("요건별 met(current)·카운트·lastDate 매핑", () => {
    const v = fromApiCrewCurrency(api);
    expect(v.employeeNo).toBe("EMP-001");
    expect(v.asOf).toBe("2026-07-06");
    expect(v.recentFlight).toMatchObject({
      met: true,
      required: 3,
      takeoffs: 5,
      landings: 4,
      lastDate: "2026-07-01",
    });
    expect(v.nightFlight).toMatchObject({
      met: false,
      required: 1,
      takeoffs: 0,
      landings: 0,
    });
    expect(v.instrument).toMatchObject({
      met: true,
      requiredHours: 6,
      hours: 6.5,
      requiredApproaches: 6,
      approaches: 8,
    });
  });

  test("카운트는 이륙·착륙 중 작은 값 — met 판정(둘 다 required 이상)과 같은 기준", () => {
    const v = fromApiCrewCurrency(api);
    expect(v.recentFlight.count).toBe(4); // min(이륙 5, 착륙 4)

    // 착륙만 충족하고 이륙이 모자라면 BE 는 met=false — 표시 카운트도 따라 내려가야 한다
    const takeoffShort = fromApiCrewCurrency({
      ...api,
      recentExperience: {
        ...api.recentExperience,
        actualTakeoffs: 2,
        actualLandings: 9,
        current: false,
      },
    });
    expect(takeoffShort.recentFlight.count).toBe(2);
    expect(deriveCurrencyStatus(takeoffShort.recentFlight, TODAY)).toBe("EXPIRED");
  });

  test("currentUntil 은 BE 값 그대로 → WARNING/D-N 활성", () => {
    const v = fromApiCrewCurrency(api);
    expect(v.recentFlight.currentUntil).toBe("2026-09-29");
    expect(v.nightFlight.currentUntil).toBeNull();
    expect(v.instrument.currentUntil).toBe("2026-11-15");
    // 기준일 2026-06-23 → 여유 충분하면 VALID, 미충족은 EXPIRED
    expect(deriveCurrencyStatus(v.recentFlight, TODAY)).toBe("VALID");
    expect(deriveCurrencyStatus(v.nightFlight, TODAY)).toBe("EXPIRED");

    // 만료 임박(warnDays 이내)이면 WARNING 으로 승격 — 종전엔 null 고정이라 도달 불가였다
    const soon = fromApiCrewCurrency({
      ...api,
      recentExperience: { ...api.recentExperience, currentUntil: "2026-06-30" },
    });
    expect(deriveCurrencyStatus(soon.recentFlight, TODAY)).toBe("WARNING");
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

describe("performedCount — 본인 귀속 산입 규칙", () => {
  test("수행자 미기재면 1회 (레거시 — 탑승 전원 산입)", () => {
    expect(performedCount(null, null, "P001")).toBe(1);
    expect(performedCount(undefined, 5, "P001")).toBe(1);
  });

  test("본인이 수행자면 기록된 횟수, 횟수 누락 시 1회", () => {
    expect(performedCount("P001", 3, "P001")).toBe(3);
    expect(performedCount("P001", null, "P001")).toBe(1);
  });

  test("타인이 수행자면 0회", () => {
    expect(performedCount("P002", 3, "P001")).toBe(0);
  });
});

describe("buildRecencyEvents — 카운트 근거 목록", () => {
  const sched = (s: Partial<Schedule>): Schedule => s as Schedule;

  const ME = "P001";
  const OTHER = "P002";
  const both = [{ crewId: ME }, { crewId: OTHER }];

  const schedules: Schedule[] = [
    // 본인이 이착륙 수행 — 이륙 2회
    sched({
      id: "S1",
      status: "FINISHED",
      flightDate: "2026-06-20",
      scheduleNo: "KAL01",
      departureHeliportId: "GMP",
      arrivalHeliportId: "CJU",
      crew: both,
      takeoffBy: ME,
      takeoffCount: 2,
      landingBy: ME,
      landingCount: 1,
    }),
    // 수행자 미기재 — 레거시 규칙으로 1회씩 산입
    sched({
      id: "S2",
      status: "FINISHED",
      flightDate: "2026-06-10",
      scheduleNo: "KAL02",
      departureHeliportId: "CJU",
      arrivalHeliportId: "GMP",
      crew: both,
    }),
    // 타인이 둘 다 수행 — 0회지만 목록에는 남는다(카운트가 낮은 이유 설명)
    sched({
      id: "S3",
      status: "FINISHED",
      flightDate: "2026-06-05",
      scheduleNo: "KAL03",
      departureHeliportId: "GMP",
      arrivalHeliportId: "PUS",
      crew: both,
      takeoffBy: OTHER,
      takeoffCount: 1,
      landingBy: OTHER,
      landingCount: 1,
    }),
    // 미완료 — 제외
    sched({
      id: "S4",
      status: "PLANNED",
      flightDate: "2026-06-21",
      crew: both,
    }),
    // 창 밖(90일 초과) — 제외
    sched({
      id: "S5",
      status: "FINISHED",
      flightDate: "2026-01-01",
      crew: both,
    }),
    // 본인 미배정 — 제외
    sched({
      id: "S6",
      status: "FINISHED",
      flightDate: "2026-06-15",
      crew: [{ crewId: OTHER }],
    }),
  ];

  test("FINISHED·창 내·본인 배정 건만 남기고 최신순 정렬", () => {
    const out = buildRecencyEvents(schedules, ME, 90, TODAY);
    expect(out.map((e) => e.id)).toEqual(["S1", "S2", "S3"]);
  });

  test("산입 횟수는 performedCount 규칙을 그대로 따른다", () => {
    const out = buildRecencyEvents(schedules, ME, 90, TODAY);
    expect(out[0]).toMatchObject({
      takeoffs: 2,
      landings: 1,
      assumed: false,
      route: "GMP/CJU",
    });
    expect(out[1]).toMatchObject({ takeoffs: 1, landings: 1, assumed: true });
    expect(out[2]).toMatchObject({ takeoffs: 0, landings: 0, assumed: false });
  });

  test("목록 합계가 표시 카운트(min)와 맞는다", () => {
    const out = buildRecencyEvents(schedules, ME, 90, TODAY);
    const takeoffs = out.reduce((a, e) => a + e.takeoffs, 0);
    const landings = out.reduce((a, e) => a + e.landings, 0);
    expect(takeoffs).toBe(3); // 2 + 1 + 0
    expect(landings).toBe(2); // 1 + 1 + 0
    expect(Math.min(takeoffs, landings)).toBe(2);
  });

  test("창을 좁히면 그만큼 빠진다", () => {
    // 기준일 2026-06-23 기준 10일 창 → 06-13 이후만
    expect(
      buildRecencyEvents(schedules, ME, 10, TODAY).map((e) => e.id),
    ).toEqual(["S1"]);
  });

  test("사번이 없으면 빈 배열", () => {
    expect(buildRecencyEvents(schedules, "", 90, TODAY)).toEqual([]);
  });

  test("scheduleId 는 원본 s.id 만 담고 폴백하지 않는다 — id 없으면 undefined (링크 대상 아님)", () => {
    const withAndWithoutId: Schedule[] = [
      sched({
        id: "REAL-UUID",
        status: "FINISHED",
        flightDate: "2026-06-20",
        scheduleNo: "KAL01",
        crew: [{ crewId: ME }],
      }),
      sched({
        // id 없음 — display id 는 scheduleNo 로 폴백하지만 scheduleId 는 폴백 금지
        status: "FINISHED",
        flightDate: "2026-06-19",
        scheduleNo: "KAL02",
        crew: [{ crewId: ME }],
      }),
    ];
    const out = buildRecencyEvents(withAndWithoutId, ME, 90, TODAY);
    expect(out[0]).toMatchObject({ id: "REAL-UUID", scheduleId: "REAL-UUID" });
    expect(out[1]).toMatchObject({ id: "KAL02" });
    expect(out[1].scheduleId).toBeUndefined();
  });
});

describe("buildInstrumentEvents — 계기 근거 목록", () => {
  const sched = (s: Partial<Schedule>): Schedule => s as Schedule;
  const ME = "P001";
  const crew = [{ crewId: ME }];

  const schedules: Schedule[] = [
    // I/Y/Z — 산입 대상 3건
    sched({ id: "I1", status: "FINISHED", flightDate: "2026-06-20", scheduleNo: "OP-1", departureHeliportId: "RKSS", arrivalHeliportId: "RKSW", crew, flightRule: "I", flightTimeMinutes: 120 }),
    sched({ id: "I2", status: "FINISHED", flightDate: "2026-05-02", scheduleNo: "OP-2", departureHeliportId: "RKSW", arrivalHeliportId: "RKSS", crew, flightRule: "Y", flightTimeMinutes: 15 }),
    sched({ id: "I3", status: "FINISHED", flightDate: "2026-04-01", scheduleNo: "OP-3", departureHeliportId: "RKSS", arrivalHeliportId: "RKPK", crew, flightRule: "z", flightTimeMinutes: 60 }),
    // VFR — 제외
    sched({ id: "V1", status: "FINISHED", flightDate: "2026-06-21", crew, flightRule: "V", flightTimeMinutes: 30 }),
    // flightRule 미기재 — 제외
    sched({ id: "N1", status: "FINISHED", flightDate: "2026-06-22", crew, flightTimeMinutes: 30 }),
    // 미완료 — 제외
    sched({ id: "P1", status: "PLANNED", flightDate: "2026-06-22", crew, flightRule: "I", flightTimeMinutes: 30 }),
    // 타인만 탑승 — 제외
    sched({ id: "O1", status: "FINISHED", flightDate: "2026-06-19", crew: [{ crewId: "P002" }], flightRule: "I", flightTimeMinutes: 30 }),
    // 창(6개월) 밖 — 제외
    sched({ id: "X1", status: "FINISHED", flightDate: "2025-12-01", crew, flightRule: "I", flightTimeMinutes: 30 }),
  ];

  test("I/Y/Z 완료 leg 만, 최신순으로 뽑는다 (대소문자 무관)", () => {
    const r = buildInstrumentEvents(schedules, ME, 6, TODAY);
    expect(r.map((e) => e.id)).toEqual(["I1", "I2", "I3"]);
    expect(r[0]).toMatchObject({ flightRule: "I", minutes: 120, route: "RKSS/RKSW" });
    expect(r[2].flightRule).toBe("Z");
  });

  test("BE 집계와 같은 수가 나온다 — 접근 횟수 = leg 수, 시간 = 분 합", () => {
    const r = buildInstrumentEvents(schedules, ME, 6, TODAY);
    expect(r.length).toBe(3);
    expect(r.reduce((n, e) => n + e.minutes, 0)).toBe(195);
  });

  test("employeeNo 가 없으면 빈 배열", () => {
    expect(buildInstrumentEvents(schedules, "", 6, TODAY)).toEqual([]);
  });

  test("scheduleId 는 원본 s.id 만 담고 폴백하지 않는다", () => {
    const noId = sched({
      status: "FINISHED",
      flightDate: "2026-06-18",
      scheduleNo: "OP-9",
      crew,
      flightRule: "I",
      flightTimeMinutes: 45,
    });
    const out = buildInstrumentEvents([...schedules, noId], ME, 6, TODAY);
    expect(out.find((e) => e.id === "I1")?.scheduleId).toBe("I1");
    const fallbackRow = out.find((e) => e.id === "OP-9");
    expect(fallbackRow?.scheduleId).toBeUndefined();
  });
});

describe("buildNightCandidates / isNightTime — 야간 근거 목록", () => {
  const sched = (s: Partial<Schedule>): Schedule => s as Schedule;
  const ME = "P001";
  const crew = [{ crewId: ME }];

  const schedules: Schedule[] = [
    sched({ id: "S1", status: "FINISHED", flightDate: "2026-06-20", scheduleNo: "OP-1", departureHeliportId: "RKSS", arrivalHeliportId: "RKSW", crew, atd: "01:45:00", ata: "02:15:00" }),
    sched({ id: "S2", status: "FINISHED", flightDate: "2026-06-19", scheduleNo: "OP-2", departureHeliportId: "RKSW", arrivalHeliportId: "RKSS", crew, atd: "10:00:00", ata: "11:00:00", takeoffBy: ME, takeoffCount: 1, landingBy: "P002", landingCount: 1 }),
    sched({ id: "P1", status: "PLANNED", flightDate: "2026-06-21", crew, atd: "01:00:00", ata: "02:00:00" }),
  ];

  test("완료 운항만 후보로, 시각은 HH:mm 으로 절삭한다", () => {
    const r = buildNightCandidates(schedules, ME, 90, TODAY);
    expect(r.map((c) => c.id)).toEqual(["S1", "S2"]);
    expect(r[0]).toMatchObject({ atd: "01:45", ata: "02:15", route: "RKSS/RKSW" });
  });

  test("이착륙 귀속은 수행자 기준 — 미기재편은 1회, 타인 수행은 0회", () => {
    const r = buildNightCandidates(schedules, ME, 90, TODAY);
    expect(r[0]).toMatchObject({ takeoffs: 1, landings: 1, assumed: true });
    expect(r[1]).toMatchObject({ takeoffs: 1, landings: 0, assumed: false });
  });

  test("scheduleId 는 원본 s.id 만 담고 폴백하지 않는다", () => {
    const noId = sched({
      status: "FINISHED",
      flightDate: "2026-06-18",
      scheduleNo: "OP-9",
      crew,
      atd: "01:00:00",
      ata: "02:00:00",
    });
    const r = buildNightCandidates([...schedules, noId], ME, 90, TODAY);
    expect(r.find((c) => c.id === "S1")?.scheduleId).toBe("S1");
    expect(r.find((c) => c.id === "OP-9")?.scheduleId).toBeUndefined();
  });

  test("isNightTime — 일출 전·일몰 후가 야간", () => {
    const sun = { sunrise: "05:39", sunset: "19:37" };
    expect(isNightTime("01:45", sun)).toBe(true);
    expect(isNightTime("05:05", sun)).toBe(true);
    expect(isNightTime("05:45", sun)).toBe(false);
    expect(isNightTime("20:10", sun)).toBe(true);
  });

  test("isNightTime — 시각이나 일출/일몰을 모르면 null(판정 불가)", () => {
    expect(isNightTime("", { sunrise: "05:39", sunset: "19:37" })).toBeNull();
    expect(isNightTime("01:00", undefined)).toBeNull();
    expect(isNightTime("01:00", { sunrise: null, sunset: "19:37" })).toBeNull();
  });
});

describe("nightContribution — 야간 AND 본인 수행", () => {
  const sun = { sunrise: "05:39", sunset: "19:37" };
  const c = (o: Partial<{ atd: string; ata: string; takeoffs: number; landings: number }>) => ({
    atd: "20:00", ata: "22:00", takeoffs: 1, landings: 1, ...o,
  });

  test("야간이고 본인이 수행했으면 산입", () => {
    expect(nightContribution(c({}), sun, sun)).toEqual({
      takeoffs: 1, landings: 1, unknown: false,
    });
  });

  test("야간이어도 타인이 수행했으면 0 — BE 카운트와 어긋나던 회귀", () => {
    expect(nightContribution(c({ takeoffs: 0, landings: 0 }), sun, sun)).toEqual({
      takeoffs: 0, landings: 0, unknown: false,
    });
  });

  test("본인이 수행해도 주간이면 0", () => {
    expect(nightContribution(c({ atd: "09:20", ata: "09:35" }), sun, sun)).toEqual({
      takeoffs: 0, landings: 0, unknown: false,
    });
  });

  test("이륙만 야간 — 착륙이 일출 후면 착륙은 미산입", () => {
    // 실측 사례: 2026-08-05 일출 05:39, 05:05 이륙 / 05:45 착륙
    expect(nightContribution(c({ atd: "05:05", ata: "05:45" }), sun, sun)).toEqual({
      takeoffs: 1, landings: 0, unknown: false,
    });
  });

  test("수행 횟수가 2 이상이면 그대로 산입", () => {
    expect(nightContribution(c({ takeoffs: 2, landings: 3 }), sun, sun)).toEqual({
      takeoffs: 2, landings: 3, unknown: false,
    });
  });

  test("일출/일몰을 모르면 unknown + 산입 0", () => {
    expect(nightContribution(c({}), undefined, sun)).toEqual({
      takeoffs: 0, landings: 1, unknown: true,
    });
  });
});
