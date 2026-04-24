import {
  crewKeys,
  fetchCrewList,
  createCrew,
  updateCrew,
  deleteCrew,
  deactivateCrew,
  activateCrew,
  fetchFlightHours,
  fetchAvailability,
} from "@/services/crew";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

describe("crewKeys", () => {
  test("계층 구조", () => {
    expect(crewKeys.all).toEqual(["crew"]);
    expect(crewKeys.list({ keyword: "Kim" })).toEqual([
      "crew",
      "list",
      { keyword: "Kim" },
    ]);
    expect(crewKeys.detail("c1")).toEqual(["crew", "detail", "c1"]);
    expect(crewKeys.flightHours("c1", "2026-04")).toEqual([
      "crew",
      "detail",
      "c1",
      "flight-hours",
      "2026-04",
    ]);
  });
});

describe("crew services", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 호출: { content: [...] } 응답의 content 를 배열로 풀어준다", async () => {
    getMock.mockResolvedValue({
      kpi: { activeCount: 1, totalCount: 1, totalFlightHoursSum: 0 },
      content: [{ id: "c1", crewName: "Kim" }],
    });
    const result = await fetchCrewList({ keyword: "Kim", crewRole: "PIC" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/crew-members", {
      query: { keyword: "Kim", crewRole: "PIC" },
    });
    expect(result).toHaveLength(1);
    expect(result[0].crewName).toBe("Kim");
  });

  test("list 호출: 배열 응답도 그대로 반환", async () => {
    getMock.mockResolvedValue([{ id: "c2" }]);
    const result = await fetchCrewList({});
    expect(result).toHaveLength(1);
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "c1" });
    putMock.mockResolvedValue({ id: "c1" });
    deleteApiMock.mockResolvedValue(undefined);

    await createCrew({
      employeeNo: "EMP1",
      crewName: "Kim",
      email: "kim@example.com",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/crew-members", {
      employeeNo: "EMP1",
      crewName: "Kim",
      email: "kim@example.com",
    });

    await updateCrew("c1", {
      employeeNo: "EMP1",
      crewName: "Kim",
      email: "kim@example.com",
    });
    expect(putMock).toHaveBeenCalledWith("/api/v1/crew-members/c1", {
      employeeNo: "EMP1",
      crewName: "Kim",
      email: "kim@example.com",
    });

    await deleteCrew("c1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/crew-members/c1");
  });

  test("deactivate: reason 쿼리 전달", async () => {
    patchMock.mockResolvedValue({ id: "c1" });
    await deactivateCrew("c1", "의료사유");
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/c1/deactivate",
      undefined,
      { query: { reason: "의료사유" } }
    );
  });

  test("activate: reason 쿼리 전달", async () => {
    patchMock.mockResolvedValue({ id: "c1", status: "ACTIVE" });
    await activateCrew("c1", "복직");
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/c1/activate",
      undefined,
      { query: { reason: "복직" } }
    );
  });

  test("activate: reason 없이 호출 시 query 미전달", async () => {
    patchMock.mockResolvedValue({ id: "c1", status: "ACTIVE" });
    await activateCrew("c1");
    expect(patchMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/c1/activate",
      undefined,
      { query: undefined }
    );
  });

  test("flight-hours / availability 조회", async () => {
    getMock.mockResolvedValue({ totalHours: 100 });
    await fetchFlightHours("c1", "2026-04");
    expect(getMock).toHaveBeenCalledWith("/api/v1/crew-members/c1/flight-hours", {
      query: { period: "2026-04" },
    });

    getMock.mockResolvedValue({ available: true });
    await fetchAvailability("c1", { date: "2026-04-20", startTime: "09:00" });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/crew-members/c1/availability",
      {
        query: { date: "2026-04-20", startTime: "09:00" },
      }
    );
  });
});
