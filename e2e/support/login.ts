import { expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * auth 스펙(session/security/login) 3개가 공유하는 테스트 계정 자격증명.
 * 자격증명이 없으면 각 스펙의 test.skip 으로 로그인 필요 테스트를 건너뛴다.
 */
export const LOGIN_ID = process.env.E2E_LOGIN_ID;
export const LOGIN_PASSWORD = process.env.E2E_LOGIN_PASSWORD;
export const hasCredentials = Boolean(LOGIN_ID && LOGIN_PASSWORD);

/**
 * 로그인 → /dashboard 진입 → 세션 카운트다운 노출까지 대기하는 공용 절차.
 * session.spec.ts / security.spec.ts 의 beforeEach 와 login.spec.ts 의
 * "올바른 자격증명" 테스트에서 동일하게 반복되던 로직을 통합했다.
 */
export async function loginAndReachDashboard(page: Page) {
  // waitUntil 기본값("load") 을 유지한다. "domcontentloaded" 로 낮추면 초기 HTML 파싱만
  // 기다리고 스크립트 실행은 기다리지 않는데, SSR 로 이미 그려진 Login 버튼은 하이드레이션
  // 전에도 visible·enabled 라 Playwright actionability 체크를 통과해 버린다. 그 상태로 클릭하면
  // onSubmit 의 preventDefault 가 아직 붙지 않아 네이티브 폼 GET 제출 → 전체 리로드가 일어나고,
  // 로그인 POST 자체가 발생하지 않아 waitForURL 이 타임아웃한다(실측). /login 은 지도·외부
  // 이미지가 없어 "load" 로도 1초대에 완료된다.
  await page.goto("/login");
  await page.getByTestId("login-loginId").fill(LOGIN_ID!);
  await page.getByTestId("login-password").fill(LOGIN_PASSWORD!);
  await page.getByTestId("login-submit").click();
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByTestId("session-countdown")).toBeVisible();
}

/**
 * 신규 Playwright 컨텍스트는 lang 쿠키/localStorage 가 모두 비어 있어 앱이 기본값인
 * 영어로 렌더된다 (src/components/layout/language-provider.tsx defaultLang="en").
 * 쿠키는 루트 레이아웃 SSR 이 첫 렌더부터 읽으므로, goto 전에 주입해야 한국어 문구
 * 검증(session.spec.ts 의 토스트 텍스트 등)이 성립한다.
 */
export async function forceKoreanLanguage(
  context: BrowserContext,
  baseURL: string
) {
  await context.addCookies([{ name: "lang", value: "ko", url: baseURL }]);
}
