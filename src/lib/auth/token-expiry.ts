// 액세스 토큰 만료 시각 저장소.
// 토큰 자체는 HttpOnly 쿠키라 JS 에서 못 읽지만, 만료 시각(epoch ms)은 비밀이 아니므로
// localStorage 에 저장해 두고 카운트다운 UI 에서 읽는다.

const STORAGE_KEY = "airdeck.session.expires_at";

/** `expires_in` (초 단위) 을 받아 만료 epoch ms 를 저장한다. */
export function setSessionExpiresAt(expiresInSeconds: number): void {
  if (typeof window === "undefined") return;
  if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) return;
  const exp = Date.now() + expiresInSeconds * 1000;
  window.localStorage.setItem(STORAGE_KEY, String(exp));
}

/** 저장된 만료 epoch ms. 없거나 손상된 값이면 null. */
export function getSessionExpiresAt(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function clearSessionExpiresAt(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}
