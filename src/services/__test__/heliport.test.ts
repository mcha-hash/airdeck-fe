import {
  heliportKeys,
  fetchHeliportList,
  fetchHeliportDetail,
  searchHeliports,
  createHeliport,
  updateHeliport,
  deleteHeliport,
  fetchClearances,
  addClearance,
  deleteClearance,
} from "@/services/heliport";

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

describe("heliportKeys", () => {
  test("계층 구조", () => {
    expect(heliportKeys.all).toEqual(["heliport"]);
    expect(heliportKeys.list({ keyword: "RK" })).toEqual([
      "heliport",
      "list",
      { keyword: "RK" },
    ]);
    expect(heliportKeys.detail("h1")).toEqual(["heliport", "detail", "h1"]);
    expect(heliportKeys.clearances("h1")).toEqual([
      "heliport",
      "detail",
      "h1",
      "clearances",
    ]);
    expect(heliportKeys.search("gm")).toEqual(["heliport", "search", "gm"]);
  });
});

describe("heliport services", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteApiMock.mockReset();
  });

  test("list 호출 경로/쿼리, 배열 반환", async () => {
    getMock.mockResolvedValue([]);
    await fetchHeliportList({ keyword: "RK", status: "ACTIVE" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/heliports", {
      query: { keyword: "RK", status: "ACTIVE" },
    });
  });

  test("detail 호출 경로", async () => {
    getMock.mockResolvedValue({ id: "h1" });
    await fetchHeliportDetail("h1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/heliports/h1");
  });

  test("search 자동완성 keyword 쿼리", async () => {
    getMock.mockResolvedValue([]);
    await searchHeliports("gmp");
    expect(getMock).toHaveBeenCalledWith("/api/v1/heliports/search", {
      query: { keyword: "gmp" },
    });
  });

  test("create/update/delete", async () => {
    postMock.mockResolvedValue({ id: "h2" });
    putMock.mockResolvedValue({ id: "h2" });
    deleteApiMock.mockResolvedValue(undefined);

    await createHeliport({ heliportCode: "RK", heliportName: "RK Heliport" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/heliports", {
      heliportCode: "RK",
      heliportName: "RK Heliport",
    });

    await updateHeliport("h2", {
      heliportCode: "RK",
      heliportName: "Updated",
    });
    expect(putMock).toHaveBeenCalledWith("/api/v1/heliports/h2", {
      heliportCode: "RK",
      heliportName: "Updated",
    });

    await deleteHeliport("h2");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/heliports/h2");
  });

  test("clearances 서브리소스", async () => {
    getMock.mockResolvedValue([]);
    postMock.mockResolvedValue({ id: "c1" });
    deleteApiMock.mockResolvedValue(undefined);

    await fetchClearances("h1");
    expect(getMock).toHaveBeenCalledWith("/api/v1/heliports/h1/clearances");

    await addClearance("h1", { clearanceType: "LANDING" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/heliports/h1/clearances", {
      clearanceType: "LANDING",
    });

    await deleteClearance("h1", "c1");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/heliports/h1/clearances/c1"
    );
  });
});
