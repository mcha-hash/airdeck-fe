import {
  routeSegmentDefaultKeys,
  fetchRouteSegmentDefaultList,
  fetchRouteSegmentDefaultDetail,
  createRouteSegmentDefault,
  updateRouteSegmentDefault,
  deleteRouteSegmentDefault,
} from "@/services/route-segment-default";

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

describe("routeSegmentDefaultKeys", () => {
  test("계층 구조", () => {
    expect(routeSegmentDefaultKeys.all).toEqual(["route-segment-default"]);
    expect(routeSegmentDefaultKeys.list()).toEqual([
      "route-segment-default",
      "list",
    ]);
    expect(routeSegmentDefaultKeys.detail("id1")).toEqual([
      "route-segment-default",
      "detail",
      "id1",
    ]);
  });
});

describe("fetchRouteSegmentDefaultList", () => {
  test("GET /api/v1/route-segment-defaults — 쿼리 없이 전체 목록(PK=surrogate UUID)", async () => {
    getMock.mockResolvedValue([]);
    await fetchRouteSegmentDefaultList();
    expect(getMock).toHaveBeenCalledWith("/api/v1/route-segment-defaults");
  });
});

describe("fetchRouteSegmentDefaultDetail", () => {
  test("PK=id(surrogate UUID) 로 조회 — 출발/도착 코드 조합 아님", async () => {
    getMock.mockResolvedValue({ id: "id1" });
    await fetchRouteSegmentDefaultDetail("id1");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/route-segment-defaults/id1"
    );
  });
});

describe("create/update/delete", () => {
  test("createRouteSegmentDefault — POST body 에 출발/도착 자연키만(PK 없음)", async () => {
    postMock.mockResolvedValue({ id: "id1" });
    await createRouteSegmentDefault({
      departureHeliportCode: "RKSS",
      arrivalHeliportCode: "RKSW",
      defaultFuelKg: 1150,
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/route-segment-defaults", {
      departureHeliportCode: "RKSS",
      arrivalHeliportCode: "RKSW",
      defaultFuelKg: 1150,
    });
  });

  test("updateRouteSegmentDefault — PUT /{id}(surrogate UUID)", async () => {
    putMock.mockResolvedValue({ id: "id1" });
    await updateRouteSegmentDefault("id1", {
      departureHeliportCode: "RKSS",
      arrivalHeliportCode: "RKSW",
      defaultFuelKg: 1200,
    });
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/route-segment-defaults/id1",
      {
        departureHeliportCode: "RKSS",
        arrivalHeliportCode: "RKSW",
        defaultFuelKg: 1200,
      }
    );
  });

  test("deleteRouteSegmentDefault — DELETE /{id}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteRouteSegmentDefault("id1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/route-segment-defaults/id1"
    );
  });
});
