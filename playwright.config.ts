import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";
import path from "path";

// Playwright 는 Next.js 처럼 자동으로 .env 를 읽지 않는다.
// 매 실행마다 셸에서 환경변수를 주입하기 번거로우므로 직접 로딩.
loadEnv({ path: path.resolve(__dirname, ".env.local"), quiet: true });
loadEnv({ path: path.resolve(__dirname, ".env"), quiet: true });

/**
 * AirDeck E2E 설정 (Playwright).
 *
 * 기본 baseURL 은 https://airdeck.across-system.kr (nginx 진입점). nginx 가 FE(:3000) 로
 * 리버스 프록시하므로 외부에선 3000 포트로 직접 접근하지 않는다. BE 도 같은
 * 호스트라 same-site 컨텍스트라서 인증 쿠키도 정상 동작.
 *
 * 자체서명 인증서를 쓰는 환경이므로 `ignoreHTTPSErrors: true` 가 필요하다.
 *
 * 로컬에서 돌리려면 (BE SameSite 보강 후):
 *   E2E_BASE_URL=http://localhost:3000 npx playwright test
 *
 * 테스트 계정은 환경변수로 주입한다 (.env.local 또는 셸):
 *   E2E_LOGIN_ID, E2E_LOGIN_PASSWORD
 */
// 카테고리별 산출물 분리. npm scripts 가 cross-env 로 E2E_CATEGORY 를 주입한다.
// 미설정 시 "all" (예: 직접 `npx playwright test` 실행한 경우).
const category = process.env.E2E_CATEGORY ?? "all";

// 업무 스펙(chromium 프로젝트) 전용 인증 storageState. e2e/support/auth.setup.ts 가 1회
// 로그인해 만들어 둔다. 자격증명이 없는 환경에서는 setup 이 로그인을 시도하지 않고 skip
// 하므로(각 스펙의 hasCredentials 가드와 동일 로직), 이 파일을 storageState 로 참조하지
// 않도록 아래에서 hasCredentials 로 분기한다 — 파일 부재로 인한 하드 에러를 피하기 위함.
const hasCredentials = Boolean(
  process.env.E2E_LOGIN_ID && process.env.E2E_LOGIN_PASSWORD
);
const authFile = path.resolve(__dirname, "e2e/.auth/user.json");

export default defineConfig({
  testDir: "./e2e",
  // 실패 산출물(스크린샷·video·trace) 은 카테고리별 폴더에 저장.
  outputDir: `./e2e/results/${category}`,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // 전 카테고리 직렬 실행. 두 가지 이유가 겹친다:
  // 1) 테스트 계정이 E2E_LOGIN_ID 하나뿐이라 여러 워커가 동시에 로그인하면 서버 측
  //    세션이 서로 간섭한다(원래 e2e/auth 에서만 관찰됐으나 스펙이 늘면서 전 카테고리로 확산).
  // 2) 대상이 실 운영 서버(airdeck.across-system.kr)다. 워커를 늘리면 실제 사용자와 자원을
  //    다투게 되고, 실측상 page.goto 가 30s 를 넘겨 타임아웃으로 실패했다.
  // 스펙 총량이 작아(25건 내외) 직렬로 돌려도 수 분 수준이라 병렬화 이득이 크지 않다.
  workers: 1,
  // 실 네트워크·실 BE 왕복이라 jsdom 기준 30s 는 빠듯하다(목록 화면 일부는 건별 GET 을
  // 추가로 발생시킨다). 무한정 늘리지 않되 실측 여유를 반영해 60s.
  timeout: 60_000,
  // 기본 5s 는 실 원격 서버(풀 페이지 리로드 + BE 실왕복)를 상대로는 너무 빠듯하다. storageState
  // 도입으로 로그인 왕복은 없앴지만, 각 스펙이 여전히 대상 화면으로 real page.goto 하고 나면
  // 그 시점의 auth/me·마스터 데이터 조회 지연이 개별 `expect(...).toBeVisible()` 호출의 5s budget
  // 을 실측상 종종 넘겨 flaky 하게 만든다(테스트 전체 timeout 60s 와는 별개의 assertion 단위 budget).
  // 검증 의미는 그대로 두고 대기 여유만 확장.
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? "github"
    : [
        ["list"],
        [
          "html",
          { open: "never", outputFolder: `./e2e/report/${category}` },
        ],
      ],

  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://airdeck.across-system.kr",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // 자체서명 HTTPS BE 호출 시 인증서 오류로 fetch 가 막히는 것을 방지
    ignoreHTTPSErrors: true,
  },

  projects: [
    // e2e/support/auth.setup.ts 를 1회 실행해 storageState(e2e/.auth/user.json) 를 만든다.
    // 기본 testMatch(**/*.@(spec|test).ts)가 "*.setup.ts" 를 잡지 않으므로 명시적으로
    // testMatch 를 지정 — Playwright 공식 storageState 재사용 패턴.
    {
      name: "setup",
      testMatch: /.*\.setup\.ts/,
    },
    // 업무 스펙(schedule/reservation/crew-schedule). setup 이 만든 storageState 를 재사용해
    // 매 테스트 로그인 왕복을 없앤다. 자격증명이 없는 환경에서는 setup 자체가 skip 되므로
    // storageState 파일도 만들어지지 않는다 — 이때는 dependencies/storageState 를 비워
    // 로그인하지 않은 채로 두고, 각 스펙의 기존 `test.skip(!hasCredentials, ...)` 가
    // 그대로 스위트를 건너뛰게 한다.
    {
      name: "chromium",
      testIgnore: "**/auth/**",
      dependencies: hasCredentials ? ["setup"] : [],
      use: {
        ...devices["Desktop Chrome"],
        ...(hasCredentials ? { storageState: authFile } : {}),
      },
    },
    // e2e/auth 는 전부 동일 테스트 계정(E2E_LOGIN_ID)으로 로그인하고 로그아웃/refresh
    // 실패 등 서버 측 세션 상태를 건드린다. fullyParallel(전역) 하에서 다른 auth 스펙과
    // 워커가 겹치면 세션이 워커 간에 간섭해 간헐적으로 실패한다 (security.spec.ts 세션
    // 하이재킹 케이스 등). 이 프로젝트에만 workers 를 1로 제한해 auth 테스트를 사실상
    // 직렬 실행시키고, 다른 카테고리(schedule 등)의 병렬 실행은 그대로 둔다.
    {
      name: "chromium-auth",
      testDir: "./e2e/auth",
      workers: 1,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
