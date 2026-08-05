import {
  militaryPermitKeys,
  fetchMilitaryPermitList,
  fetchMilitaryPermitDetail,
  createMilitaryPermit,
  updateMilitaryPermit,
  deleteMilitaryPermit,
} from "@/services/military-permit";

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

describe("militaryPermitKeys", () => {
  test("계층 구조", () => {
    expect(militaryPermitKeys.all).toEqual(["military-permit"]);
    expect(militaryPermitKeys.list({ keyword: "MIL" })).toEqual([
      "military-permit",
      "list",
      { keyword: "MIL" },
    ]);
    expect(militaryPermitKeys.detail("MIL-2026-0001")).toEqual([
      "military-permit",
      "detail",
      "MIL-2026-0001",
    ]);
  });
});

describe("fetchMilitaryPermitList", () => {
  test("GET /api/v1/military-permits, keyword 쿼리 전달", async () => {
    getMock.mockResolvedValue([]);
    await fetchMilitaryPermitList({ keyword: "MIL" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/military-permits", {
      query: { keyword: "MIL" },
    });
  });
});

describe("fetchMilitaryPermitDetail", () => {
  test("PK=permitNo(자연키) 로 조회 — id 아님", async () => {
    getMock.mockResolvedValue({ permitNo: "MIL-2026-0001" });
    await fetchMilitaryPermitDetail("MIL-2026-0001");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/military-permits/MIL-2026-0001"
    );
  });
});

describe("create/update/delete", () => {
  test("createMilitaryPermit — POST body 에 permitNo 포함", async () => {
    postMock.mockResolvedValue({ permitNo: "MIL-2026-0001" });
    await createMilitaryPermit({
      permitNo: "MIL-2026-0001",
      departureHeliportId: "RKSS",
      arrivalHeliportId: "RKPC",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/military-permits", {
      permitNo: "MIL-2026-0001",
      departureHeliportId: "RKSS",
      arrivalHeliportId: "RKPC",
    });
  });

  test("updateMilitaryPermit — PUT /{permitNo}", async () => {
    putMock.mockResolvedValue({ permitNo: "MIL-2026-0001" });
    await updateMilitaryPermit("MIL-2026-0001", {
      permitNo: "MIL-2026-0001",
      status: "ACTIVE",
    });
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/military-permits/MIL-2026-0001",
      { permitNo: "MIL-2026-0001", status: "ACTIVE" }
    );
  });

  test("deleteMilitaryPermit — DELETE /{permitNo}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteMilitaryPermit("MIL-2026-0001");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/military-permits/MIL-2026-0001"
    );
  });
});
