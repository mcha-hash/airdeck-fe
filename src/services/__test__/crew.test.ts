import {
  crewKeys,
  fetchCrewList,
  createCrew,
  updateCrew,
  deleteCrew,
  deactivateCrew,
  fetchFlightHours,
  fetchAvailability,
} from "@/services/crew";

const getMock = jest.fn();
const getPageMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getPage: (...args: unknown[]) => getPageMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

describe("crewKeys", () => {
  test("계층 구조", () => {
    expect(crewKeys.all).toEqual(["crew"]);
    expect(crewKeys.list({ page: 0 })).toEqual(["crew", "list", { page: 0 }]);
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
    getPageMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 호출", async () => {
    getPageMock.mockResolvedValue({
      items: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
    await fetchCrewList({ keyword: "Kim", crewRole: "PIC", page: 0, size: 20 });
    expect(getPageMock).toHaveBeenCalledWith("/api/v1/crew-members", {
      query: { keyword: "Kim", crewRole: "PIC", page: 0, size: 20 },
    });
  });

  test("CRUD 호출", async () => {
    postMock.mockResolvedValue({ id: "c1" });
    putMock.mockResolvedValue({ id: "c1" });
    deleteApiMock.mockResolvedValue(undefined);

    await createCrew({ employeeNo: "EMP1", crewName: "Kim" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/crew-members", {
      employeeNo: "EMP1",
      crewName: "Kim",
    });

    await updateCrew("c1", { employeeNo: "EMP1", crewName: "Kim" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/crew-members/c1", {
      employeeNo: "EMP1",
      crewName: "Kim",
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
