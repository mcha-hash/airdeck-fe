import { test, expect, type Page } from "@playwright/test";
import { hasCredentials } from "../support/login";

/**
 * 전세 운송(예약) 생성 — US-RES-002.
 *
 * 실 운영 환경(https://airdeck.across-system.kr)에 붙는 E2E 이므로 모든 쓰기 요청
 * (POST/PUT/PATCH/DELETE)을 반드시 가로채 운영 DB 오염을 막는다. 조회(GET)는
 * 실 BE 응답을 그대로 쓰되, 생성 직후 상세/목록에 존재하지 않는 mock id 는
 * 결과 확인을 위해 별도로 목킹한다.
 *
 * 화면 노출 용어는 "전세 운송/Charter" 지만 코드 식별자(URL·엔드포인트)는
 * `reservation-contracts` 를 그대로 쓴다 — 이 스펙도 동일 컨벤션을 따른다.
 */

const RESERVATION_PATH = "/api/v1/reservation-contracts";

test.describe("전세 운송 생성", () => {
  test.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );
  // 목록 화면이 예약 건별 스케줄 집계를 N+1 GET 으로 실 BE 조회하는 구조라 기본 30s 로는
  // 실 데이터 로딩+검증까지 빠듯하다. 이 스펙 파일에 한해 여유를 둔다.
  // 로그인은 playwright.config.ts 의 storageState(setup 프로젝트)로 대체 — beforeEach 에서
  // 별도로 로그인하지 않는다.
  test.describe.configure({ timeout: 90_000 });

  /**
   * 이 스펙의 최종 방어선. 이후 각 테스트가 검증 대상 엔드포인트에 한해
   * page.route 를 추가 등록하면, Playwright 는 나중에 등록된 route 를 먼저
   * 매칭시키므로(LIFO) 이 가드는 "테스트가 명시적으로 처리하지 않은 쓰기"만 잡는다.
   * GET/HEAD/OPTIONS 는 그대로 통과(fallback)시켜 실 BE 조회를 허용한다.
   */
  async function installWriteGuard(page: Page): Promise<string[]> {
    const leaked: string[] = [];
    await page.route("**/api/v1/**", async (route) => {
      const req = route.request();
      if (["GET", "HEAD", "OPTIONS"].includes(req.method())) {
        await route.fallback();
        return;
      }
      leaked.push(`${req.method()} ${req.url()}`);
      await route.fulfill({
        status: 599,
        contentType: "application/json",
        body: JSON.stringify({ message: "blocked by e2e write guard" }),
      });
    });
    return leaked;
  }

  /** Label 텍스트로 필드 컨테이너(space-y-1.5 div)를 찾는다 — 구조화 입력 컴포넌트에는 testid/htmlFor 가 없다. */
  function fieldGroup(page: Page, labelText: string) {
    return page.getByText(labelText, { exact: true }).locator("xpath=..");
  }

  /** 좌측 목록 패널 툴바의 "New Charter" 버튼 — 우측 빈 상태 패널에도 동일 문구 버튼이 있어 testid 앵커로 스코프. */
  async function clickNewCharterInList(page: Page) {
    const toolbar = page
      .getByTestId("reservation-view-card")
      .locator("xpath=../..");
    await toolbar.getByRole("button", { name: "New Charter" }).click();
  }

  async function fillCompany(page: Page): Promise<string> {
    const trigger = fieldGroup(page, "Company *").getByRole("combobox");
    await expect(trigger).toBeEnabled({ timeout: 15_000 });
    await trigger.click();
    const popover = page.locator('[data-slot="popover-content"]');
    const firstOption = popover.getByRole("button").first();
    await expect(firstOption).toBeVisible({ timeout: 15_000 });
    await firstOption.click();
    const label = ((await trigger.textContent()) ?? "").trim();
    const match = label.match(/\(([^()]+)\)\s*$/);
    expect(match, `combobox 선택 후 표시 텍스트에서 PK 를 추출하지 못함: "${label}"`).not.toBeNull();
    return match![1];
  }

  async function fillDate(page: Page, labelText: string, value: string) {
    const input = fieldGroup(page, labelText).locator("input");
    await input.fill(value);
    await input.blur();
    await expect(input).toHaveValue(value);
  }

  function futureDate(daysFromNow: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  test("생성 플로우 — 필수 입력 후 저장 시 올바른 body 로 POST 되고 성공 반응이 나타난다", async ({
    page,
  }) => {
    const leaked = await installWriteGuard(page);
    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/charter-reservation", { waitUntil: "domcontentloaded" });

    await clickNewCharterInList(page);
    await expect(
      page.getByRole("heading", { name: "New Charter" })
    ).toBeVisible();

    const expectedCompanyId = await fillCompany(page);
    const startDate = futureDate(60);
    const endDate = futureDate(61);
    await fillDate(page, "Start Date *", startDate);
    await fillDate(page, "End Date *", endDate);

    const mockId = `E2E-MOCK-${Date.now()}`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let capturedBody: any = null;
    let listGetCount = 0;

    await page.route(
      (url) => url.pathname === RESERVATION_PATH,
      async (route) => {
        const req = route.request();
        if (req.method() === "GET") {
          listGetCount++;
          await route.fallback();
          return;
        }
        if (req.method() === "POST") {
          capturedBody = req.postDataJSON();
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              id: mockId,
              contractNo: mockId,
              companyId: capturedBody.companyId,
              status: "DRAFT",
              startDate: capturedBody.startDate,
              endDate: capturedBody.endDate,
              passengerCount: capturedBody.passengerCount ?? 0,
            }),
          });
          return;
        }
        await route.fallback();
      }
    );

    // 생성 직후 onSaved() 가 즉시 상세 조회를 트리거하는데, mock id 는 실 BE 에 없으므로
    // 별도 목킹해 404/에러 토스트로 검증이 오염되는 것을 막는다.
    await page.route(
      (url) => url.pathname === `${RESERVATION_PATH}/${mockId}`,
      async (route) => {
        if (route.request().method() !== "GET") {
          await route.fallback();
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: mockId,
            contractNo: mockId,
            companyId: capturedBody?.companyId,
            status: "DRAFT",
            startDate: capturedBody?.startDate,
            endDate: capturedBody?.endDate,
          }),
        });
      }
    );

    await page.getByTestId("reservation-save-button").click();

    await expect.poll(() => capturedBody, { timeout: 10_000 }).not.toBeNull();
    expect(capturedBody.companyId).toBe(expectedCompanyId);
    expect(capturedBody.startDate).toBe(startDate);
    expect(capturedBody.endDate).toBe(endDate);

    await expect(
      page.getByText("Charter created successfully.")
    ).toBeVisible();

    // UI 반응: 상세 패널이 편집 모드로 전환되고 방금 생성된 계약번호가 표시된다.
    await expect(
      page.getByRole("heading", { name: "Edit Charter" })
    ).toBeVisible();
    await expect(page.getByText(mockId)).toBeVisible();

    // 목록 갱신: 생성 성공 시 useCreateReservation 의 invalidateQueries 로 목록 GET 이 재호출된다.
    // (이 route 는 저장 직전에야 등록했으므로 최초 페이지 진입 시의 목록 조회는 카운트에 잡히지
    // 않는다 — 여기서 세는 건 오직 invalidate 로 인한 재조회다.)
    await expect
      .poll(() => listGetCount, { timeout: 10_000 })
      .toBeGreaterThanOrEqual(1);

    expect(leaked, `차단되지 않은 쓰기 요청 발생: ${leaked.join(", ")}`).toEqual(
      []
    );
  });

  test("필수 필드 검증 — 미입력 저장 시 필드 단위 에러만 표시하고 요청은 발생하지 않는다", async ({
    page,
  }) => {
    const leaked = await installWriteGuard(page);
    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/charter-reservation", { waitUntil: "domcontentloaded" });

    await clickNewCharterInList(page);
    await expect(
      page.getByRole("heading", { name: "New Charter" })
    ).toBeVisible();

    await page.getByTestId("reservation-save-button").click();

    const companyField = fieldGroup(page, "Company *");
    const startDateField = fieldGroup(page, "Start Date *");
    const endDateField = fieldGroup(page, "End Date *");

    await expect(companyField.getByText("필수 항목입니다.")).toBeVisible();
    await expect(
      startDateField.getByText("YYYY-MM-DD 형식이어야 합니다.")
    ).toBeVisible();
    await expect(
      endDateField.getByText("YYYY-MM-DD 형식이어야 합니다.")
    ).toBeVisible();

    await expect(companyField.getByRole("combobox")).toHaveClass(
      /border-destructive/
    );
    await expect(
      startDateField.locator("input").locator("xpath=..")
    ).toHaveClass(/border-destructive/);
    await expect(
      endDateField.locator("input").locator("xpath=..")
    ).toHaveClass(/border-destructive/);

    await expect(page.getByText("Please check your input.")).toBeVisible();

    // 저장 버튼을 눌러도 client 검증만 발생 — 네트워크 쓰기 요청 자체가 없어야 한다.
    expect(leaked, `차단되지 않은 쓰기 요청 발생: ${leaked.join(", ")}`).toEqual(
      []
    );
  });

  test("BE 4xx 거부 — 에러 토스트를 표시하고 생성 폼을 유지한다", async ({
    page,
  }) => {
    const leaked = await installWriteGuard(page);
    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/charter-reservation", { waitUntil: "domcontentloaded" });

    await clickNewCharterInList(page);
    await fillCompany(page);
    await fillDate(page, "Start Date *", futureDate(60));
    await fillDate(page, "End Date *", futureDate(61));

    const rejectMessage = "이 거래처는 계약 보류 상태라 신규 생성이 불가합니다.";
    await page.route(
      (url) => url.pathname === RESERVATION_PATH,
      async (route) => {
        const req = route.request();
        if (req.method() === "GET") {
          await route.fallback();
          return;
        }
        if (req.method() === "POST") {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({ message: rejectMessage }),
          });
          return;
        }
        await route.fallback();
      }
    );

    await page.getByTestId("reservation-save-button").click();

    await expect(page.getByText(rejectMessage)).toBeVisible();
    // 실패 시 onSaved() 가 호출되지 않으므로 생성 폼 그대로 유지된다.
    await expect(
      page.getByRole("heading", { name: "New Charter" })
    ).toBeVisible();
    await expect(page.getByTestId("reservation-save-button")).toBeEnabled();

    expect(leaked, `차단되지 않은 쓰기 요청 발생: ${leaked.join(", ")}`).toEqual(
      []
    );
  });
});
