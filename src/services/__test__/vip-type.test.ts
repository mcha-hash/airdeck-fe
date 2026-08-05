import {
  vipTypeKeys,
  fetchVipTypeList,
  fetchVipTypeDetail,
  createVipType,
  updateVipType,
  deleteVipType,
} from "@/services/vip-type";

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

describe("vipTypeKeys", () => {
  test("계층 구조", () => {
    expect(vipTypeKeys.all).toEqual(["vip-type"]);
    expect(vipTypeKeys.list()).toEqual(["vip-type", "list"]);
    expect(vipTypeKeys.detail("KIP")).toEqual(["vip-type", "detail", "KIP"]);
  });
});

describe("fetchVipTypeList", () => {
  test("GET /api/v1/vip-types — 쿼리 없이 전체 목록", async () => {
    getMock.mockResolvedValue([]);
    await fetchVipTypeList();
    expect(getMock).toHaveBeenCalledWith("/api/v1/vip-types");
  });
});

describe("fetchVipTypeDetail", () => {
  test("PK=code(자연키) 로 조회", async () => {
    getMock.mockResolvedValue({ code: "KIP" });
    await fetchVipTypeDetail("KIP");
    expect(getMock).toHaveBeenCalledWith("/api/v1/vip-types/KIP");
  });
});

describe("create/update/delete", () => {
  test("createVipType — POST body 에 code(생성 시 필수) 포함", async () => {
    postMock.mockResolvedValue({ code: "KIP" });
    await createVipType({ code: "KIP", name: "KE VIP" });
    expect(postMock).toHaveBeenCalledWith("/api/v1/vip-types", {
      code: "KIP",
      name: "KE VIP",
    });
  });

  test("updateVipType — PUT /{code}, code 는 URL 로만 식별(수정 불가 필드)", async () => {
    putMock.mockResolvedValue({ code: "KIP" });
    await updateVipType("KIP", { code: "KIP", name: "KE VIP Updated" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/vip-types/KIP", {
      code: "KIP",
      name: "KE VIP Updated",
    });
  });

  test("deleteVipType — DELETE /{code}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteVipType("KIP");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/vip-types/KIP");
  });
});
