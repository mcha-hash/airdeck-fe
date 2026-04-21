// 토큰 저장소 — localStorage 기반, SSR 안전 처리
// client.ts 와 auth.ts 간 순환 import 방지를 위해 별도 모듈로 분리

import type { components } from "@/types/api";

export type TokenResponse = components["schemas"]["TokenResponse"];

// localStorage 키 상수
const ACCESS_TOKEN_KEY = "airdeck.access_token";
const REFRESH_TOKEN_KEY = "airdeck.refresh_token";

/** 저장된 access token 반환. SSR 또는 미저장 시 null. */
export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/** 저장된 refresh token 반환. SSR 또는 미저장 시 null. */
export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/** 로그인/갱신 응답 토큰을 localStorage 에 저장 */
export function setTokens(tokens: TokenResponse): void {
  if (typeof window === "undefined") return;
  if (tokens.access_token) {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  }
  if (tokens.refresh_token) {
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
  }
}

/** 저장된 토큰 전체 삭제 (로그아웃 시 호출) */
export function clearTokens(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}
