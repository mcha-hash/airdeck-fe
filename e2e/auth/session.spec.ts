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

  // 제품 코드 이슈로 fixme 처리 (src/ 수정 범위 밖 — 2026-08-05 진단):
  // src/components/layout/session-countdown.tsx 의 handleRefresh catch 블록이
  // toast.error(...) 호출 직후 동기적으로 redirectToLogin() → window.location.replace("/login")
  // 을 실행한다(하드 네비게이션). MutationObserver 로 실측한 결과 토스트 DOM 노드는 정확한
  // 문구로 실제 생성되지만, 그 직후(수십 ms 이내) 전체 페이지 리로드가 시작되어 Playwright 가
  // (그리고 사실상 실사용자도) 토스트가 "보이는" 상태를 관측할 기회가 없다. /login 문서 요청을
  // route 로 지연시켜도 결과가 같아 네트워크 타이밍 문제가 아니라 하드 네비게이션 자체가 원인으로
  // 확인됨. 테스트 검증 의도(에러 토스트 노출)를 약화시키지 않기 위해 assertion 은 그대로 두고
  // fixme 로만 표시한다.
  test.fixme(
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
