// auth 서비스 단위 테스트
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  login,
  refresh,
  logout,
  fetchMe,
} from "@/services/auth";
import type { TokenResponse } from "@/services/auth";

// apiClient mock
const apiPostMock = jest.fn();
const apiGetMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    post: (...args: unknown[]) => apiPostMock(...args),
    get: (...args: unknown[]) => apiGetMock(...args),
    put: jest.fn(),
  },
}));

// localStorage mock (JSDOM 기본 제공이나 명시적 초기화)
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();
Object.defineProperty(window, "localStorage", { value: localStorageMock });

const SAMPLE_TOKENS: TokenResponse = {
  access_token: "acc-token",
  refresh_token: "ref-token",
  expires_in: 3600,
  token_type: "Bearer",
};

describe("토큰 저장소", () => {
  beforeEach(() => localStorageMock.clear());

  test("setTokens 후 getAccessToken/getRefreshToken 반환", () => {
    setTokens(SAMPLE_TOKENS);
    expect(getAccessToken()).toBe("acc-token");
    expect(getRefreshToken()).toBe("ref-token");
  });

  test("clearTokens 후 null 반환", () => {
    setTokens(SAMPLE_TOKENS);
    clearTokens();
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });
});

describe("auth API 함수", () => {
  beforeEach(() => {
    localStorageMock.clear();
    apiPostMock.mockReset();
    apiGetMock.mockReset();
  });

  test("login: POST /auth/login 호출 + setTokens 검증", async () => {
    apiPostMock.mockResolvedValue(SAMPLE_TOKENS);

    const result = await login({ loginId: "admin", password: "1234" });

    expect(apiPostMock).toHaveBeenCalledWith(
      "/api/v1/auth/login",
      { loginId: "admin", password: "1234" },
      { skipAuth: true, skipErrorToast: true }
    );
    expect(result).toEqual(SAMPLE_TOKENS);
    // 토큰이 저장되었는지 확인
    expect(getAccessToken()).toBe("acc-token");
  });

  test("refresh: refreshToken 없으면 throw", async () => {
    await expect(refresh()).rejects.toThrow("저장된 refresh token 이 없습니다.");
    expect(apiPostMock).not.toHaveBeenCalled();
  });

  test("refresh: refreshToken 있으면 POST /auth/refresh + setTokens", async () => {
    setTokens(SAMPLE_TOKENS); // refresh_token 미리 저장
    const newTokens: TokenResponse = { ...SAMPLE_TOKENS, access_token: "new-acc" };
    apiPostMock.mockResolvedValue(newTokens);

    const result = await refresh();

    expect(apiPostMock).toHaveBeenCalledWith(
      "/api/v1/auth/refresh",
      { refreshToken: "ref-token" },
      { skipAuth: true }
    );
    expect(result.access_token).toBe("new-acc");
    expect(getAccessToken()).toBe("new-acc");
  });

  test("logout: POST /auth/logout 호출 + clearTokens (성공 경우)", async () => {
    setTokens(SAMPLE_TOKENS);
    apiPostMock.mockResolvedValue(undefined);

    await logout();

    expect(apiPostMock).toHaveBeenCalledWith(
      "/api/v1/auth/logout",
      { refreshToken: "ref-token" },
      { skipAuth: true }
    );
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  test("logout: API 실패해도 clearTokens 호출됨", async () => {
    setTokens(SAMPLE_TOKENS);
    apiPostMock.mockRejectedValue(new Error("network error"));

    // logout 은 finally 에서 clearTokens 하므로 에러를 throw 하지 않음
    await expect(logout()).resolves.toBeUndefined();
    expect(getAccessToken()).toBeNull();
  });

  test("fetchMe: GET /auth/me 호출", async () => {
    const me = { keycloakUserId: "uid1", loginId: "admin", fullName: "홍길동" };
    apiGetMock.mockResolvedValue(me);

    const result = await fetchMe();

    expect(apiGetMock).toHaveBeenCalledWith("/api/v1/auth/me");
    expect(result).toEqual(me);
  });
});
