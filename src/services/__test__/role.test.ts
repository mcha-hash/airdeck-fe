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
    expect(roleKeys.detail("u1")).toEqual(["role", "detail", "u1"]);
  });
});

describe("role service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("fetchRoleList: GET /api/v1/user-roles, 배열 반환", async () => {
    getMock.mockResolvedValue([{ id: "1", userId: "u1" }]);

    const result = await fetchRoleList();

    expect(getMock).toHaveBeenCalledWith("/api/v1/user-roles");
    expect(result[0].userId).toBe("u1");
  });

  test("fetchRoleDetail: GET /api/v1/user-roles/{userId} — userId 기반 경로", async () => {
    getMock.mockResolvedValue({ id: "1", userId: "u2" });
    const result = await fetchRoleDetail("u2");
    expect(getMock).toHaveBeenCalledWith("/api/v1/user-roles/u2");
    expect(result.userId).toBe("u2");
  });

  test("createRole: POST 본문 전달", async () => {
    postMock.mockResolvedValue({ id: "new", userId: "u3" });
    await createRole({ userId: "u3", displayName: "Pilot", permissionLevel: 3 });
    expect(postMock).toHaveBeenCalledWith("/api/v1/user-roles", {
      userId: "u3",
      displayName: "Pilot",
      permissionLevel: 3,
    });
  });

  test("updateRole: PUT /api/v1/user-roles/{userId} — userId 기반 경로", async () => {
    putMock.mockResolvedValue({ id: "1", userId: "u1", displayName: "Administrator" });
    await updateRole("u1", { userId: "u1", displayName: "Administrator" });
    expect(putMock).toHaveBeenCalledWith("/api/v1/user-roles/u1", {
      userId: "u1",
      displayName: "Administrator",
    });
  });

  test("deleteRole: DELETE /api/v1/user-roles/{userId} — userId 기반 경로", async () => {
    deleteMock.mockResolvedValue(undefined);
    await deleteRole("u2");
    expect(deleteMock).toHaveBeenCalledWith("/api/v1/user-roles/u2");
  });
});
