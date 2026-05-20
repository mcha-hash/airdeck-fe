import {
  eventLogKeys,
  fetchEventLogList,
  fetchEventLogDetail,
  patchEventLogRead,
} from "@/services/event-logs";

const getMock = jest.fn();
const patchMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: jest.fn(),
  },
}));

describe("eventLogKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(eventLogKeys.all).toEqual(["event-log"]);
    expect(eventLogKeys.lists()).toEqual(["event-log", "list"]);
    expect(eventLogKeys.list()).toEqual(["event-log", "list"]);
    expect(eventLogKeys.details()).toEqual(["event-log", "detail"]);
    expect(eventLogKeys.detail("log-1")).toEqual([
      "event-log",
      "detail",
      "log-1",
    ]);
  });
});

describe("system-event-logs service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    patchMock.mockReset();
  });

  test("fetchEventLogList: GET /api/v1/system-event-logs", async () => {
    getMock.mockResolvedValue([
      {
        id: "l1",
        eventCategory: "update",
        severity: "INFO",
        sourceTable: "crew_member",
        title: "Crew updated",
      },
    ]);

    const result = await fetchEventLogList();

    expect(getMock).toHaveBeenCalledWith("/api/v1/system-event-logs");
    expect(result).toHaveLength(1);
    expect(result[0].eventCategory).toBe("update");
  });

  test("fetchEventLogDetail: GET /api/v1/system-event-logs/{id}", async () => {
    getMock.mockResolvedValue({
      id: "l1",
      eventType: "update",
      severity: "WARNING",
      title: "Config changed",
    });

    const result = await fetchEventLogDetail("l1");

    expect(getMock).toHaveBeenCalledWith("/api/v1/system-event-logs/l1");
    expect(result.id).toBe("l1");
  });

  test("patchEventLogRead: PATCH /api/v1/system-event-logs/{id} with { isRead: true }", async () => {
    patchMock.mockResolvedValue({ id: "l1", isRead: true, readAt: "2026-04-23T10:00:00Z" });

    const result = await patchEventLogRead("l1", true);

    expect(patchMock).toHaveBeenCalledWith("/api/v1/system-event-logs/l1", { isRead: true });
    expect(result.isRead).toBe(true);
  });

  test("patchEventLogRead: PATCH /api/v1/system-event-logs/{id} with { isRead: false }", async () => {
    patchMock.mockResolvedValue({ id: "l2", isRead: false });

    const result = await patchEventLogRead("l2", false);

    expect(patchMock).toHaveBeenCalledWith("/api/v1/system-event-logs/l2", { isRead: false });
    expect(result.isRead).toBe(false);
  });
});
