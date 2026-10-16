import { test, expect, type Page } from "@playwright/test";
import { hasCredentials } from "../support/login";

/**
 * P0 — ATD/ATA 실제 운항시각 기록 + 자동 상태 전이 (US-SCH-004, B-012/B-013).
 *
 * daily_operation_log(규제 제출용) 의 원천 데이터라 안전 크리티컬(B-012/013)로 지정된 시나리오.
 * 실제 운영 환경(https://airdeck.across-system.kr)에 접속하므로 운영 DB 오염을 막기 위해
 * 모든 쓰기 요청(POST/PUT/PATCH/DELETE)을 `page.route` 로 가로채 가짜 응답을 돌려준다.
 * 존재하지 않는 합성 scheduleId(SCHEDULE_ID)를 쓰기 때문에, 만에 하나 인터셉트가 새어
 * 실제 BE 로 나가면 그 BE 는 404 를 돌려주고 이 스펙의 성공 흐름(토스트·배지 전이)이
 * 재현되지 않아 테스트 자체가 실패한다 — 통과 자체가 유출이 없었다는 경험적 증거다.
 * 추가로 `page.on("request")` 로 이 스케줄에 대한 비-GET 요청을 전부 기록해, 우리가
 * 의도한 것 외의 요청이 없었는지도 개수로 확인한다(아래 각 테스트 말미).
 */

const SCHEDULE_ID = "e2e-ops-schedule-001";
const API_BASE = "/api/v1/operational-schedules";
const SCHEDULE_NO = "E2E-OPS-0001";

type ScheduleFixture = Record<string, unknown>;

function buildSchedule(): ScheduleFixture {
  return {
    id: SCHEDULE_ID,
    scheduleNo: SCHEDULE_NO,
    status: "CONFIRMED",
    // 오늘(2026-08-05) 기준으로도 절대 ETD/ETA 경과 경고가 뜨지 않도록 먼 미래 날짜 고정.
    flightDate: "2099-01-01",
    aircraftId: "HL9999",
    departureHeliportId: "RKSI",
    arrivalHeliportId: "RKPC",
    etd: "09:00:00",
    eta: "10:00:00",
    atd: null,
    ata: null,
    engineOn: null,
    engineOff: null,
    dutyReportTime: null,
    briefingTime: null,
    takeoffBy: null,
    takeoffCount: null,
    landingBy: null,
    landingCount: null,
    dispatchApproved: false,
    dispatchApprovedAt: null,
    dispatchApprovedBy: null,
    delayYn: false,
    delayReason: null,
    divertedYn: false,
    divertReason: null,
    cancelReason: null,
    departureFuel: 0,
    arrivalFuel: 0,
    fuelConsumed: 0,
    fplId: null,
    wbId: null,
    briefingSheetId: null,
    tripId: null,
    legSequence: null,
    isTerminalLeg: null,
    reservationContractId: null,
    passengerCount: 0,
    // defaultPerformerBy(이착륙 수행자 기본값) 산출용 기장(role=C) — schedule-ops-tab dirty
    // 판정에서 "기본값 그대로면 미변경" 규칙(defaultPerformerBy)을 재현하기 위해 필요.
    crew: [{ crewId: "E2E-PIC", employeeNo: "E2E-PIC", role: "C" }],
    versionNo: 1,
  };
}

interface MockContext {
  schedule: ScheduleFixture;
  operationBodies: Record<string, unknown>[];
  statusBodies: Record<string, unknown>[];
  writeRequests: string[];
  rejectNextOperation: { status: number; message: string } | null;
}

/**
 * `**\/api/v1/**` 전부를 가로채는 방어적 라우터.
 * - GET: 이 스케줄(SCHEDULE_ID) 관련 조회만 고정 응답으로 막고, 그 외(기체·헬리포트 등
 *   마스터 목록)는 실 BE 로 통과시킨다.
 * - GET 이 아닌 모든 메서드: 절대 `route.continue()` 하지 않는다. 알려진 두 endpoint
 *   (operation/status) 만 커스텀 처리하고, 그 외는 안전한 더미 200 으로 막는다.
 * - 인증 refresh(`/api/v1/auth/*`)는 이 스펙의 관심사가 아니므로 항상 실 흐름을 통과시킨다.
 */
