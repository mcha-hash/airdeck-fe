import path from "path";
import { test as setup } from "@playwright/test";
import { hasCredentials, loginAndReachDashboard } from "./login";

/**
 * 인증 storageState 1회 생성.
 *
 * 업무 스펙(e2e/schedule, e2e/reservation, e2e/crew-schedule)은 매 테스트마다 로그인 왕복을
 * 반복하는 대신 이 setup 프로젝트가 한 번 로그인해 저장한 쿠키(+localStorage)를 재사용한다
 * (playwright.config.ts 의 "chromium" 프로젝트가 storageState 로 참조).
 *
 * e2e/auth/** 는 로그인/세션/보안 자체를 검증하는 스펙이라 이 storageState 를 쓰지 않고
 * per-test 로그인을 그대로 유지한다("chromium-auth" 프로젝트는 이 setup 에 의존하지 않음).
 *
 * 자격증명이 없으면(hasCredentials=false) 로그인을 시도하지 않고 skip 한다. 이 경우
 * playwright.config.ts 가 storageState 참조 자체를 하지 않도록 분기되어 있어, 파일 부재로
 * 인한 에러 없이 업무 스펙들도 각자의 `test.skip(!hasCredentials, ...)` 로 정상 skip 된다.
 */
export const authFile = path.resolve(__dirname, "../.auth/user.json");

setup("authenticate", async ({ page }) => {
  setup.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );
  await loginAndReachDashboard(page);
  await page.context().storageState({ path: authFile });
});
