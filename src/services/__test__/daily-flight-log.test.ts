import {
  dailyFlightLogKeys,
  fetchDailyFlightLogList,
  fetchDailyFlightLog,
  createDailyFlightLog,
  updateDailyFlightLog,
  deleteDailyFlightLog,
  serializeStandbyCrew,
  parseStandbyCrew,
  parseDispatcherShifts,
  serializeDispatcherShifts,
  parseFlightCrewRoster,
  serializeFlightCrewRoster,
} from "@/services/daily-flight-log";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
  deleteMock.mockReset();
});

describe("dailyFlightLogKeys", () => {
  test("계층 구조", () => {
    expect(dailyFlightLogKeys.all).toEqual(["daily-flight-log"]);
    expect(dailyFlightLogKeys.lists()).toEqual(["daily-flight-log", "list"]);
    expect(dailyFlightLogKeys.list({ startDate: "2026-05-01", endDate: "2026-05-12" })).toEqual([
      "daily-flight-log",
      "list",
      { startDate: "2026-05-01", endDate: "2026-05-12" },
    ]);
    expect(dailyFlightLogKeys.details()).toEqual(["daily-flight-log", "detail"]);
    expect(dailyFlightLogKeys.detail("id-1")).toEqual([
      "daily-flight-log",
      "detail",
      "id-1",
    ]);
  });
});

