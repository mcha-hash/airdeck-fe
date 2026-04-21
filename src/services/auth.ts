// 인증 서비스 — BE auth-controller 경유 방식
// POST /api/v1/auth/login 으로 로그인, JWT를 localStorage 에 저장

import { useMutation, useQuery } from "@tanstack/react-query";
import type { components } from "@/types/api";
import { apiClient } from "@/lib/api/client";
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
} from "@/lib/auth/token-storage";

// ----- 타입 re-export (api.ts 스키마 기반) -----

export type TokenRequest = components["schemas"]["TokenRequest"];
export type TokenResponse = components["schemas"]["TokenResponse"];
export type RefreshRequest = components["schemas"]["RefreshRequest"];
export type UserInfoResponse = components["schemas"]["UserInfoResponse"];
export type PasswordChangeRequest = components["schemas"]["PasswordChangeRequest"];

/** 앱 전반에서 사용하는 인증된 사용자 타입 */
export type AuthUser = UserInfoResponse;

// 토큰 저장소 re-export (앱 코드에서 편리하게 import 가능)
export { getAccessToken, getRefreshToken, setTokens, clearTokens };

// ----- 쿼리 키 팩토리 -----

export const authKeys = {
  me: () => ["auth", "me"] as const,
};

// ----- API 함수 -----

/**
 * 로그인 — POST /api/v1/auth/login
 * 성공 시 토큰을 localStorage 에 저장.
 * 실패 시 자동 토스트는 억제 (login-form 이 친화적 메시지로 직접 표시).
 */
export async function login(body: TokenRequest): Promise<TokenResponse> {
  const tokens = await apiClient.post<TokenResponse>(
    "/api/v1/auth/login",
    body,
    { skipAuth: true, skipErrorToast: true }
  );
  setTokens(tokens);
  return tokens;
}

/**
 * 토큰 갱신 — POST /api/v1/auth/refresh
 * refreshToken 없으면 즉시 throw, 실패 시 토큰 정리 후 throw
 */
export async function refresh(): Promise<TokenResponse> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error("저장된 refresh token 이 없습니다.");
  }
  try {
    const tokens = await apiClient.post<TokenResponse>(
      "/api/v1/auth/refresh",
      { refreshToken } satisfies RefreshRequest,
      { skipAuth: true }
    );
    setTokens(tokens);
    return tokens;
  } catch (err) {
    clearTokens();
    throw err;
  }
}

/**
 * 로그아웃 — POST /api/v1/auth/logout
 * 성공/실패 무관하게 로컬 토큰 정리
 */
export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  try {
    if (refreshToken) {
      await apiClient.post<void>(
        "/api/v1/auth/logout",
        { refreshToken } satisfies RefreshRequest,
        { skipAuth: true }
      );
    }
  } catch {
    // 로그아웃 API 실패는 무시 (네트워크 오류 등)
  } finally {
    clearTokens();
  }
}

/**
 * 현재 사용자 정보 조회 — GET /api/v1/auth/me
 */
export async function fetchMe(): Promise<AuthUser> {
  return apiClient.get<AuthUser>("/api/v1/auth/me");
}

/**
 * 비밀번호 변경 — PUT /api/v1/auth/password
 */
export async function changePassword(body: PasswordChangeRequest): Promise<void> {
  await apiClient.put<void>("/api/v1/auth/password", body);
}

// ----- TanStack Query 훅 -----

/** 현재 로그인 사용자 정보 조회 훅 (토큰 있을 때만 활성화) */
export function useMe() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchMe,
    enabled: !!getAccessToken(),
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
