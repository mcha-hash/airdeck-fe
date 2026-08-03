import { toast } from "sonner";
import { ApiError } from "@/lib/api/types";
import { setSessionExpiresAt } from "@/lib/auth/token-expiry";

type Query = Record<string, string | number | boolean | null | undefined>;

export interface ApiRequestInit extends Omit<RequestInit, "body"> {
  query?: Query;
  body?: unknown;
  /** 자동 `toast.error` 호출을 억제. 호출부에서 도메인 맥락의 메시지를 직접 표시할 때 사용. */
  skipErrorToast?: boolean;
  /** 내부용: refresh 후 재시도 여부 플래그 (무한 루프 방지) */
  _retry?: boolean;
}

function getBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL 환경변수가 설정되지 않았습니다.");
  }
  return base.replace(/\/$/, "");
}

function buildUrl(path: string, query?: Query): string {
  const base = getBaseUrl();
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${suffix}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined) continue;
      url.searchParams.append(key, String(value));
    }
  }
  return url.toString();
}

/**
 * Double Submit CSRF 헤더 주입.
 * BE 가 `XSRF-TOKEN` 쿠키(HttpOnly=false)를 내려줄 때 자동으로 `X-XSRF-TOKEN` 헤더로 복사.
 * 현재 BE 는 `auth_csrf_enabled=false` 로 CSRF off — 쿠키가 없으면 헤더도 비워 자연히 무해.
 * on 전환 시 코드 변경 없이 즉시 동작.
 */
function attachCsrfHeader(headers: Headers): void {
  if (typeof document === "undefined") return;
  const xsrf = document.cookie
    .split("; ")
    .find((c) => c.startsWith("XSRF-TOKEN="))
    ?.split("=")[1];
  if (xsrf) headers.set("X-XSRF-TOKEN", decodeURIComponent(xsrf));
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }
  return response.text();
}

/** 현재 UI 언어. client.ts 는 React 컨텍스트 밖이라 localStorage 직접 조회. SSR/미설정 시 "en". */
function currentLang(): "ko" | "en" {
  if (typeof localStorage === "undefined") return "en";
  return localStorage.getItem("lang") === "ko" ? "ko" : "en";
}

/**
 * 502/503/504: BE 가 아닌 앞단 프록시(Cloudflare 등)가 HTML 에러 페이지를 반환하는 게이트웨이 장애.
 * raw HTML 을 toast 에 그대로 노출하지 않도록 친화 메시지로 대체한다.
 */
