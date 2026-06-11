import {
  fplKeys,
  fetchFlightplan,
  fetchFlightplanVersions,
  upsertFlightplan,
} from "@/services/flightplan";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
});

describe("fplKeys", () => {
  test("계층 구조", () => {
    expect(fplKeys.all).toEqual(["flightplan"]);
    expect(fplKeys.detail("s1")).toEqual(["flightplan", "detail", "s1"]);
  });
});

describe("flightplan services", () => {
  test("fetchFlightplan: GET /flightplans/{scheduleId} (PK=scheduleId, 404 skipErrorToast)", async () => {
    getMock.mockResolvedValue({ id: "s1", scheduleId: "s1" });
    const r = await fetchFlightplan("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/flightplans/s1", {
      query: undefined,
      skipErrorToast: true,
    });
    expect(r.id).toBe("s1");
  });

  test("fetchFlightplan: version 전달 시 query: { version } 포함하여 GET", async () => {
    getMock.mockResolvedValue({ id: "s1", scheduleId: "s1", version: 2 });
    const r = await fetchFlightplan("s1", 2);
    expect(getMock).toHaveBeenCalledWith("/api/v1/flightplans/s1", {
      query: { version: 2 },
      skipErrorToast: true,
    });
    expect((r as { version?: number }).version).toBe(2);
  });

  test("upsertFlightplan: existingId 없으면 POST /flightplans?scheduleId=... (신규 생성)", async () => {
    postMock.mockResolvedValue({ id: "s1" });
    await upsertFlightplan("s1", {
      flightRules: "V",
      flightType: "G",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      personsOnBoard: 4,
    });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/flightplans",
      {
        flightRules: "V",
        flightType: "G",
        departureAerodrome: "RKSS",
        destinationAerodrome: "RKPC",
        personsOnBoard: 4,
      },
      { query: { scheduleId: "s1" }, skipErrorToast: true }
    );
  });

  test("upsertFlightplan: existingId 있으면 PUT /flightplans/{scheduleId} (수정)", async () => {
    putMock.mockResolvedValue({ id: "s1" });
    await upsertFlightplan("s1", { flightRules: "I" }, "s1");
    expect(putMock).toHaveBeenCalledWith("/api/v1/flightplans/s1", {
      flightRules: "I",
    });
  });

  test("fetchFlightplanVersions: GET /flightplans/{scheduleId}/versions (최신순)", async () => {
    const mockVersions = [
      { id: "v3", version: 3, flightRules: "I", flightType: "S", pilotInCommand: "홍길동", createdAt: "2026-05-13T10:00:00" },
      { id: "v2", version: 2, flightRules: "V", flightType: "G", pilotInCommand: "홍길동", createdAt: "2026-05-12T09:00:00" },
      { id: "v1", version: 1, flightRules: "V", flightType: "G", pilotInCommand: "홍길동", createdAt: "2026-05-11T08:00:00" },
    ];
    getMock.mockResolvedValue(mockVersions);
    const result = await fetchFlightplanVersions("s1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/flightplans/s1/versions");
    expect(result).toHaveLength(3);
    expect(result[0].version).toBe(3);
    expect(result[2].version).toBe(1);
  });
});
