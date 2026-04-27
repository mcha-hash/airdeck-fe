import {
  clearSessionExpiresAt,
  getSessionExpiresAt,
  setSessionExpiresAt,
} from "@/lib/auth/token-expiry";

describe("token-expiry", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test("setSessionExpiresAt: 현재 시각 + expiresIn(초) 을 epoch ms 로 저장", () => {
    const now = 1_700_000_000_000;
    jest.spyOn(Date, "now").mockReturnValue(now);

    setSessionExpiresAt(3600);

    expect(getSessionExpiresAt()).toBe(now + 3600 * 1000);
  });

  test("getSessionExpiresAt: 저장된 값 없으면 null", () => {
    expect(getSessionExpiresAt()).toBeNull();
  });

  test("getSessionExpiresAt: 손상된(숫자 변환 불가) 값이면 null", () => {
    window.localStorage.setItem("airdeck.session.expires_at", "not-a-number");
    expect(getSessionExpiresAt()).toBeNull();
  });

  test("setSessionExpiresAt: 0 이하/비유한값은 무시 (기존 값 유지)", () => {
    setSessionExpiresAt(60);
    const before = getSessionExpiresAt();

    setSessionExpiresAt(0);
    setSessionExpiresAt(-10);
    setSessionExpiresAt(NaN);

    expect(getSessionExpiresAt()).toBe(before);
  });

  test("clearSessionExpiresAt: 저장 값 제거", () => {
    setSessionExpiresAt(60);
    expect(getSessionExpiresAt()).not.toBeNull();

    clearSessionExpiresAt();

    expect(getSessionExpiresAt()).toBeNull();
  });
});