function isGatewayError(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

function gatewayErrorMessage(): string {
  return currentLang() === "ko"
    ? "서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요."
    : "Unable to reach the server. Please try again shortly.";
}

/**
 * BE 가 사유를 주지 않았을 때의 status 별 대체 문구.
 * 403 은 권한 부족이 대부분이라 코드 대신 사람이 읽을 수 있는 문구를 낸다.
 * 다만 BE body 가 있으면 그쪽이 우선이므로(extractErrorMessage 의 body 파싱이 먼저다),
 * BE 가 구체적 사유를 주는 경우까지 이 문구로 덮이지는 않는다.
 * 주의: BE 가 CSRF 를 켜면(현재 auth_csrf_enabled=false) Spring Security 의 CSRF 거부도
 * 403 + 빈 body 로 와서 여기에 걸린다. CSRF on 전환 시 이 분기를 재검토할 것.
 */
function fallbackErrorMessage(status: number): string {
  const ko = currentLang() === "ko";
  if (status === 403) {
    return ko
      ? "이 작업을 수행할 권한이 없습니다. 관리자에게 문의해 주세요."
      : "You don't have permission to perform this action. Please contact your administrator.";
  }
  return ko ? `요청 실패 (${status})` : `Request failed (${status})`;
}

function extractErrorMessage(parsed: unknown, status: number): string {
  if (isGatewayError(status)) return gatewayErrorMessage();
  if (typeof parsed === "string" && parsed.length > 0) {
    // 비-JSON HTML 응답(프록시/서버 에러 페이지)은 마크업을 그대로 노출하지 않음.
    if (parsed.trimStart().startsWith("<")) return fallbackErrorMessage(status);
    return parsed;
  }
  if (parsed && typeof parsed === "object") {
    const body = parsed as Record<string, unknown>;
    if (typeof body.message === "string") return body.message;
    if (typeof body.error === "string") return body.error;
    // BE 공통 에러 래퍼: { error: { code, message, details } }
    if (body.error && typeof body.error === "object") {
      const inner = body.error as Record<string, unknown>;
      if (typeof inner.message === "string") return inner.message;
      if (typeof inner.code === "string") return inner.code;
    }
  }
  return fallbackErrorMessage(status);
}

/**
 * HttpOnly refresh 쿠키로 access token 갱신.
 * body 없이 `credentials: "include"` 로만 호출 — JS 가 refresh token 을 보유하지 않는 HttpOnly 취지 유지.
 */
async function refreshAccessToken(): Promise<boolean> {
  try {
    const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
    const headers = new Headers();
    attachCsrfHeader(headers);
    const res = await fetch(`${base.replace(/\/$/, "")}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers,
    });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as
      | { expires_in?: number }
      | null;
    if (body?.expires_in) setSessionExpiresAt(body.expires_in);
    return true;
  } catch {
    return false;
  }
}

/** 로그인 페이지로 이동. `replace` 로 뒤로가기 기록을 남기지 않음 (테스트에서 spy 가능). */
export function redirectToLogin(): void {
  if (typeof window !== "undefined") {
    window.location.replace("/login");
  }
}

export async function request<T>(
  path: string,
  init: ApiRequestInit = {}
): Promise<T> {
  const {
    query,
    body,
    skipErrorToast = false,
    _retry = false,
    headers: initHeaders,
    ...rest
  } = init;
  const headers = new Headers(initHeaders);

  attachCsrfHeader(headers);

  let fetchBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      fetchBody = body;
    } else {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      fetchBody = typeof body === "string" ? body : JSON.stringify(body);
    }
  }

  const response = await fetch(buildUrl(path, query), {
    ...rest,
    credentials: "include",
    headers,
    body: fetchBody,
  });

  // 401 처리: refresh 쿠키로 갱신 시도 → 실패 시 로그인 이동.
  // auth 엔드포인트(`/api/v1/auth/*`) 자체의 401 은 refresh/redirect 대상 제외 (무한 루프·로그인 폼 에러 덮어쓰기 방지).
  const isAuthPath = /^\/?api\/v1\/auth\//.test(path);
  if (response.status === 401 && !isAuthPath) {
    if (!_retry) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return request<T>(path, { ...init, _retry: true });
      }
    }
    redirectToLogin();
    throw new ApiError(401, "인증이 필요합니다.", null);
  }

  const parsed = await parseBody(response);

  if (!response.ok) {
    const message = extractErrorMessage(parsed, response.status);
    if (!skipErrorToast) toast.error(message);
    throw new ApiError(response.status, message, parsed);
  }

  return parsed as T;
}

/**
 * Blob 전용 요청 함수. `request<T>` 와 401 refresh 흐름을 공유하되,
 * parseBody (JSON/text) 대신 `response.blob()` 으로 읽어 반환.
 * @param path  API 경로 (쿼리스트링 제외 — query 옵션으로 전달)
 * @param init  ApiRequestInit + AbortSignal (호출부 AbortController.signal 전달)
 */
async function requestBlob(
  path: string,
  init?: ApiRequestInit & { signal?: AbortSignal },
  _retry = false
): Promise<Blob> {
  const {
    query,
    body,
    method = "GET",
    skipErrorToast = false,
    headers: initHeaders,
    signal,
    // _retry 는 fetch RequestInit 에 불필요 — 추출해 제외.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _retry: _retryFlag,
    ...restFetchInit
  } = init ?? {};

  const headers = new Headers(initHeaders);
  attachCsrfHeader(headers);

  // JSON body(POST /pdf 등) 직렬화 — request<T> 와 동일 규칙.
  let fetchBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      fetchBody = body;
    } else {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      fetchBody = typeof body === "string" ? body : JSON.stringify(body);
    }
  }

  const response = await fetch(buildUrl(path, query), {
    ...restFetchInit,
    method,
    credentials: "include",
    headers,
    signal,
    body: fetchBody,
  });

  // 401: refresh 시도 → 실패 시 로그인 이동 (request<T> 와 동일 정책).
  const isAuthPath = /^\/?api\/v1\/auth\//.test(path);
  if (response.status === 401 && !isAuthPath) {
    if (!_retry) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return requestBlob(path, init, true);
      }
    }
    redirectToLogin();
    throw new ApiError(401, "인증이 필요합니다.", null);
  }

  if (!response.ok) {
    // Blob 응답은 body 를 파싱하지 않으므로 곧바로 대체 문구를 쓴다. documentation
    // 상세 패널 12종이 이 message 를 인라인 에러로 그대로 렌더하므로 문구를 통일한다.
    const message = isGatewayError(response.status)
      ? gatewayErrorMessage()
      : fallbackErrorMessage(response.status);
    if (!skipErrorToast) toast.error(message);
    throw new ApiError(response.status, message, null);
  }

  return response.blob();
}

export const apiClient = {
  get: <T>(path: string, init?: ApiRequestInit) =>
    request<T>(path, { ...init, method: "GET" }),
  post: <T>(path: string, body?: unknown, init?: ApiRequestInit) =>
    request<T>(path, { ...init, method: "POST", body }),
  put: <T>(path: string, body?: unknown, init?: ApiRequestInit) =>
    request<T>(path, { ...init, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, init?: ApiRequestInit) =>
    request<T>(path, { ...init, method: "PATCH", body }),
  delete: <T>(path: string, init?: ApiRequestInit) =>
    request<T>(path, { ...init, method: "DELETE" }),
  /**
   * Binary 파일(PDF 등) 다운로드용 GET 헬퍼.
   * request<T> 와 동일한 401 자동 refresh + redirectToLogin 흐름을 공유.
   * AbortController signal 을 받아 호출부에서 취소 가능.
   */
  getBlob: (
    path: string,
    init?: ApiRequestInit & { signal?: AbortSignal }
  ): Promise<Blob> => requestBlob(path, init),
};
