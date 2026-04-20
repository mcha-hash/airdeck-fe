import { request } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";

const ensureFreshTokenMock = jest.fn();
const loginMock = jest.fn();
const getTokenMock = jest.fn();

jest.mock("@/lib/keycloak", () => ({
  ensureFreshToken: (...args: unknown[]) => ensureFreshTokenMock(...args),
  getToken: (...args: unknown[]) => getTokenMock(...args),
  login: (...args: unknown[]) => loginMock(...args),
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
    ensureFreshTokenMock.mockReset();
    loginMock.mockReset();
    getTokenMock.mockReset();
    ensureFreshTokenMock.mockResolvedValue("fresh-token");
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
    expect(headers.get("Authorization")).toBe("Bearer fresh-token");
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

  test("401 응답 시 keycloak.login 으로 재인증을 호출한다", async () => {
    mockFetchOnce(401, { message: "unauthorized" });
    loginMock.mockResolvedValue(undefined);

    await expect(request("/api/v1/aircraft")).rejects.toBeInstanceOf(ApiError);
    expect(loginMock).toHaveBeenCalledTimes(1);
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
