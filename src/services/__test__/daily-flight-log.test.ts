import {
  dailyFlightLogKeys,
  fetchDailyFlightLogList,
  fetchDailyFlightLog,
  createDailyFlightLog,
  updateDailyFlightLog,
  deleteDailyFlightLog,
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
