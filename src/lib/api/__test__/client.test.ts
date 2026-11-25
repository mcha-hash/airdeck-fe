// api client 단위 테스트 — HttpOnly Cookie 기반 (credentials: 'include')
import { request } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";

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
    // jsdom 쿠키 클리어 — `document.cookie = ""` 은 삭제가 아니므로 expires 과거로 지정
    document.cookie =
      "XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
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

  test("모든 요청은 credentials: 'include' 로 호출된다 (HttpOnly Cookie 전송)", async () => {
    const fetchMock = mockFetchOnce(200, { ok: true });

    await request("/api/v1/ping");

    const [, init] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe("include");
  });

  test("Authorization 헤더는 자동 주입되지 않는다 (Bearer 토큰 폐기)", async () => {
    const fetchMock = mockFetchOnce(200, { id: 1 });

    await request("/api/v1/aircraft/1");

    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBeNull();
  });

  test("XSRF-TOKEN 쿠키가 있으면 X-XSRF-TOKEN 헤더로 복사한다 (Double Submit CSRF)", async () => {
    document.cookie = "XSRF-TOKEN=abc-123";
    const fetchMock = mockFetchOnce(200, {});

    await request("/api/v1/ping");

    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Headers;
    expect(headers.get("X-XSRF-TOKEN")).toBe("abc-123");
  });

  test("XSRF-TOKEN 쿠키가 없으면 X-XSRF-TOKEN 헤더는 없다 (CSRF off 시 무해)", async () => {
    const fetchMock = mockFetchOnce(200, {});

    await request("/api/v1/ping");

    const [, init] = fetchMock.mock.calls[0];
    const headers = init.headers as Headers;
    expect(headers.get("X-XSRF-TOKEN")).toBeNull();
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

  test("401 → refresh 성공하면 원요청 재시도하여 결과 반환", async () => {
    let callCount = 0;
    global.fetch = jest.fn().mockImplementation(async (url: string) => {
      callCount++;
      if (String(url).includes("/auth/refresh")) {
        return {
          status: 200,
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({}),
          text: async () => "{}",
        };
      }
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
  });

  test("401 + refresh 실패 → ApiError(401) throw (redirect 는 window.location.replace 로 위임)", async () => {
    let calls = 0;
    global.fetch = jest.fn().mockImplementation(async (url: string) => {
      calls++;
      if (String(url).includes("/auth/refresh")) {
        return {
          status: 401,
          ok: false,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({}),
          text: async () => "",
        };
      }
      return {
        status: 401,
        ok: false,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "unauthorized" }),
        text: async () => "unauthorized",
      };
    }) as unknown as typeof fetch;

    await expect(request("/api/v1/aircraft")).rejects.toBeInstanceOf(ApiError);
    expect(calls).toBeGreaterThanOrEqual(2); // 원요청 + refresh
  });

  test("auth 엔드포인트(/api/v1/auth/*) 401 은 refresh/redirect 대상 외", async () => {
    const fetchMock = mockFetchOnce(401, { message: "bad credentials" });

    await expect(
      request("/api/v1/auth/login", { method: "POST" })
    ).rejects.toMatchObject({
      status: 401,
    });
    // refresh 가 호출되지 않아야 함 — 원요청 1회뿐
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("쿼리 파라미터를 URL 에 붙인다", async () => {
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

  describe("403 대체 문구", () => {
    afterEach(() => {
      localStorage.removeItem("lang");
    });

    test("body 가 없으면 권한 안내 문구로 대체 (ko)", async () => {
      localStorage.setItem("lang", "ko");
      mockFetchOnce(403, {});

      await expect(
        request("/api/v1/aircraft", { method: "POST" })
      ).rejects.toMatchObject({
        status: 403,
        message: "이 작업을 수행할 권한이 없습니다. 관리자에게 문의해 주세요.",
      });
    });

    test("body 가 없으면 권한 안내 문구로 대체 (en)", async () => {
      localStorage.setItem("lang", "en");
      mockFetchOnce(403, {});

      await expect(
        request("/api/v1/aircraft", { method: "POST" })
      ).rejects.toMatchObject({
        status: 403,
        message:
          "You don't have permission to perform this action. Please contact your administrator.",
      });
    });

    test("body 가 없으면 권한 안내 문구로 대체 (ja)", async () => {
      localStorage.setItem("lang", "ja");
      mockFetchOnce(403, {});

      await expect(
        request("/api/v1/aircraft", { method: "POST" })
      ).rejects.toMatchObject({
        status: 403,
        message: "この操作を行う権限がありません。管理者にお問い合わせください。",
      });
    });

    test("HTML 응답도 마크업 대신 권한 안내 문구", async () => {
      localStorage.setItem("lang", "ko");
      mockFetchOnce(403, "<html><body>Forbidden</body></html>", "text/html");

      await expect(
        request("/api/v1/aircraft", { method: "POST" })
      ).rejects.toMatchObject({
        status: 403,
        message: "이 작업을 수행할 권한이 없습니다. 관리자에게 문의해 주세요.",
      });
    });

    test("BE 가 사유를 주면 그쪽이 우선 (대체 문구로 덮이지 않음)", async () => {
      localStorage.setItem("lang", "ko");
      mockFetchOnce(403, { message: "계정이 비활성 상태입니다." });

      await expect(
        request("/api/v1/aircraft", { method: "POST" })
      ).rejects.toMatchObject({
        status: 403,
        message: "계정이 비활성 상태입니다.",
      });
    });

    test("403 외 status 는 기존 형식 유지", async () => {
      localStorage.setItem("lang", "ko");
      mockFetchOnce(404, {});

      await expect(
        request("/api/v1/aircraft", { method: "POST" })
      ).rejects.toMatchObject({ status: 404, message: "요청 실패 (404)" });
    });
  });
});
