import {
  roleKeys,
  fetchRoleList,
  fetchRoleDetail,
  createRole,
  updateRole,
  deleteRole,
} from "@/services/role";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

describe("roleKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(roleKeys.all).toEqual(["role"]);
    expect(roleKeys.lists()).toEqual(["role", "list"]);
    expect(roleKeys.list()).toEqual(["role", "list"]);
    expect(roleKeys.details()).toEqual(["role", "detail"]);
    expect(roleKeys.detail("admin")).toEqual(["role", "detail", "admin"]);
  });
});

describe("role service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("fetchRoleList: GET /api/v1/roles, 배열 반환", async () => {
    getMock.mockResolvedValue([{ id: "1", name: "admin" }]);

    const result = await fetchRoleList();

    expect(getMock).toHaveBeenCalledWith("/api/v1/roles");
    expect(result[0].name).toBe("admin");
  });

  test("fetchRoleDetail: GET /api/v1/roles/{name} — name 기반 경로", async () => {
    getMock.mockResolvedValue({ id: "1", name: "dispatcher" });
    const result = await fetchRoleDetail("dispatcher");
    expect(getMock).toHaveBeenCalledWith("/api/v1/roles/dispatcher");
    expect(result.name).toBe("dispatcher");
  });

  test("createRole: POST 본문 전달", async () => {
    postMock.mockResolvedValue({ id: "new", name: "pilot" });
    await createRole({ name: "pilot", displayName: "Pilot", permissionLevel: 3 });
    expect(postMock).toHaveBeenCalledWith("/api/v1/roles", {
      name: "pilot",
      displayName: "Pilot",
      permissionLevel: 3,
    });
  });

  test("updateRole: PUT /api/v1/roles/{name} — name 기반 경로", async () => {
    putMock.mockResolvedValue({ id: "1", name: "admin", displayName: "Administrator" });
    await updateRole("admin", { name: "admin", displayName: "Administrator" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/roles/admin", {
      name: "admin",
      displayName: "Administrator",
    });
  });

  test("deleteRole: DELETE /api/v1/roles/{name} — name 기반 경로", async () => {
    deleteMock.mockResolvedValue(undefined);
    await deleteRole("dispatcher");
    expect(deleteMock).toHaveBeenCalledWith("/api/v1/roles/dispatcher");
  });
});
