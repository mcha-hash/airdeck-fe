import {
  userKeys,
  fetchUserList,
  fetchUserDetail,
  createUser,
  updateUser,
  deleteUser,
  resetUserPassword,
} from "@/services/user";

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

describe("userKeys (key factory)", () => {
  test("계층 구조가 일관된다", () => {
    expect(userKeys.all).toEqual(["user"]);
    expect(userKeys.lists()).toEqual(["user", "list"]);
    expect(userKeys.list()).toEqual(["user", "list"]);
    expect(userKeys.details()).toEqual(["user", "detail"]);
    expect(userKeys.detail("abc")).toEqual(["user", "detail", "abc"]);
  });
});

describe("user service functions", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("fetchUserList: GET /api/v1/users, 배열 반환", async () => {
    getMock.mockResolvedValue([{ id: "1", userId: "testuser" }]);

    const result = await fetchUserList();

    expect(getMock).toHaveBeenCalledWith("/api/v1/users");
    expect(result[0].userId).toBe("testuser");
  });

  test("fetchUserDetail: GET /api/v1/users/{id}", async () => {
    getMock.mockResolvedValue({ id: "42", userId: "admin" });
    const result = await fetchUserDetail("42");
    expect(getMock).toHaveBeenCalledWith("/api/v1/users/42");
    expect(result.id).toBe("42");
  });

  test("createUser: POST 본문 전달", async () => {
    postMock.mockResolvedValue({ id: "new", userId: "newuser" });
    await createUser({
      userId: "newuser",
      password: "secret123",
      email: "newuser@example.com",
    });
    expect(postMock).toHaveBeenCalledWith("/api/v1/users", {
      userId: "newuser",
      password: "secret123",
      email: "newuser@example.com",
    });
  });

  test("updateUser: PUT /api/v1/users/{id}", async () => {
    putMock.mockResolvedValue({ id: "42", fullName: "Updated Name" });
    await updateUser("42", {
      fullName: "Updated Name",
      email: "updated@example.com",
    });
    expect(putMock).toHaveBeenCalledWith("/api/v1/users/42", {
      fullName: "Updated Name",
      email: "updated@example.com",
    });
  });

  test("deleteUser: DELETE /api/v1/users/{id}", async () => {
    deleteMock.mockResolvedValue(undefined);
    await deleteUser("42");
    expect(deleteMock).toHaveBeenCalledWith("/api/v1/users/42");
  });

  test("resetUserPassword: PUT /api/v1/users/{id}/password", async () => {
    putMock.mockResolvedValue(undefined);
    await resetUserPassword("42", { password: "newpass", temporary: false });
    expect(putMock).toHaveBeenCalledWith("/api/v1/users/42/password", {
      password: "newpass",
      temporary: false,
    });
  });
});
