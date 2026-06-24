import { test, expect } from "@playwright/test";

/**
 * 로그인 핵심 플로우 검증.
 * 기본 baseURL 은 https://airdeck.pullsky.com (nginx 진입점, BE 와 same-site).
 *
 * 환경변수:
 *   E2E_LOGIN_ID, E2E_LOGIN_PASSWORD — 테스트 계정
 *   E2E_BASE_URL                    — 대상 FE (기본: https://airdeck.pullsky.com)
 */

const LOGIN_ID = process.env.E2E_LOGIN_ID;
const LOGIN_PASSWORD = process.env.E2E_LOGIN_PASSWORD;
const hasCredentials = Boolean(LOGIN_ID && LOGIN_PASSWORD);

test.describe("로그인 플로우", () => {
  test("/login 진입 시 /auth/me 호출이 발생하지 않는다 (콘솔 노이즈 제거 확인)", async ({
    page,
  }) => {
    const meRequests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/v1/auth/me")) {
        meRequests.push(req.url());
      }
    });

    await page.goto("/login");
    await expect(page.getByTestId("login-form")).toBeVisible();
    // 페이지 로드 + AuthProvider 마운트가 끝날 시간을 약간 기다림
    await page.waitForTimeout(500);

    expect(meRequests).toEqual([]);
  });

  test("올바른 자격증명으로 로그인 → /dashboard 로 이동 + 세션 카운트다운 노출", async ({
    page,
  }) => {
    test.skip(
      !hasCredentials,
      "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
    );

    await page.goto("/login");

    await page.getByTestId("login-loginId").fill(LOGIN_ID!);
    await page.getByTestId("login-password").fill(LOGIN_PASSWORD!);
    await page.getByTestId("login-submit").click();

    await expect(page).toHaveURL(/\/dashboard/);
    // 헤더 우측 SessionCountdown 이 노출되며 MM:SS 포맷이어야 함
    const countdown = page.getByTestId("session-countdown");
    await expect(countdown).toBeVisible();
    await expect(countdown).toContainText(/\d{2}:\d{2}/);
  });

  test("잘못된 자격증명으로 로그인 → 에러 메시지 표시, 페이지 유지", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByTestId("login-loginId").fill("__invalid_user__");
    await page.getByTestId("login-password").fill("wrong-password");
    await page.getByTestId("login-submit").click();

    await expect(page.getByTestId("login-error")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
