// 인증 서비스 — BE auth-controller, HttpOnly Cookie 기반
// 로그인 성공 시 BE 가 `Set-Cookie` 로 access/refresh 쿠키를 내려주고,
// 브라우저가 자동 저장·전송한다. 응답 body 의 `access_token`/`refresh_token` 은 공존하지만 **FE 에서 무시**.

import { useMutation, useQuery } from "@tanstack/react-query";
import type { components } from "@/types/api";
import { apiClient } from "@/lib/api/client";
import {
  clearSessionExpiresAt,
  setSessionExpiresAt,
} from "@/lib/auth/token-expiry";

// ----- 타입 re-export (api.ts 스키마 기반) -----

export type TokenRequest = components["schemas"]["TokenRequest"];
export type TokenResponse = components["schemas"]["TokenResponse"];
export type RefreshRequest = components["schemas"]["RefreshRequest"];
export type UserInfoResponse = components["schemas"]["UserInfoResponse"];
export type PasswordChangeRequest = components["schemas"]["PasswordChangeRequest"];

/** 앱 전반에서 사용하는 인증된 사용자 타입 */
export type AuthUser = UserInfoResponse;

// ----- 쿼리 키 팩토리 -----

export const authKeys = {
  me: () => ["auth", "me"] as const,
};

// ----- API 함수 -----

/**
 * 로그인 — POST /api/v1/auth/login
 * 성공 시 BE 가 `Set-Cookie` 로 HttpOnly 쿠키 발급. 응답 body 토큰은 무시.
 * 실패 시 자동 토스트는 억제 (login-form 이 친화적 메시지로 직접 표시).
 */
export async function login(body: TokenRequest): Promise<void> {
  const res = await apiClient.post<TokenResponse>("/api/v1/auth/login", body, {
    skipErrorToast: true,
  });
  if (res?.expires_in) setSessionExpiresAt(res.expires_in);
}

/**
 * 토큰 갱신 — POST /api/v1/auth/refresh
 * body 없이 쿠키만으로 동작 (client.ts 의 `refreshAccessToken` 이 동일 경로로 처리하는
 * 내부 경로 외에, 명시적 호출이 필요한 경우에만 사용).
 *
 * `skipErrorToast` — 401/네트워크 실패 시 호출부(SessionCountdown 등) 가 도메인 맥락에 맞는
 * 메시지를 직접 표시하므로 apiClient 의 자동 토스트는 억제.
 */
export async function refresh(): Promise<void> {
  const res = await apiClient.post<TokenResponse>(
    "/api/v1/auth/refresh",
    undefined,
    { skipErrorToast: true }
  );
  if (res?.expires_in) setSessionExpiresAt(res.expires_in);
}

/**
 * 로그아웃 — POST /api/v1/auth/logout
 * BE 가 `Set-Cookie: ... Max-Age=0` 으로 쿠키 제거.
 */
export async function logout(): Promise<void> {
  try {
    await apiClient.post<void>("/api/v1/auth/logout", undefined);
  } catch {
    // 네트워크 오류 등은 무시 — 쿠키 만료는 BE 판단에 맡긴다.
  } finally {
    clearSessionExpiresAt();
  }
}

/**
 * 현재 사용자 정보 조회 — GET /api/v1/auth/me
 *
 * `skipErrorToast` — 미인증 상태(쿠키 없음)에서 최초 진입 시 401 은 정상 흐름(세션 확인)의
 * 일부이므로 자동 토스트를 억제. 호출부(AuthProvider)가 null 처리 후 /login 으로 유도한다.
 */
export async function fetchMe(): Promise<AuthUser> {
  return apiClient.get<AuthUser>("/api/v1/auth/me", { skipErrorToast: true });
}

/**
 * 비밀번호 변경 — PUT /api/v1/user-settings/password
 */
export async function changePassword(body: PasswordChangeRequest): Promise<void> {
  await apiClient.put<void>("/api/v1/user-settings/password", body);
}

// ----- TanStack Query 훅 -----

/** 현재 로그인 사용자 정보 조회 훅. 세션 여부는 서버(쿠키)가 판정. */
export function useMe() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchMe,
    enabled: true,
  });
}

/** 로그인 mutation 훅 */
export function useLogin() {
  return useMutation({
    mutationFn: (body: TokenRequest) => login(body),
  });
}

/** 로그아웃 mutation 훅 */
export function useLogout() {
  return useMutation({
    mutationFn: logout,
  });
}

/** 비밀번호 변경 mutation 훅 */
export function useChangePassword() {
  return useMutation({
    mutationFn: (body: PasswordChangeRequest) => changePassword(body),
  });
}