describe("daily-flight-log services", () => {
  test("fetchDailyFlightLogList: GET /daily-flight-logs — 파라미터 없음", async () => {
    getMock.mockResolvedValue([{ id: "log-1", logDate: "2026-05-12" }]);
    const result = await fetchDailyFlightLogList({});
    expect(getMock).toHaveBeenCalledWith("/api/v1/daily-flight-logs", {
      query: { from: undefined, to: undefined },
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("log-1");
  });

  test("fetchDailyFlightLogList: GET /daily-flight-logs — 날짜 범위 필터", async () => {
    getMock.mockResolvedValue([]);
    await fetchDailyFlightLogList({ startDate: "2026-05-01", endDate: "2026-05-12" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/daily-flight-logs", {
      query: { from: "2026-05-01", to: "2026-05-12" },
    });
  });

  test("fetchDailyFlightLog: GET /daily-flight-logs/{id}", async () => {
    getMock.mockResolvedValue({ id: "log-1", logDate: "2026-05-12", totalFlights: 5 });
    const result = await fetchDailyFlightLog("log-1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/daily-flight-logs/log-1");
    expect(result.totalFlights).toBe(5);
  });

  test("createDailyFlightLog: POST /daily-flight-logs — 최소 본문", async () => {
    postMock.mockResolvedValue({ id: "log-new", logDate: "2026-05-12" });
    const body = {
      logDate: "2026-05-12",
      totalFlights: 3,
      completedFlights: 3,
      cancelledFlights: 0,
    };
    const result = await createDailyFlightLog(body);
    expect(postMock).toHaveBeenCalledWith("/api/v1/daily-flight-logs", body);
    expect(result.id).toBe("log-new");
  });

  test("updateDailyFlightLog: PUT /daily-flight-logs/{id}", async () => {
    putMock.mockResolvedValue({ id: "log-1", logDate: "2026-05-12", totalFlights: 6 });
    const body = {
      logDate: "2026-05-12",
      totalFlights: 6,
      weatherSummary: "오전 CAVOK",
    };
    const result = await updateDailyFlightLog("log-1", body);
    expect(putMock).toHaveBeenCalledWith("/api/v1/daily-flight-logs/log-1", body);
    expect(result.totalFlights).toBe(6);
  });

  test("deleteDailyFlightLog: DELETE /daily-flight-logs/{id}", async () => {
    deleteMock.mockResolvedValue(undefined);
    await deleteDailyFlightLog("log-1");
    expect(deleteMock).toHaveBeenCalledWith("/api/v1/daily-flight-logs/log-1");
  });
});

describe("standbyCrew 직렬화/역직렬화 (JSONB 컬럼 대응)", () => {
  test("빈 값/공백은 undefined (컬럼 null → 무결성 위반 회피)", () => {
    expect(serializeStandbyCrew("")).toBeUndefined();
    expect(serializeStandbyCrew("   ")).toBeUndefined();
    expect(serializeStandbyCrew(undefined)).toBeUndefined();
    expect(serializeStandbyCrew(null)).toBeUndefined();
  });

  test("평문은 valid JSON 문자열로 직렬화된다", () => {
    expect(serializeStandbyCrew("홍길동")).toBe('"홍길동"');
    // JSONB 컬럼 통과 조건: 직렬화 결과가 JSON.parse 가능해야 한다.
    expect(() =>
      JSON.parse(serializeStandbyCrew("홍길동\n김철수")!)
    ).not.toThrow();
  });

  test("직렬화→역직렬화 round-trip 이 원문을 보존한다", () => {
    const text = "홍길동\n김철수";
    expect(parseStandbyCrew(serializeStandbyCrew(text))).toBe(text);
  });

  test("빈/누락 raw 는 빈 문자열로 역직렬화", () => {
    expect(parseStandbyCrew("")).toBe("");
    expect(parseStandbyCrew(undefined)).toBe("");
    expect(parseStandbyCrew(null)).toBe("");
  });

  test("legacy 평문(비-JSON)은 그대로 반환(하위호환)", () => {
    expect(parseStandbyCrew("홍길동")).toBe("홍길동");
  });

  test("배열 JSON 도 줄바꿈으로 복원", () => {
    expect(parseStandbyCrew('["홍길동","김철수"]')).toBe("홍길동\n김철수");
  });
});

describe("dispatcherShifts 직렬화/역직렬화 (JSON 배열)", () => {
  test("빈 배열·전부 빈 행은 undefined (컬럼 null)", () => {
    expect(serializeDispatcherShifts([])).toBeUndefined();
    expect(
      serializeDispatcherShifts([{ shift: "", timeRange: "", name: "" }])
    ).toBeUndefined();
  });

  test("부분 입력 행은 보존된다", () => {
    const out = serializeDispatcherShifts([
      { shift: "A", timeRange: "0730~1630", name: "정기종" },
      { shift: "", timeRange: "", name: "" },
      { shift: "L", timeRange: "", name: "이동윤" },
    ]);
    expect(JSON.parse(out!)).toEqual([
      { shift: "A", timeRange: "0730~1630", name: "정기종" },
      { shift: "L", timeRange: "", name: "이동윤" },
    ]);
  });

  test("round-trip 보존", () => {
    const rows = [{ shift: "A", timeRange: "0730~1630", name: "정기종" }];
    expect(parseDispatcherShifts(serializeDispatcherShifts(rows))).toEqual(rows);
  });

  test("빈/비-JSON raw 는 빈 배열", () => {
    expect(parseDispatcherShifts(undefined)).toEqual([]);
    expect(parseDispatcherShifts("")).toEqual([]);
    expect(parseDispatcherShifts("legacy plain text")).toEqual([]);
  });

  test("누락 키는 빈 문자열로 채움", () => {
    expect(parseDispatcherShifts('[{"shift":"A"}]')).toEqual([
      { shift: "A", timeRange: "", name: "" },
    ]);
  });
});

describe("flightCrewRoster 직렬화/역직렬화 (JSON 배열)", () => {
  test("전부 빈 행은 undefined", () => {
    expect(serializeFlightCrewRoster([{ category: "", crew: "" }])).toBeUndefined();
  });

  test("round-trip 보존", () => {
    const rows = [{ category: "MORNING", crew: "현형일/박경민" }];
    expect(parseFlightCrewRoster(serializeFlightCrewRoster(rows))).toEqual(rows);
  });

  test("빈/비-JSON raw 는 빈 배열", () => {
    expect(parseFlightCrewRoster(null)).toEqual([]);
    expect(parseFlightCrewRoster("oops")).toEqual([]);
  });
});