async function installScheduleMocks(page: Page): Promise<MockContext> {
  const ctx: MockContext = {
    schedule: buildSchedule(),
    operationBodies: [],
    statusBodies: [],
    writeRequests: [],
    rejectNextOperation: null,
  };

  page.on("request", (req) => {
    const url = req.url();
    if (
      req.method() !== "GET" &&
      url.includes("/api/v1/") &&
      !url.includes("/api/v1/auth/")
    ) {
      ctx.writeRequests.push(`${req.method()} ${new URL(url).pathname}`);
    }
  });

  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const method = req.method();
    const path = new URL(req.url()).pathname;

    if (path.startsWith("/api/v1/auth/")) {
      return route.continue();
    }

    if (method === "GET") {
      if (path === `${API_BASE}/${SCHEDULE_ID}`) {
        return route.fulfill({ json: ctx.schedule });
      }
      if (path === API_BASE) {
        return route.fulfill({ json: [ctx.schedule] });
      }
      if (path === `${API_BASE}/${SCHEDULE_ID}/durations`) {
        return route.fulfill({ json: {} });
      }
      if (path.includes(SCHEDULE_ID)) {
        // 이 스케줄의 crew/passengers/versions/documents 목록 — 빈 배열로 고정.
        return route.fulfill({ json: [] });
      }
      // 이 스케줄과 무관한 마스터 목록(기체·헬리포트·크루·승객)은 실 BE 조회 그대로 허용.
      return route.continue();
    }

    // ── 여기부터는 전부 쓰기 요청 — 실 BE 로 보내지 않고 이 안에서 종결한다. ──
    if (path === `${API_BASE}/${SCHEDULE_ID}/operation` && method === "PATCH") {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      ctx.operationBodies.push(body);
      if (ctx.rejectNextOperation) {
        const { status, message } = ctx.rejectNextOperation;
        ctx.rejectNextOperation = null;
        return route.fulfill({ status, json: { message } });
      }
      if ("atd" in body) ctx.schedule.atd = body.atd;
      if ("ata" in body) ctx.schedule.ata = body.ata;
      return route.fulfill({ json: ctx.schedule });
    }
    if (path === `${API_BASE}/${SCHEDULE_ID}/status` && method === "PATCH") {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      ctx.statusBodies.push(body);
      ctx.schedule.status = body.status;
      return route.fulfill({ json: ctx.schedule });
    }
    // 예상 밖의 쓰기 요청 — 운영 DB 보호를 위한 최종 방어선(안전한 더미 200).
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });

  return ctx;
}

