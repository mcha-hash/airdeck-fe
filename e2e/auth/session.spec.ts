import { test, expect } from "@playwright/test";

/**
 * 세션 카운트다운/연장 시나리오.
 * 로그인 상태가 필요하므로 자격증명 환경변수가 있을 때만 실행한다.
 *
 *   E2E_LOGIN_ID, E2E_LOGIN_PASSWORD
 */

const LOGIN_ID = process.env.E2E_LOGIN_ID;
const LOGIN_PASSWORD = process.env.E2E_LOGIN_PASSWORD;
const hasCredentials = Boolean(LOGIN_ID && LOGIN_PASSWORD);

test.describe("세션 카운트다운/연장", () => {
  test.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );

  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("login-loginId").fill(LOGIN_ID!);
    await page.getByTestId("login-password").fill(LOGIN_PASSWORD!);
    await page.getByTestId("login-submit").click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByTestId("session-countdown")).toBeVisible();
  });

  test("카운트다운 클릭 → /auth/refresh 호출 + 성공 토스트", async ({ page }) => {
    let refreshCallCount = 0;
    await page.route("**/api/v1/auth/refresh", async (route) => {
      refreshCallCount++;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ expires_in: 3600 }),
      });
    });

    await page.getByTestId("session-countdown").click();

    await expect.poll(() => refreshCallCount, { timeout: 5_000 }).toBe(1);
    await expect(page.getByText("세션이 연장되었습니다.")).toBeVisible();
  });

  test("카운트다운 클릭 → /auth/refresh 실패 시 에러 토스트", async ({ page }) => {
    await page.route("**/api/v1/auth/refresh", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "internal error" }),
      });
    });

    await page.getByTestId("session-countdown").click();

    await expect(
      page.getByText("세션 연장에 실패했습니다. 다시 로그인해 주세요.")
    ).toBeVisible();
  });

  test("만료 임박(<1분) 시 백그라운드 /auth/refresh 자동 호출", async ({ page }) => {
    let refreshCallCount = 0;
    await page.route("**/api/v1/auth/refresh", async (route) => {
      refreshCallCount++;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ expires_in: 3600 }),
      });
    });

    // 만료까지 30초만 남은 상태로 강제 (PROACTIVE_REFRESH_THRESHOLD_MS=60_000 이내).
    // SessionCountdown 의 setInterval(1초) 다음 tick 에서 자동 갱신이 호출되어야 한다.
    await page.evaluate(() => {
      localStorage.setItem(
        "airdeck.session.expires_at",
        String(Date.now() + 30_000)
      );
    });

    await expect.poll(() => refreshCallCount, { timeout: 5_000 }).toBe(1);
  });
});
