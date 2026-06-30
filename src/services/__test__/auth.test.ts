// auth 서비스 단위 테스트 — HttpOnly Cookie 기반 (JS 토큰 저장 없음)
import { login, refresh, logout, fetchMe } from "@/services/auth";
import { getSessionExpiresAt } from "@/lib/auth/token-expiry";

// apiClient mock
const apiPostMock = jest.fn();
const apiGetMock = jest.fn();
const apiPutMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    post: (...args: unknown[]) => apiPostMock(...args),
    get: (...args: unknown[]) => apiGetMock(...args),
    put: (...args: unknown[]) => apiPutMock(...args),
  },
}));

describe("auth API 함수 (Cookie 기반)", () => {
  beforeEach(() => {
    apiPostMock.mockReset();
    apiGetMock.mockReset();
    apiPutMock.mockReset();
    window.localStorage.clear();
  });

  test("login: POST /auth/login 호출 + skipErrorToast 옵션. 응답 body 토큰은 저장하지 않음", async () => {
    apiPostMock.mockResolvedValue({
      access_token: "acc",
      refresh_token: "ref",
      expires_in: 3600,
      token_type: "Bearer",
    });

    await login({ loginId: "admin", password: "1234" });

    expect(apiPostMock).toHaveBeenCalledWith(
      "/api/v1/auth/login",
      { loginId: "admin", password: "1234" },
      { skipErrorToast: true }
    );
  });

  test("login: 응답의 expires_in 으로 세션 만료 시각을 갱신한다", async () => {
    const now = 1_700_000_000_000;
    jest.spyOn(Date, "now").mockReturnValue(now);
    apiPostMock.mockResolvedValue({ expires_in: 1800 });

    await login({ loginId: "admin", password: "1234" });

    expect(getSessionExpiresAt()).toBe(now + 1800 * 1000);
  });

  test("refresh: POST /auth/refresh 를 body 없이 호출 (쿠키만)", async () => {
    apiPostMock.mockResolvedValue(undefined);

    await refresh();

    expect(apiPostMock).toHaveBeenCalledWith("/api/v1/auth/refresh", undefined, { skipErrorToast: true });
  });

  test("refresh: 응답의 expires_in 으로 세션 만료 시각을 갱신한다", async () => {
    const now = 1_700_000_000_000;
    jest.spyOn(Date, "now").mockReturnValue(now);
    apiPostMock.mockResolvedValue({ expires_in: 600 });

    await refresh();

    expect(getSessionExpiresAt()).toBe(now + 600 * 1000);
  });

  test("logout: POST /auth/logout 를 body 없이 호출 (쿠키는 BE 가 제거)", async () => {
    apiPostMock.mockResolvedValue(undefined);

    await logout();

    expect(apiPostMock).toHaveBeenCalledWith("/api/v1/auth/logout", undefined);
  });

  test("logout: API 실패해도 throw 하지 않는다 (네트워크 오류 무시)", async () => {
    apiPostMock.mockRejectedValue(new Error("network error"));

    await expect(logout()).resolves.toBeUndefined();
  });

  test("logout: 세션 만료 시각을 정리한다 (API 실패 여부와 무관)", async () => {
    window.localStorage.setItem("airdeck.session.expires_at", "9999999999999");
    apiPostMock.mockRejectedValue(new Error("network error"));

    await logout();

    expect(getSessionExpiresAt()).toBeNull();
  });

  test("fetchMe: GET /auth/me 호출", async () => {
    const me = { keycloakUserId: "uid1", loginId: "admin", fullName: "홍길동" };
    apiGetMock.mockResolvedValue(me);

    const result = await fetchMe();

    expect(apiGetMock).toHaveBeenCalledWith("/api/v1/auth/me", {
      skipErrorToast: true,
    });
    expect(result).toEqual(me);
  });
});
