import { test, expect, type Page } from "@playwright/test";
import { hasCredentials } from "../support/login";

/**
 * P0 E2E — 운항 스케줄 생성 + 인라인 상태 전이 (계획 §3 P0 #2, US-SCH-002/003).
 *
 * 이 스펙은 실제 운영 BE(https://airdeck.across-system.kr)에 붙는다. 운영 DB 를 오염시키면
 * 안 되므로 모든 쓰기 요청(POST/PUT/PATCH/DELETE)을 `page.route` 로 가로채 목킹한다.
 * 조회(GET)는 실 BE 를 그대로 쓴다(읽기 전용이라 안전).
 *
 * 안전장치: beforeEach 에서 "**\/api/v1/**" 와일드카드로 GET/HEAD/OPTIONS 외 모든 메서드를
 * 기본 차단(abort)하는 가드를 가장 먼저 등록한다. 각 테스트는 그 뒤에 자신이 필요로 하는
 * 쓰기 endpoint 만 정확한 경로(predicate 함수, exact pathname)로 다시 라우팅해 목킹한다.
 * Playwright 는 "나중에 등록한 route 가 먼저 매칭"되므로, 테스트별 목킹이 가드보다 우선
 * 적용되고, 목킹되지 않은 나머지 쓰기는 전부 가드에 걸려 절대 실 BE 로 나가지 않는다.
 *
 *   E2E_LOGIN_ID, E2E_LOGIN_PASSWORD
 */

/** 스케줄 콤보박스(항공기/출발/도착 헬리포트) 팝오버를 열고 n 번째 항목을 선택 후 코드 텍스트를 반환. */
async function selectComboboxItem(
  page: Page,
  testId: string,
  index = 0
): Promise<string> {
  const trigger = page.getByTestId(testId);
  await expect(trigger).toBeEnabled({ timeout: 15_000 });
  await trigger.click();
  const popover = page.locator('[data-slot="popover-content"]');
  await expect(popover).toBeVisible();
  const items = popover.locator("button");
  await expect(items.first()).toBeVisible({ timeout: 10_000 });
  const count = await items.count();
  const item = items.nth(Math.min(index, count - 1));
  const code = (await item.locator(".font-mono").first().textContent())?.trim() ?? "";
  await item.click();
  await expect(popover).toBeHidden();
  return code;
}

/** DatePickerHybrid 는 raw <input placeholder="YYYY-MM-DD"> 이며 blur 시점에 onChange 커밋된다. */
async function fillFlightDate(page: Page, ymd: string) {
  const input = page.getByPlaceholder("YYYY-MM-DD");
  await input.fill(ymd);
  await input.blur();
}