/** /schedule?id=... 로 진입해 상세 패널이 뜨는 것까지 확인한 뒤 Ops 탭으로 전환. */
async function openOpsTab(page: Page) {
  // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
  // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
  await page.goto(`/schedule?id=${SCHEDULE_ID}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByRole("button", { name: SCHEDULE_NO })).toBeVisible();
  await page.getByRole("tab", { name: "Ops", exact: true }).click();
}

/**
 * ATD/ATA 는 자유 텍스트 input 이 아니라 `TimePickerHybrid`(팝오버 + 시/분 목록 클릭) 다.
 * Label 텍스트("ATD"/"ATA")를 기준으로 그 필드가 속한 컨테이너(`space-y-1.5`)를 찾고,
 * 그 안의 HH input 의 형제 button(시계 아이콘 트리거)을 클릭해 팝오버를 연다.
 */
async function pickTime(
  page: Page,
  fieldLabel: "ATD" | "ATA",
  hour: string,
  minute: string
) {
  const field = page
    .getByText(fieldLabel, { exact: true })
    .locator(
      "xpath=ancestor::div[contains(concat(' ', normalize-space(@class), ' '), ' space-y-1.5 ')][1]"
    );
  const trigger = field
    .getByPlaceholder("HH")
    .locator("xpath=preceding-sibling::button[1]");
  await trigger.click();
  await page
    .getByText("Hour", { exact: true })
    .locator("xpath=following-sibling::div[1]")
    .getByText(hour, { exact: true })
    .click();
  await page
    .getByText("Min", { exact: true })
    .locator("xpath=following-sibling::div[1]")
    .getByText(minute, { exact: true })
    .click();
  await page.keyboard.press("Escape");
}

test.describe("ATD/ATA 실제 운항시각 기록 + 자동 상태 전이", () => {
  test.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );

  // 로그인은 playwright.config.ts 의 storageState(setup 프로젝트)로 대체되어 이 스펙은 더 이상
  // 매 테스트마다 로그인하지 않는다 — 과거 "동시 로그인 세션 간섭" 우려는 해소되었으나,
  // 전역 workers:1 과 동일한 실행 순서를 명시적으로 보장하기 위해 직렬 모드는 유지한다.
  test.describe.configure({ mode: "serial" });

  test("ATD 기록 → dirty 판정 → 저장 → 자동 상태전이(CONFIRMED→IN_FLIGHT) → ATA 기록 → 상태전이(→FINISHED)", async ({
    page,
  }) => {
    const ctx = await installScheduleMocks(page);
    await openOpsTab(page);

    const saveButton = page.getByTestId("record-times-button");
    const confirmTransitionButton = page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Change Status" });

    // 이착륙 수행자 기본값(기장)이 미리 채워져 있어도 사용자가 손대지 않았으므로 dirty 아님
    // (defaultPerformerBy 규칙) — 저장 버튼은 비활성 상태여야 한다.
    await expect(saveButton).toBeDisabled();

    // ATA 는 CONFIRMED 상태에서는 아직 입력 불가(ATA_ALLOWED_STATES=IN_FLIGHT/FINISHED) —
    // ATD 만 신규 입력한다.
    await pickTime(page, "ATD", "08", "15");
    await expect(saveButton).toBeEnabled();

    await saveButton.click();
    await expect(page.getByText("Flight times recorded.")).toBeVisible();

    // 변경된 필드(atd)만 body 에 실려야 한다 — takeoffBy/Count 등은 미변경이라 생략되어야 함.
    expect(ctx.operationBodies).toHaveLength(1);
    expect(ctx.operationBodies[0]).toEqual({ atd: "08:15:00" });

    // B-012: ATD 신규 기록 → IN_FLIGHT 전이를 FE 가 제안(컨펌 다이얼로그).
    await expect(confirmTransitionButton).toBeVisible();
    await confirmTransitionButton.click();

    // 전이는 BE 상태변경 endpoint 왕복으로 확정된다(클라이언트 단독 전이가 아님).
    expect(ctx.statusBodies).toHaveLength(1);
    expect(ctx.statusBodies[0]).toMatchObject({ status: "IN_FLIGHT" });
    await expect(page.getByTestId("schedule-status-select")).toContainText(
      "IN FLIGHT"
    );

    // 재조회(refetch) 로 로컬 값이 저장값과 다시 일치 — 저장 버튼 재차 비활성.
    await expect(saveButton).toBeDisabled();

    // IN_FLIGHT 로 전이되어 이제 ATA 입력이 가능하다.
    await pickTime(page, "ATA", "09", "30");
    await expect(saveButton).toBeEnabled();
    await saveButton.click();

    expect(ctx.operationBodies).toHaveLength(2);
    expect(ctx.operationBodies[1]).toEqual({ ata: "09:30:00" });

    // B-013: ATA 신규 기록 → FINISHED 전이 제안.
    await expect(confirmTransitionButton).toBeVisible();
    await confirmTransitionButton.click();

    expect(ctx.statusBodies).toHaveLength(2);
    expect(ctx.statusBodies[1]).toMatchObject({ status: "FINISHED" });
    await expect(page.getByTestId("schedule-status-select")).toContainText(
      "FINISHED"
    );

    // 이 스케줄에 대한 쓰기 요청이 정확히 우리가 목킹한 4건(operation x2 + status x2)뿐인지
    // 확인 — 그 외 유출/누락이 없다는 근거.
    expect(ctx.writeRequests).toHaveLength(4);
    expect(
      ctx.writeRequests.filter((r) => r.endsWith("/operation"))
    ).toHaveLength(2);
    expect(
      ctx.writeRequests.filter((r) => r.endsWith("/status"))
    ).toHaveLength(2);
  });

  test("BE 거부(4xx) 시 에러 토스트 노출 + 로컬 입력 보존", async ({ page }) => {
    const ctx = await installScheduleMocks(page);
    await openOpsTab(page);

    const saveButton = page.getByTestId("record-times-button");

    await pickTime(page, "ATD", "07", "00");
    await expect(saveButton).toBeEnabled();

    ctx.rejectNextOperation = {
      status: 409,
      message: "E2E_REJECT: dispatch approval required.",
    };
    await saveButton.click();

    await expect(
      page.getByText("E2E_REJECT: dispatch approval required.")
    ).toBeVisible();

    // 실패했으므로 자동 상태전이 컨펌 다이얼로그는 뜨지 않아야 한다.
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    // 로컬 입력(atd)은 유지되어 재시도 가능해야 한다 — 여전히 dirty.
    await expect(saveButton).toBeEnabled();

    expect(ctx.writeRequests).toEqual([
      `PATCH ${API_BASE}/${SCHEDULE_ID}/operation`,
    ]);
  });
});
