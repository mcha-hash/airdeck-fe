// api client 단위 테스트 — token-storage mock 기반
import { request } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";

// @/lib/auth/token-storage mock
const getAccessTokenMock = jest.fn<string | null, []>();
const getRefreshTokenMock = jest.fn<string | null, []>();
const setTokensMock = jest.fn();
const clearTokensMock = jest.fn();

jest.mock("@/lib/auth/token-storage", () => ({
  getAccessToken: () => getAccessTokenMock(),
  getRefreshToken: () => getRefreshTokenMock(),
  setTokens: (...args: unknown[]) => setTokensMock(...args),
  clearTokens: () => clearTokensMock(),
}));

jest.mock("sonner", () => ({
  toast: {
    error: jest.fn(),
  },
}));


describe("api client", () => {
  const originalFetch = global.fetch;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_API_BASE_URL: "http://api.test",
    };
    getAccessTokenMock.mockReset();
    getRefreshTokenMock.mockReset();
    setTokensMock.mockReset();
    clearTokensMock.mockReset();
    // 기본: access token 있음
    getAccessTokenMock.mockReturnValue("current-token");
    getRefreshTokenMock.mockReturnValue(null);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = originalEnv;
  });

  const mockFetchOnce = (
    status: number,
    body: unknown,
    contentType = "application/json"
  ) => {
    const fetchMock = jest.fn().mockResolvedValue({
      status,
      ok: status >= 200 && status < 300,
      headers: new Headers({ "content-type": contentType }),
      json: async () => body,
      text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  };

  test("요청 시 Authorization: Bearer 헤더를 자동 부착한다", async () => {
    const fetchMock = mockFetchOnce(200, { id: 1 });

    await request<{ id: number }>("/api/v1/aircraft/1");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer current-token");
  });

  test("응답 JSON 을 그대로 반환한다", async () => {
    mockFetchOnce(200, { id: 42, name: "demo" });

    const result = await request<{ id: number; name: string }>(
      "/api/v1/aircraft/42"
    );

    expect(result).toEqual({ id: 42, name: "demo" });
  });

  test("배열 응답도 그대로 반환한다", async () => {
    mockFetchOnce(200, [{ id: 1 }, { id: 2 }]);

    const result = await request<{ id: number }[]>("/api/v1/aircraft");

    expect(result).toHaveLength(2);
    expect(result[0].id).toBe(1);
  });

  test("401 응답 + refreshToken 없으면 clearTokens 호출 + ApiError(401) throw", async () => {
    mockFetchOnce(401, { message: "unauthorized" });
    getRefreshTokenMock.mockReturnValue(null);

    await expect(request("/api/v1/aircraft")).rejects.toBeInstanceOf(ApiError);
    expect(clearTokensMock).toHaveBeenCalled();
  });

  test("401 응답 + refreshToken 있으면 refresh 후 재시도, 성공 시 결과 반환", async () => {
    const newTokens = {
      access_token: "new-token",
      refresh_token: "new-ref",
      expires_in: 3600,
      token_type: "Bearer",
    };
    getRefreshTokenMock.mockReturnValue("ref-token");

    let callCount = 0;
    global.fetch = jest.fn().mockImplementation(async (url: string) => {
      callCount++;
      // /auth/refresh 요청
      if (String(url).includes("/auth/refresh")) {
        return {
          status: 200,
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => newTokens,
          text: async () => JSON.stringify(newTokens),
        };
      }
      // 최초 요청은 401, 재시도는 200
      if (callCount === 1) {
        return {
          status: 401,
          ok: false,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ message: "unauthorized" }),
          text: async () => "unauthorized",
        };
      }
      return {
        status: 200,
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ id: 99 }),
        text: async () => '{"id":99}',
      };
    }) as unknown as typeof fetch;

    const result = await request<{ id: number }>("/api/v1/aircraft/99");
    expect(result).toEqual({ id: 99 });
    expect(setTokensMock).toHaveBeenCalledWith(newTokens);
  });

  test("쿼리 파라미터를 URL에 붙인다", async () => {
    const fetchMock = mockFetchOnce(200, []);

    await request("/api/v1/aircraft", {
      method: "GET",
      query: { keyword: "H1", status: "AVAILABLE" },
    });

    const [url] = fetchMock.mock.calls[0];
    expect(url).toContain("keyword=H1");
    expect(url).toContain("status=AVAILABLE");
  });

  test("에러 응답 시 ApiError 를 throw 하고 message 추출", async () => {
    mockFetchOnce(400, { message: "유효성 검증 실패" });

    await expect(
      request("/api/v1/aircraft", { method: "POST" })
    ).rejects.toMatchObject({
      status: 400,
      message: "유효성 검증 실패",
    });
  });
});
