import {
  transactionLogKeys,
  fetchTransactionLogList,
  fetchTransactionLogHistory,
  fetchTransactionLogEndpoints,
  fetchTransactionLogActions,
} from "@/services/transaction-logs";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe("transactionLogKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(transactionLogKeys.all).toEqual(["transaction-log"]);
    expect(transactionLogKeys.lists()).toEqual(["transaction-log", "list"]);
    expect(transactionLogKeys.list({})).toEqual([
      "transaction-log",
      "list",
      {},
    ]);
    expect(transactionLogKeys.endpoints()).toEqual([
      "transaction-log",
      "endpoints",
    ]);
    expect(transactionLogKeys.actions()).toEqual([
      "transaction-log",
      "actions",
    ]);
  });
});

describe("transaction-logs service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("fetchTransactionLogList: GET /api/v1/system/transaction-logs with compacted query", async () => {
    getMock.mockResolvedValue([
      {
        id: "t1",
        endpoint: "/api/v1/schedules",
        targetId: "s-1",
        action: "PATCH",
        userId: "admin",
        time: "2026-04-22T10:00:00Z",
      },
    ]);

    const result = await fetchTransactionLogList({
      endpoint: "/api/v1/schedules",
      action: "PATCH",
      userId: undefined,
    });

    expect(getMock).toHaveBeenCalledWith("/api/v1/system/transaction-logs", {
      query: { endpoint: "/api/v1/schedules", action: "PATCH" },
    });
    expect(result).toHaveLength(1);
    expect(result[0].action).toBe("PATCH");
  });

  test("fetchTransactionLogList: Spring Page wrapper 응답을 풀어 반환", async () => {
    getMock.mockResolvedValue({
      content: [{ id: "t2", endpoint: "/api/v1/x", action: "POST" }],
      totalElements: 1,
    });

    const result = await fetchTransactionLogList();

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("t2");
  });

  test("fetchTransactionLogHistory: GET /api/v1/system/transaction-logs/history", async () => {
    getMock.mockResolvedValue([
      { id: "h1", action: "POST" },
      { id: "h2", action: "PATCH" },
    ]);

    const result = await fetchTransactionLogHistory({
      endpoint: "/api/v1/schedules",
      targetId: "s-1",
    });

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/system/transaction-logs/history",
      { query: { endpoint: "/api/v1/schedules", targetId: "s-1" } },
    );
    expect(result).toHaveLength(2);
  });

  test("fetchTransactionLogEndpoints: GET /api/v1/system/transaction-logs/endpoints", async () => {
    getMock.mockResolvedValue(["/api/v1/schedules", "/api/v1/passengers"]);

    const result = await fetchTransactionLogEndpoints();

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/system/transaction-logs/endpoints",
    );
    expect(result).toEqual(["/api/v1/schedules", "/api/v1/passengers"]);
  });

  test("fetchTransactionLogActions: GET /api/v1/system/transaction-logs/actions", async () => {
    getMock.mockResolvedValue(["POST", "PUT", "PATCH", "DELETE"]);

    const result = await fetchTransactionLogActions();

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/system/transaction-logs/actions",
    );
    expect(result).toHaveLength(4);
  });
});
