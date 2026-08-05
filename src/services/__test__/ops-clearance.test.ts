import {
  opsClearanceKeys,
  fetchOpsClearanceList,
  fetchOpsClearanceDetail,
  fetchOpsClearancesBySchedule,
  createOpsClearance,
  updateOpsClearance,
  deleteOpsClearance,
} from "@/services/ops-clearance";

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

describe("opsClearanceKeys", () => {
  test("계층 구조", () => {
    expect(opsClearanceKeys.all).toEqual(["ops-clearance"]);
    expect(opsClearanceKeys.list({ keyword: "OPS" })).toEqual([
      "ops-clearance",
      "list",
      { keyword: "OPS" },
    ]);
    expect(opsClearanceKeys.detail("OPS-2026-0001")).toEqual([
      "ops-clearance",
      "detail",
      "OPS-2026-0001",
    ]);
    expect(opsClearanceKeys.bySchedule("s1")).toEqual([
      "ops-clearance",
      "by-schedule",
      "s1",
    ]);
  });
});

describe("fetchOpsClearanceList", () => {
  test("GET /api/v1/ops-clearances, keyword 쿼리 전달", async () => {
    getMock.mockResolvedValue([]);
    await fetchOpsClearanceList({ keyword: "OPS" });
    expect(getMock).toHaveBeenCalledWith("/api/v1/ops-clearances", {
      query: { keyword: "OPS" },
    });
  });
});

describe("fetchOpsClearanceDetail", () => {
  test("PK=clearanceNo(자연키) 로 조회 — scheduleId 아님", async () => {
    getMock.mockResolvedValue({ clearanceNo: "OPS-2026-0001" });
    await fetchOpsClearanceDetail("OPS-2026-0001");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/ops-clearances/OPS-2026-0001"
    );
  });
});

describe("fetchOpsClearancesBySchedule", () => {
  test("GET /api/v1/ops-clearances/by-schedule/{scheduleId}", async () => {
    getMock.mockResolvedValue([]);
    await fetchOpsClearancesBySchedule("s1");
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/ops-clearances/by-schedule/s1"
    );
  });
});

describe("create/update/delete", () => {
  test("createOpsClearance — POST body 에 clearanceNo 포함", async () => {
    postMock.mockResolvedValue({ clearanceNo: "OPS-2026-0001" });
    await createOpsClearance({
      clearanceNo: "OPS-2026-0001",
      scheduleId: "s1",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/ops-clearances", {
      clearanceNo: "OPS-2026-0001",
      scheduleId: "s1",
    });
  });

  test("updateOpsClearance — PUT /{clearanceNo}", async () => {
    putMock.mockResolvedValue({ clearanceNo: "OPS-2026-0001" });
    await updateOpsClearance("OPS-2026-0001", {
      clearanceNo: "OPS-2026-0001",
      status: "ACTIVE",
    });
    expect(putMock).toHaveBeenCalledWith(
      "/api/v1/ops-clearances/OPS-2026-0001",
      { clearanceNo: "OPS-2026-0001", status: "ACTIVE" }
    );
  });

  test("deleteOpsClearance — DELETE /{clearanceNo}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await deleteOpsClearance("OPS-2026-0001");
    expect(deleteApiMock).toHaveBeenCalledWith(
      "/api/v1/ops-clearances/OPS-2026-0001"
    );
  });
});