test.describe("운항 스케줄 생성 + 인라인 상태 전이", () => {
  test.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );

  // 로그인은 playwright.config.ts 의 storageState(setup 프로젝트)로 대체되어 이 스펙은 더 이상
  // 매 테스트마다 로그인하지 않는다 — 과거 "동시 로그인 세션 간섭" 우려는 해소되었으나,
  // 전역 workers:1 과 동일한 실행 순서를 명시적으로 보장하기 위해 직렬 모드는 유지한다.
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ page }) => {
    // 기본 방어선(가장 먼저 등록) — GET/HEAD/OPTIONS 만 실 BE 통과, 그 외 쓰기는 전부 abort.
    // 목킹 누락이 곧 운영 데이터 오염이므로, 개별 테스트가 명시적으로 되살리지 않는 한
    // 어떤 쓰기 요청도 이 가드를 지나 실 BE 로 나갈 수 없다.
    // 로그인은 playwright.config.ts 의 storageState(setup 프로젝트)로 대체되었지만, apiClient
    // 가 액세스 토큰 만료 시 자동으로 POST /auth/refresh 를 호출하므로 인증 흐름은 계속 통과시킨다.
    await page.route("**/api/v1/**", async (route) => {
      const method = route.request().method();
      if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
        await route.continue();
        return;
      }
      if (new URL(route.request().url()).pathname.startsWith("/api/v1/auth/")) {
        await route.continue();
        return;
      }
      console.error(
        `[e2e-write-guard] blocked unmocked write: ${method} ${route.request().url()}`
      );
      await route.abort("failed");
    });
  });

  test("스케줄 생성 — 폼 입력 → 올바른 body 로 저장 요청 → 성공 토스트", async ({
    page,
  }) => {
    const fakeId = `e2e-sch-${Date.now()}`;
    let capturedBody: Record<string, unknown> | null = null;

    // 생성 endpoint 만 정확한 경로로 되살려 목킹 — 나머지 쓰기는 beforeEach 가드가 계속 차단.
    await page.route(
      (url) => url.pathname === "/api/v1/operational-schedules",
      async (route) => {
        if (route.request().method() !== "POST") {
          await route.fallback();
          return;
        }
        capturedBody = route.request().postDataJSON() as Record<
          string,
          unknown
        >;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            id: fakeId,
            ...capturedBody,
            status: "PLANNED",
          }),
        });
      }
    );

    // 생성 성공 후 onSaved(fakeId) 가 즉시 상세 hydrate 를 시도한다(GET 크루/승객/근무시간 등).
    // fakeId 는 실 BE 에 존재하지 않아 그대로 두면 다건 404 토스트가 뜬다 — 서브 리소스를
    // 안전한 빈 값으로 목킹해 노이즈를 없앤다(읽기 전용이라 이렇게 목킹해도 오염 없음).
    await page.route(
      (url) =>
        url.pathname === `/api/v1/operational-schedules/${fakeId}` ||
        url.pathname.startsWith(`/api/v1/operational-schedules/${fakeId}/`),
      async (route) => {
        if (route.request().method() !== "GET") {
          await route.fallback();
          return;
        }
        const suffix = new URL(route.request().url()).pathname.slice(
          `/api/v1/operational-schedules/${fakeId}`.length
        );
        const isListSub = suffix === "/crew" || suffix === "/passengers";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            isListSub
              ? []
              : suffix === "" || suffix === "/"
                ? { id: fakeId, ...capturedBody, status: "PLANNED" }
                : {}
          ),
        });
      }
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/schedule", { waitUntil: "domcontentloaded" });
    await page
      .getByRole("button", { name: "New Schedule", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "New Schedule" })
    ).toBeVisible();

    const aircraftCode = await selectComboboxItem(
      page,
      "schedule-aircraft-combobox",
      0
    );
    const depCode = await selectComboboxItem(
      page,
      "schedule-departure-heliport-combobox",
      0
    );
    const arrCode = await selectComboboxItem(
      page,
      "schedule-arrival-heliport-combobox",
      1
    );
    await fillFlightDate(page, "2030-03-15");

    await page.getByTestId("schedule-save-button").click();

    await expect
      .poll(() => capturedBody !== null, { timeout: 10_000 })
      .toBe(true);
    expect(capturedBody).toMatchObject({
      aircraftId: aircraftCode,
      departureHeliportId: depCode,
      arrivalHeliportId: arrCode,
      flightDate: "2030-03-15",
    });

    await expect(
      page.getByText("Schedule created successfully.")
    ).toBeVisible();
  });

  test("필수 필드 누락 시 필드 단위 에러 표시 (저장 요청 없음)", async ({
    page,
  }) => {
    let createRequested = false;
    // 생성 endpoint 감시용 — 검증 실패 시 이 요청이 절대 발생하면 안 된다.
    // 요청이 오더라도(회귀 시) beforeEach 가드가 차단하므로 실 BE 오염 위험은 없다.
    await page.route(
      (url) => url.pathname === "/api/v1/operational-schedules",
      async (route) => {
        if (route.request().method() === "POST") createRequested = true;
        await route.fallback();
      }
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/schedule", { waitUntil: "domcontentloaded" });
    await page
      .getByRole("button", { name: "New Schedule", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "New Schedule" })
    ).toBeVisible();

    await page.getByTestId("schedule-save-button").click();

    // FE 사전 검증(scheduleSchema) 이 필드 단위로 에러를 표시한다 — BE 400 토스트에 의존하지 않는다.
    await expect(page.getByTestId("schedule-aircraft-combobox")).toHaveClass(
      /border-destructive/
    );
    await expect(
      page.getByTestId("schedule-departure-heliport-combobox")
    ).toHaveClass(/border-destructive/);
    await expect(
      page.getByTestId("schedule-arrival-heliport-combobox")
    ).toHaveClass(/border-destructive/);
    await expect(
      page.getByText("YYYY-MM-DD 형식이어야 합니다.")
    ).toBeVisible();
    await expect(page.getByText("필수 항목입니다.").first()).toBeVisible();

    // 생성 폼이 그대로 남아있음(onSaved 미호출) = 저장이 진행되지 않았다는 강한 방증.
    await expect(
      page.getByRole("heading", { name: "New Schedule" })
    ).toBeVisible();
    expect(createRequested).toBe(false);
  });

  test("인라인 상태 전이 — 배지 클릭 → PATCH 요청 → 배지 갱신", async ({
    page,
  }) => {
    const fakeId = "e2e-fake-sch-inline-001";
    let currentStatus = "PLANNED";
    let capturedPatchBody: Record<string, unknown> | null = null;

    const fakeSchedule = () => ({
      id: fakeId,
      scheduleNo: "E2E-STATUS-001",
      aircraftId: "E2E-AC-1",
      departureHeliportId: "E2EDEP1",
      arrivalHeliportId: "E2EARR1",
      flightDate: new Date().toISOString().slice(0, 10),
      etd: "09:00:00",
      eta: "10:00:00",
      callsign: "E2ESTATUS1",
      status: currentStatus,
      passengerCount: 0,
      crew: [],
    });

    // 목록 조회를 통제된 단건으로 강제 — 상태 전이 대상을 확정적으로 만들기 위한 GET 목킹.
    await page.route(
      (url) => url.pathname === "/api/v1/operational-schedules",
      async (route) => {
        if (route.request().method() !== "GET") {
          await route.fallback();
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([fakeSchedule()]),
        });
      }
    );
    await page.route(
      (url) =>
        url.pathname === `/api/v1/operational-schedules/${fakeId}/status`,
      async (route) => {
        if (route.request().method() !== "PATCH") {
          await route.fallback();
          return;
        }
        capturedPatchBody = route.request().postDataJSON() as Record<
          string,
          unknown
        >;
        currentStatus = (capturedPatchBody?.status as string) ?? currentStatus;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(fakeSchedule()),
        });
      }
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/schedule", { waitUntil: "domcontentloaded" });

    const row = page.locator("tr", { hasText: "E2ESTATUS1" });
    await expect(row).toBeVisible();
    await row.getByTestId("schedule-status-trigger").click();
    await page.getByRole("menuitem", { name: "CONFIRMED", exact: true }).click();

    await expect
      .poll(() => capturedPatchBody, { timeout: 10_000 })
      .toMatchObject({ status: "CONFIRMED" });
    expect(capturedPatchBody).not.toHaveProperty("cancelReason");

    await expect(
      page.getByText("Status changed to CONFIRMED.")
    ).toBeVisible();
    // 상태 변경 mutation 은 목록을 invalidate → 재조회. 위 GET 목킹이 currentStatus(이미 갱신됨)를
    // 반영하므로 재조회 후에도 배지가 CONFIRMED 로 유지된다.
    await expect(row.getByTestId("schedule-status-trigger")).toContainText(
      "CONFIRMED"
    );
  });

  test("인라인 상태 전이 — BE 거부 시 에러 토스트", async ({ page }) => {
    const fakeId = "e2e-fake-sch-inline-002";
    const rejectMessage = "Cannot transition schedule (E2E mock rejection)";

    const fakeSchedule = {
      id: fakeId,
      scheduleNo: "E2E-STATUS-002",
      aircraftId: "E2E-AC-2",
      departureHeliportId: "E2EDEP2",
      arrivalHeliportId: "E2EARR2",
      flightDate: new Date().toISOString().slice(0, 10),
      etd: "09:00:00",
      eta: "10:00:00",
      callsign: "E2ESTATUS2",
      status: "PLANNED",
      passengerCount: 0,
      crew: [],
    };

    await page.route(
      (url) => url.pathname === "/api/v1/operational-schedules",
      async (route) => {
        if (route.request().method() !== "GET") {
          await route.fallback();
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([fakeSchedule]),
        });
      }
    );
    // BE 가 4xx 로 전이를 거부하는 시나리오 — apiClient 가 자동으로 toast.error 를 띄워야 한다.
    await page.route(
      (url) =>
        url.pathname === `/api/v1/operational-schedules/${fakeId}/status`,
      async (route) => {
        if (route.request().method() !== "PATCH") {
          await route.fallback();
          return;
        }
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ message: rejectMessage }),
        });
      }
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/schedule", { waitUntil: "domcontentloaded" });

    const row = page.locator("tr", { hasText: "E2ESTATUS2" });
    await expect(row).toBeVisible();
    await row.getByTestId("schedule-status-trigger").click();
    await page.getByRole("menuitem", { name: "IN FLIGHT", exact: true }).click();

    await expect(page.getByText(rejectMessage)).toBeVisible();
    // 거부되었으니 배지는 원래 상태(PLANNED)를 유지해야 한다.
    await expect(row.getByTestId("schedule-status-trigger")).toContainText(
      "PLANNED"
    );
  });
});
