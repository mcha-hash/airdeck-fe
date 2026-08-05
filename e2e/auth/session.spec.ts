import { test, expect } from "@playwright/test";
import {
  forceKoreanLanguage,
  hasCredentials,
  loginAndReachDashboard,
} from "../support/login";

/**
 * 세션 카운트다운/연장 시나리오.
 * 로그인 상태가 필요하므로 자격증명 환경변수가 있을 때만 실행한다.
 *
 *   E2E_LOGIN_ID, E2E_LOGIN_PASSWORD
 */

test.describe("세션 카운트다운/연장", () => {
  test.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );

  // 이 스펙은 한국어 토스트 문구(getByText)를 검증하므로 언어를 명시적으로 고정한다.
  test.beforeEach(async ({ page, context, baseURL }) => {
    await forceKoreanLanguage(context, baseURL!);
    await loginAndReachDashboard(page);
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

  // 2026-08-05 수정: handleRefresh catch 블록이 하드 네비게이션(window.location.replace)
  // 대신 소프트 네비게이션(useRouter().replace)을 쓰도록 변경 — 토스트가 언마운트 전에
  // 페인트된다. 실행 검증은 테스트 계정 잠금으로 보류 중(코드상 fixme 만 해제).
  test(
    "카운트다운 클릭 → /auth/refresh 실패 시 에러 토스트",
    async ({ page }) => {
      await page.route("**/api/v1/auth/refresh", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ message: "internal error" }),
        });
      });

      await page.getByTestId("session-countdown").click();

      await expect(
        page.getByText("세션이 만료되었습니다. 다시 로그인해 주세요.")
      ).toBeVisible();
    }
  );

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
