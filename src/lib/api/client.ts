import { toast } from "sonner";
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
} from "@/lib/auth/token-storage";
import { ApiError } from "@/lib/api/types";

type Query = Record<string, string | number | boolean | null | undefined>;

export interface ApiRequestInit extends Omit<RequestInit, "body"> {
  query?: Query;
  body?: unknown;
  skipAuth?: boolean;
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

/** Authorization 헤더 부착. skipAuth 이거나 토큰 없으면 생략. */
function attachAuthHeader(headers: Headers, skipAuth: boolean): void {
  if (skipAuth) return;
  const token = getAccessToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }
  return response.text();
}

function extractErrorMessage(parsed: unknown, status: number): string {
  if (typeof parsed === "string" && parsed.length > 0) return parsed;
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
  return `요청 실패 (${status})`;
}

/**
 * refresh token 으로 access token 갱신을 직접 수행.
 * auth.ts 와 순환 import 방지를 위해 client.ts 내부에서 직접 fetch 처리.
 */
async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
    const res = await fetch(
      `${base.replace(/\/$/, "")}/api/v1/auth/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      }
    );
    if (!res.ok) {
      clearTokens();
      return false;
    }
    const tokens = await res.json();
    setTokens(tokens);
    return true;
  } catch {
    clearTokens();
    return false;
  }
}

/** 로그인 페이지로 이동 (테스트에서 mock 가능하도록 내보냄) */
export function redirectToLogin(): void {
  if (typeof window !== "undefined") {
    window.location.href = "/login";
  }
}

export async function request<T>(
  path: string,
  init: ApiRequestInit = {}
): Promise<T> {
  const { query, body, skipAuth = false, skipErrorToast = false, _retry = false, headers: initHeaders, ...rest } = init;
  const headers = new Headers(initHeaders);

  attachAuthHeader(headers, skipAuth);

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
    headers,
    body: fetchBody,
  });

  // 401 처리: skipAuth 또는 이미 재시도한 경우 → 로그인 페이지 이동
  if (response.status === 401) {
    if (!skipAuth && !_retry) {
      // refresh 시도
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        // refresh 성공 시 동일 요청 1회 재시도
        return request<T>(path, { ...init, _retry: true });
      }
    }
    // refresh 실패 또는 재시도도 401 → 토큰 정리 후 로그인 이동
    clearTokens();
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
};
