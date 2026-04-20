import { toast } from "sonner";
import { ensureFreshToken, getToken, login } from "@/lib/keycloak";
import {
  ApiError,
  type ApiResponse,
  type PageResponse,
  type UnwrappedPage,
} from "@/lib/api/types";

type Query = Record<string, string | number | boolean | null | undefined>;

export interface ApiRequestInit extends Omit<RequestInit, "body"> {
  query?: Query;
  body?: unknown;
  skipAuth?: boolean;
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

async function attachAuthHeader(
  headers: Headers,
  skipAuth: boolean
): Promise<void> {
  if (skipAuth) return;
  const fresh = await ensureFreshToken(30);
  const token = fresh ?? getToken();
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

function isWrapped(value: unknown): value is { data?: unknown; timestamp?: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    ("data" in value || "timestamp" in value)
  );
}

function isPageResponse<T>(value: unknown): value is PageResponse<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    "page" in value &&
    "data" in value &&
    Array.isArray((value as PageResponse<T>).data)
  );
}

function extractErrorMessage(parsed: unknown, status: number): string {
  if (typeof parsed === "string" && parsed.length > 0) return parsed;
  if (parsed && typeof parsed === "object") {
    const body = parsed as Record<string, unknown>;
    if (typeof body.message === "string") return body.message;
    if (typeof body.error === "string") return body.error;
  }
  return `요청 실패 (${status})`;
}

export async function request<T>(
  path: string,
  init: ApiRequestInit = {}
): Promise<T> {
  const { query, body, skipAuth = false, headers: initHeaders, ...rest } = init;
  const headers = new Headers(initHeaders);

  await attachAuthHeader(headers, skipAuth);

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

  if (response.status === 401) {
    await login();
    throw new ApiError(401, "인증이 필요합니다.", null);
  }

  const parsed = await parseBody(response);

  if (!response.ok) {
    const message = extractErrorMessage(parsed, response.status);
    toast.error(message);
    throw new ApiError(response.status, message, parsed);
  }

  if (isWrapped(parsed) && "data" in parsed) {
    return (parsed as ApiResponse<T>).data as T;
  }
  return parsed as T;
}

export async function requestPage<T>(
  path: string,
  init: ApiRequestInit = {}
): Promise<UnwrappedPage<T>> {
  const {
    query,
    skipAuth = false,
    headers: initHeaders,
    body: _body,
    ...rest
  } = init;
  const headers = new Headers(initHeaders);
  await attachAuthHeader(headers, skipAuth);

  const response = await fetch(buildUrl(path, query), {
    ...rest,
    method: init.method ?? "GET",
    headers,
  });

  if (response.status === 401) {
    await login();
    throw new ApiError(401, "인증이 필요합니다.", null);
  }

  const parsed = await parseBody(response);

  if (!response.ok) {
    const message = extractErrorMessage(parsed, response.status);
    toast.error(message);
    throw new ApiError(response.status, message, parsed);
  }

  if (isPageResponse<T>(parsed)) {
    return {
      items: parsed.data ?? [],
      page: parsed.page ?? {
        number: 0,
        size: 0,
        totalElements: 0,
        totalPages: 0,
      },
    };
  }
  throw new ApiError(
    200,
    "페이지 응답 형식이 아닙니다.",
    parsed
  );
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
  getPage: <T>(path: string, init?: ApiRequestInit) =>
    requestPage<T>(path, { ...init, method: "GET" }),
};
