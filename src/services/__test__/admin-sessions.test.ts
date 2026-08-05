import {
  adminSessionKeys,
  fetchActiveSessions,
  forceLogoutSession,
} from "@/services/admin-sessions";

const getMock = jest.fn();
const deleteApiMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    delete: (...args: unknown[]) => deleteApiMock(...args),
  },
}));

beforeEach(() => {
  getMock.mockReset();
  deleteApiMock.mockReset();
});

describe("adminSessionKeys", () => {
  test("계층 구조", () => {
    expect(adminSessionKeys.all).toEqual(["admin-sessions"]);
    expect(adminSessionKeys.list()).toEqual(["admin-sessions", "list"]);
  });
});

describe("fetchActiveSessions", () => {
  test("GET /api/v1/admin/sessions 호출, 배열 그대로 반환", async () => {
    const sessions = [
      { sessionId: "s1", userId: "pilot01", roles: ["OPERATOR"] },
    ];
    getMock.mockResolvedValue(sessions);
    const r = await fetchActiveSessions();
    expect(getMock).toHaveBeenCalledWith("/api/v1/admin/sessions");
    expect(r).toEqual(sessions);
  });

  test("배열이 아닌 응답(null/객체)이면 빈 배열로 방어", async () => {
    getMock.mockResolvedValue(null);
    expect(await fetchActiveSessions()).toEqual([]);

    getMock.mockResolvedValue({ content: [] });
    expect(await fetchActiveSessions()).toEqual([]);
  });
});

describe("forceLogoutSession", () => {
  test("DELETE /api/v1/admin/sessions/{sessionId}", async () => {
    deleteApiMock.mockResolvedValue(undefined);
    await forceLogoutSession("s1");
    expect(deleteApiMock).toHaveBeenCalledWith("/api/v1/admin/sessions/s1");
  });
});
