import {
  waypointKeys,
  fetchWaypointList,
  fetchWaypointDetail,
  createWaypoint,
  updateWaypoint,
  deleteWaypoint,
} from "@/services/waypoint";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
  deleteApiMock.mockReset();
});

describe("waypointKeys", () => {
  test("계층 구조", () => {
    expect(waypointKeys.all).toEqual(["waypoint"]);
    expect(waypointKeys.list({ keyword: "AG" })).toEqual([
      "waypoint",
      "list",
      { keyword: "AG" },
    ]);
    expect(waypointKeys.detail("WP-001")).toEqual([
      "waypoint",
      "detail",
      "WP-001",
    ]);
  });
});

describe("fetchWaypointList", () => {
  // 결함 후보 — swagger `list_1` (GET /api/v1/waypoints) 의 query 는 `never` 로 문서화되어
  // keyword 파라미터를 받지 않는다. 그런데 서비스는 항상 keyword 를 query 로 실어 보낸다.
  // BE 가 미선언 파라미터를 조용히 무시하면 검색창이 "동작하는 것처럼 보이지만 필터링되지 않는다".
  test("keyword 를 query 로 전달한다 — 그러나 swagger 는 이 엔드포인트에 query 파라미터가 없다(list_1: query?: never)", async () => {
    getMock.mockResolvedValue([]);
    await fetchWaypointList({ keyword: "AGUDA" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/waypoints", {
      query: { keyword: "AGUDA" },
    });
  });
});

describe("fetchWaypointDetail", () => {
  test("PK=waypointCode(자연키) 로 조회", async () => {
    getMock.mockResolvedValue({ waypointCode: "WP-001" });
    await fetchWaypointDetail("WP-001");
    expect(getMock).toHaveBeenCalledWith("/api/v1/waypoints/WP-001");
  });
});

describe("create/update/delete", () => {
  test("createWaypoint — POST body 에 waypointCode(생성 시 필수) 포함", async () => {
    postMock.mockResolvedValue({ waypointCode: "WP-001" });
    await createWaypoint({
      waypointCode: "WP-001",
      waypointName: "AGUDA",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/waypoints", {
      waypointCode: "WP-001",
      waypointName: "AGUDA",
    });
  });

  test("updateWaypoint — PUT /{code}", async () => {
    putMock.mockResolvedValue({ waypointCode: "WP-001" });
    await updateWaypoint("WP-001", {
      waypointCode: "WP-001",
      waypointName: "AGUDA-2",
    });
    expect(putMock).toHaveBeenCalledWith("/api/v1/waypoints/WP-001", {
      waypointCode: "WP-001",
      waypointName: "AGUDA-2",
    });
  });

  test("deleteWaypoint — DELETE /{code}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteWaypoint("WP-001");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/waypoints/WP-001");
  });
});
