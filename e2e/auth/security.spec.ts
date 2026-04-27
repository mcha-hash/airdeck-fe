import { test, expect } from "@playwright/test";

/**
 * 보안/탈취 방어 회귀 테스트.
 *
 * 검증 대상:
 *   1. HttpOnly 쿠키 — document.cookie 로 토큰 노출 X
 *   2. localStorage 비밀 미노출 — JWT 패턴이 어디에도 없음
 *   3. 로그아웃 후 잔존 세션 차단 — 보호 페이지 직접 진입 시 /login
 *   4. 세션 하이재킹 시뮬레이션 — 쿠키 이식 시 인증 인계 여부(현재 디자인 기록)
 *   5. CSRF — 인증 쿠키의 SameSite 속성이 명시돼 있음
 *
 * 자격증명 환경변수 필요: E2E_LOGIN_ID, E2E_LOGIN_PASSWORD
 */

const LOGIN_ID = process.env.E2E_LOGIN_ID;
const LOGIN_PASSWORD = process.env.E2E_LOGIN_PASSWORD;
const hasCredentials = Boolean(LOGIN_ID && LOGIN_PASSWORD);

test.describe("보안/탈취 방어 회귀", () => {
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

  // ----- 시나리오 1: HttpOnly 쿠키 보호 -----

  test("HttpOnly: document.cookie 에 ACCESS/REFRESH 토큰이 노출되지 않는다", async ({
    page,
  }) => {
    const visibleCookies = await page.evaluate(() => document.cookie);
    expect(visibleCookies).not.toMatch(/ACCESS_TOKEN/);
    expect(visibleCookies).not.toMatch(/REFRESH_TOKEN/);
    // JWT 자체도 절대 노출되면 안 됨
    expect(visibleCookies).not.toMatch(/eyJ[\w-]+\./);
  });

  test("쿠키 속성: 인증 쿠키는 HttpOnly + Secure + SameSite 가 명시돼 있다", async ({
    context,
  }) => {
    const cookies = await context.cookies();
    const tokens = cookies.filter(
      (c) => c.name === "ACCESS_TOKEN" || c.name === "REFRESH_TOKEN"
    );
    expect(tokens.length, "인증 쿠키가 셋업되지 않음").toBeGreaterThan(0);

    for (const c of tokens) {
      expect(c.httpOnly, `쿠키 "${c.name}" HttpOnly 누락`).toBe(true);
      expect(c.secure, `쿠키 "${c.name}" Secure 누락`).toBe(true);
      // BE 마이그레이션 후 None 으로 바뀌어도 통과 (Lax/None/Strict 모두 허용, 미설정/None-without-Secure 만 거부)
      expect(["Lax", "None", "Strict"]).toContain(c.sameSite);
    }
  });

  // ----- 시나리오 2: localStorage 비밀 미노출 -----

  test("localStorage 에는 토큰 자체가 저장되지 않는다 (만료 시각만)", async ({
    page,
  }) => {
    const entries = await page.evaluate(() => {
      const result: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)!;
        result[key] = localStorage.getItem(key) ?? "";
      }
      return result;
    });

    for (const [key, value] of Object.entries(entries)) {
      expect(
        value,
        `localStorage["${key}"] 에 JWT 패턴(eyJ...)이 노출됨`
      ).not.toMatch(/^eyJ/);
    }

    if (entries["airdeck.session.expires_at"] !== undefined) {
      expect(
        entries["airdeck.session.expires_at"],
        "expires_at 은 epoch ms 정수 문자열이어야 함"
      ).toMatch(/^\d+$/);
    }
  });

  // ----- 시나리오 3: 로그아웃 후 잔존 세션 차단 -----

  test("로그아웃 후 보호 페이지 직접 진입 시 /login 으로 차단된다", async ({
    context,
    page,
  }) => {
    // 로그아웃의 클라이언트 측 효과(=쿠키 소멸) 시뮬레이션.
    // BE 의 logout 엔드포인트 직접 호출은 nginx 프록시 매핑 의존이 있어
    // context.clearCookies() 로 동일 결과를 만든다.
    await context.clearCookies();

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByTestId("login-form")).toBeVisible();
  });

  // ----- 시나리오 4: 세션 하이재킹 -----

  test("세션 하이재킹: 추출한 쿠키를 다른 컨텍스트에 주입하면 인증이 인계된다 (현재 디자인 기록)", async ({
    context,
    browser,
  }) => {
    const cookies = await context.cookies();
    const tokenCookies = cookies.filter(
      (c) => c.name === "ACCESS_TOKEN" || c.name === "REFRESH_TOKEN"
    );
    expect(tokenCookies.length).toBeGreaterThan(0);

    // 새 격리된 컨텍스트(=다른 디바이스/브라우저 시뮬레이션)에 쿠키 그대로 주입
    const stolen = await browser.newContext({ ignoreHTTPSErrors: true });
    try {
      await stolen.addCookies(tokenCookies);
      const stolenPage = await stolen.newPage();
      await stolenPage.goto("/dashboard");

      // 주의: 이 테스트는 의도적으로 "통과되는 것" 을 검증한다.
      // HttpOnly 쿠키만으로 클라이언트 바인딩(IP/UA/디바이스)을 안 하는 현재 디자인을
      // 명시적으로 기록하는 회귀 마커. 만약 BE 가 추가 바인딩을 도입해서 이 테스트가
      // 실패하면, 보안이 강화된 것이므로 시나리오를 업데이트하면 된다.
      //
      // SessionCountdown UI 는 localStorage 의 expires_at 에 의존하므로
      // 쿠키만 인계한 새 컨텍스트에선 표시되지 않는 게 정상. 인증 인계 신호는
      // "로그인 페이지로 튕기지 않고 보호 페이지가 렌더됨" 으로 검증한다.
      await expect(stolenPage).toHaveURL(/\/dashboard/);
      await expect(stolenPage.getByTestId("login-form")).not.toBeVisible();
      await expect(stolenPage.locator("header")).toBeVisible();
    } finally {
      await stolen.close();
    }
  });

  // ----- 시나리오 5: CSRF / SameSite -----

  test("CSRF: 인증 쿠키의 SameSite 속성으로 cross-site 컨텍스트 보호 가정이 유지된다", async ({
    context,
  }) => {
    const cookies = await context.cookies();
    const tokens = cookies.filter(
      (c) => c.name === "ACCESS_TOKEN" || c.name === "REFRESH_TOKEN"
    );
    expect(tokens.length).toBeGreaterThan(0);

    for (const c of tokens) {
      // 어느 정책이든 명시되어 있어야 한다.
      // - Lax/Strict: 브라우저가 cross-site POST 에 쿠키 첨부 안 함 → CSRF 1차 방어
      // - None: cross-site 허용 (반드시 Secure + 별도 CSRF 토큰 검증으로 보강)
      // 미설정(=No Restriction) 은 회귀로 간주.
      expect(
        c.sameSite,
        `쿠키 "${c.name}" SameSite 미설정 — CSRF 노출 위험`
      ).toMatch(/^(Lax|None|Strict)$/);

      // SameSite=None 인데 Secure 가 빠지면 브라우저가 거부 → 사실상 인증 깨짐
      if (c.sameSite === "None") {
        expect(c.secure, `SameSite=None 쿠키는 반드시 Secure 여야 함`).toBe(
          true
        );
      }
    }
  });
});
