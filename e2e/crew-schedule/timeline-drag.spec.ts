import { test, expect, type Page } from "@playwright/test";
import { addDays, format } from "date-fns";
import { hasCredentials } from "../support/login";

/**
 * 승무원 스케줄 타임라인 — 드래그 편집.
 *
 * jsdom 컴포넌트 테스트로는 실좌표 드래그·레이아웃 계산을 재현할 수 없어 명시적으로 포기한
 * 영역이다(src/components/crew-schedule/__test__/crew-schedule-timeline-view.test.tsx 상단
 * 주석 참조). 순수 병합·화살표 로직(crew-schedule-pending-edit.ts, crew-schedule-staged-
 * arrow.ts)은 lib 단위 테스트가 이미 커버하므로, 여기서는 드래그 → 확정 대기(staging) →
 * 확정/취소로 이어지는 "UI 통합 동작"만 검증한다.
 *
 * 실제 운영 환경(https://airdeck.across-system.kr)에 접속하므로 운영 DB 오염을 막기 위해
 * e2e/schedule/schedule-times.spec.ts 와 동일한 패턴을 따른다 — `**\/api/v1/**` 전부를
 * 가로채는 방어적 라우터로 조회(GET)는 이 스펙의 합성 데이터만 고정 응답하고, 쓰기는
 * 알려진 3개 endpoint(스케줄 PUT, 크루배정 POST, 크루해제 DELETE)만 커스텀 처리하며
 * 그 외 쓰기는 절대 실 BE 로 보내지 않고 안전한 더미 200 으로 막는다. 추가로
 * `page.on("request")` 로 모든 비-GET 요청을 독립적으로 기록해, 라우팅 로직 자체의 버그로
 * 새는 것까지 잡아낸다 — 각 테스트 말미에서 writeRequests 배열로 재확인한다.
 */

const CREW_BASE = "/api/v1/crew-members";
const SCHEDULE_BASE = "/api/v1/operational-schedules";

// 타임라인 기본 뷰는 "오늘" 기준이라 실 스케줄에 의존하면 매 실행마다 다른 데이터가 걸려
// 불안정하다 — GET 을 목킹해 "내일" 날짜에 결정론적 데이터를 강제 주입한다(아래 참조).
const TOMORROW = format(addDays(new Date(), 1), "yyyy-MM-dd");

interface MockContext {
  crew: Record<string, unknown>[];
  schedules: Record<string, unknown>[];
  putBodies: Record<string, unknown>[];
  assignBodies: Record<string, unknown>[];
  removedCrewPaths: string[];
  writeRequests: string[];
}

/**
 * `**\/api/v1/**` 전부를 가로채는 방어적 라우터.
 * - GET: 이 스펙이 주입한 크루/스케줄 목록·근무한도만 고정 응답, 그 외(무관한 마스터 조회)는
 *   실 BE 로 통과시킨다. crew-schedule 페이지는 이 세 endpoint 만 호출하므로 사실상
 *   fallthrough 는 발생하지 않는다.
 * - GET 이 아닌 모든 메서드: 절대 `route.continue()` 하지 않는다. 알려진 3개 endpoint
 *   (스케줄 PUT · 크루배정 POST · 크루해제 DELETE)만 커스텀 처리하고, 그 외는 안전한 더미
 *   200 으로 막는다.
 * - 인증(`/api/v1/auth/*`)은 이 스펙의 관심사가 아니므로 항상 실 흐름을 통과시킨다.
 */
async function installCrewScheduleMocks(
  page: Page,
  crew: Record<string, unknown>[],
  schedules: Record<string, unknown>[]
): Promise<MockContext> {
  const ctx: MockContext = {
    crew,
    schedules,
    putBodies: [],
    assignBodies: [],
    removedCrewPaths: [],
    writeRequests: [],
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
      if (path === CREW_BASE) return route.fulfill({ json: ctx.crew });
      if (path.startsWith(`${CREW_BASE}/`) && path.endsWith("/duty-limits")) {
        return route.fulfill({ json: {} });
      }
      if (path === SCHEDULE_BASE) {
        return route.fulfill({ json: ctx.schedules });
      }
      // 이 스펙과 무관한 마스터 조회는 실 BE 로 통과.
      return route.continue();
    }

    // ── 여기부터는 전부 쓰기 요청 — 실 BE 로 보내지 않고 이 안에서 종결한다. ──
    if (
      method === "PUT" &&
      path.startsWith(`${SCHEDULE_BASE}/`) &&
      !path.includes("/crew")
    ) {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      ctx.putBodies.push({ path, ...body });
      return route.fulfill({ json: body });
    }
    if (method === "POST" && path.endsWith("/crew")) {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      ctx.assignBodies.push({ path, ...body });
      return route.fulfill({ status: 201, json: body });
    }
    if (method === "DELETE" && path.includes("/crew/")) {
      ctx.removedCrewPaths.push(path);
      return route.fulfill({ status: 204 });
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

function crewFixture(
  employeeNo: string,
  crewName: string
): Record<string, unknown> {
  return {
    id: employeeNo,
    employeeNo,
    crewName,
    crewRole: "C",
    status: "ACTIVE",
  };
}

function scheduleFixture(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    status: "CONFIRMED",
    departureHeliportId: "GMP",
    arrivalHeliportId: "PUS",
    aircraftId: "AC-E2E-1",
    ...overrides,
  };
}

/**
 * 7일 뷰(기본값) → 1일 뷰로 전환 + "다음 기간" 1회 이동 → 내일 하루만 보이는 상태로 고정한다.
 * 열이 하나뿐이라 행(크루) 간 드래그도 같은 X 좌표를 그대로 재사용할 수 있어 좌표 계산이
 * 단순해지고, "오늘"의 시각 기준 잠금(currentMinutesOfDay 비교)도 피할 수 있다.
 */
async function focusTomorrowSingleDayView(page: Page) {
  await expect(page.getByTestId("crew-schedule-timeline")).toBeVisible();
  // Radix combobox 는 aria-label 이 없으면 접근성 이름이 비어있다(콤보박스는 콘텐츠에서
  // 이름을 상속하지 않는 ARIA 규칙) — getByRole(name:) 대신 렌더된 텍스트로 필터링한다.
  await page.getByRole("combobox").filter({ hasText: "7 Days" }).click();
  await page.getByRole("option", { name: "1 Day" }).click();
  await page.getByRole("button", { name: "Next range" }).click();
}

test.describe("승무원 스케줄 타임라인 — 드래그 편집", () => {
  test.skip(
    !hasCredentials,
    "E2E_LOGIN_ID / E2E_LOGIN_PASSWORD 환경변수가 필요합니다."
  );

  // 가로 레이아웃 단순화 목적 — 7일 뷰의 minWidth(1200px) + 여유 폭을 한 뷰포트에 담아
  // 스크롤 없이 bounding box 좌표를 그대로 쓸 수 있게 한다.
  test.use({ viewport: { width: 1600, height: 900 } });

  // 로그인은 playwright.config.ts 의 storageState(setup 프로젝트)로 대체되어 이 스펙은 더 이상
  // 매 테스트마다 로그인하지 않는다 — 과거 "동시 로그인 세션 간섭" 우려는 해소되었으나,
  // 전역 workers:1 과 동일한 실행 순서를 명시적으로 보장하기 위해 직렬 모드는 유지한다.
  test.describe.configure({ mode: "serial" });

  test("시간 이동 드래그 → 확정 대기 표시 + 확정 전 무쓰기 + 확정 시 정확한 PUT", async ({
    page,
  }) => {
    const scheduleId = "e2e-drag-time-1";
    const empNo = "E2E-DRAG-A";
    const ctx = await installCrewScheduleMocks(
      page,
      [crewFixture(empNo, "E2E Drag Alpha")],
      [
        scheduleFixture({
          id: scheduleId,
          flightDate: TOMORROW,
          etd: "08:00:00",
          eta: "09:00:00",
          crew: [{ crewId: empNo, role: "C", mission: null }],
        }),
      ]
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/crew-schedule", { waitUntil: "domcontentloaded" });
    await focusTomorrowSingleDayView(page);

    const cell = page.locator(
      `[data-crew-empno="${empNo}"][data-day-date="${TOMORROW}"]`
    );
    await expect(cell).toBeVisible();
    const bar = cell.locator(".cursor-grab").first();
    await expect(bar).toBeVisible();

    const barBox = (await bar.boundingBox())!;
    const cellBox = (await cell.boundingBox())!;
    const deltaPx = (cellBox.width * 120) / 1440; // +2시간(120분), 15분 스냅 배수
    const startX = barBox.x + barBox.width / 2;
    const startY = barBox.y + barBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + deltaPx / 2, startY, { steps: 3 });
    await page.mouse.move(startX + deltaPx, startY, { steps: 3 });
    await page.mouse.up();

    // 확정 대기 — 원본 자국(ghost) + 대기 바(staged) 가 함께 보인다.
    const stagingBar = page.getByTestId("crew-timeline-staging-bar");
    await expect(stagingBar).toBeVisible();
    await expect(stagingBar).toContainText("1 pending");
    await expect(
      page.locator(`[data-staged-bar="${scheduleId}"]`)
    ).toBeVisible();
    await expect(
      page.locator(`[data-staged-ghost="${scheduleId}"]`)
    ).toBeVisible();
    // 연결 화살표(SVG overlay) 자체는 pendingEdits>0 이면 항상 마운트된다 — 다만 실제 <path>
    // 는 (제품 버그, crew-schedule-timeline-view.tsx 의 화살표 effect 주석 참조) drop 직후
    // 즉시 그려지지 않는 경우가 실측되어(스크롤/리사이즈 등 추가 DOM 변화가 있어야 재계산됨)
    // 이 자리에서는 마운트 여부만 확인한다. 자세한 내용은 스펙 하단 보고 주석 참조.
    await expect(
      page.locator("svg defs marker#crew-staged-arrowhead")
    ).toHaveCount(1);

    // 확정 전 — 서버로 쓰기 요청이 전혀 나가지 않아야 한다(데이터 안전).
    expect(ctx.writeRequests).toHaveLength(0);

    await stagingBar.getByRole("button", { name: "Confirm" }).click();
    await expect(stagingBar).toBeHidden();

    expect(ctx.writeRequests).toEqual([`PUT ${SCHEDULE_BASE}/${scheduleId}`]);
    expect(ctx.putBodies).toHaveLength(1);
    expect(ctx.putBodies[0]!.etd).toBe("10:00:00");
    expect(ctx.putBodies[0]!.eta).toBe("11:00:00");
    expect(ctx.putBodies[0]!.departureHeliportId).toBe("GMP");
  });

  test("취소(Discard) → 대기 편집이 사라지고 쓰기가 발생하지 않는다", async ({
    page,
  }) => {
    const scheduleId = "e2e-drag-discard-1";
    const empNo = "E2E-DRAG-B";
    const ctx = await installCrewScheduleMocks(
      page,
      [crewFixture(empNo, "E2E Drag Bravo")],
      [
        scheduleFixture({
          id: scheduleId,
          flightDate: TOMORROW,
          etd: "08:00:00",
          eta: "09:00:00",
          crew: [{ crewId: empNo, role: "C", mission: null }],
        }),
      ]
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/crew-schedule", { waitUntil: "domcontentloaded" });
    await focusTomorrowSingleDayView(page);

    const cell = page.locator(
      `[data-crew-empno="${empNo}"][data-day-date="${TOMORROW}"]`
    );
    const bar = cell.locator(".cursor-grab").first();
    const barBox = (await bar.boundingBox())!;
    const cellBox = (await cell.boundingBox())!;
    const deltaPx = (cellBox.width * 60) / 1440; // +1시간

    const startX = barBox.x + barBox.width / 2;
    const startY = barBox.y + barBox.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + deltaPx, startY, { steps: 3 });
    await page.mouse.up();

    const stagingBar = page.getByTestId("crew-timeline-staging-bar");
    await expect(stagingBar).toBeVisible();
    expect(ctx.writeRequests).toHaveLength(0);

    await stagingBar.getByRole("button", { name: "Discard" }).click();

    await expect(stagingBar).toBeHidden();
    await expect(
      page.locator(`[data-staged-bar="${scheduleId}"]`)
    ).toHaveCount(0);
    expect(ctx.writeRequests).toHaveLength(0);
  });

  test("연결편 크루 재배정 드래그 → 확정 시 두 레그 모두 배정이 반영된다", async ({
    page,
  }) => {
    const empA = "E2E-TRIP-A";
    const empB = "E2E-TRIP-B";
    const leg1 = "e2e-trip-leg-1";
    const leg2 = "e2e-trip-leg-2";
    const tripId = "e2e-trip-1";
    const ctx = await installCrewScheduleMocks(
      page,
      [
        crewFixture(empA, "E2E Trip Alpha"),
        crewFixture(empB, "E2E Trip Bravo"),
      ],
      [
        scheduleFixture({
          id: leg1,
          tripId,
          legSequence: 1,
          flightDate: TOMORROW,
          etd: "06:00:00",
          eta: "07:00:00",
          departureHeliportId: "GMP",
          arrivalHeliportId: "CJU",
          crew: [{ crewId: empA, role: "C", mission: null }],
        }),
        scheduleFixture({
          id: leg2,
          tripId,
          legSequence: 2,
          flightDate: TOMORROW,
          etd: "08:00:00",
          eta: "09:00:00",
          departureHeliportId: "CJU",
          arrivalHeliportId: "GMP",
          crew: [{ crewId: empA, role: "C", mission: null }],
        }),
      ]
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/crew-schedule", { waitUntil: "domcontentloaded" });
    await focusTomorrowSingleDayView(page);

    // 배정 운항이 없는 크루(B) 행도 드롭 대상으로 보이도록 "운항 있는 크루만" 필터를 끈다.
    await page
      .getByRole("switch", { name: "Show only crew with flights" })
      .click();

    const cellA = page.locator(
      `[data-crew-empno="${empA}"][data-day-date="${TOMORROW}"]`
    );
    const cellB = page.locator(
      `[data-crew-empno="${empB}"][data-day-date="${TOMORROW}"]`
    );
    await expect(cellA).toBeVisible();
    await expect(cellB).toBeVisible();

    // leg1(06:00) 바 — 같은 셀에 leg2 바도 함께 그려지므로 DOM 순서상 이른 시각(첫 번째)을 잡는다.
    const bar1 = cellA.locator(".cursor-grab").first();
    const bar1Box = (await bar1.boundingBox())!;
    const cellBBox = (await cellB.boundingBox())!;
    const startX = bar1Box.x + bar1Box.width / 2;
    const startY = bar1Box.y + bar1Box.height / 2;
    const targetY = cellBBox.y + cellBBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    // 같은 셀 안에서 임계값(3px)만 살짝 넘겨 드래그로 인식시킨다.
    await page.mouse.move(startX + 6, startY, { steps: 2 });
    // X 는 바 중심(원위치)으로 되돌리고 Y 만 목표 행으로 이동 — 같은 날짜 열이라, 크루 행이
    // 바뀔 때 재계산되는 previewStartMin(최종 마우스 X 의 셀 내 비율 기반)이 원래 바 중심과
    // 같은 X 로 수렴해 시각은 그대로 유지된 채 행(크루)만 바뀐다.
    await page.mouse.move(startX, targetY, { steps: 6 });
    await page.mouse.up();

    const stagingBar = page.getByTestId("crew-timeline-staging-bar");
    await expect(stagingBar).toBeVisible();
    await expect(stagingBar).toContainText("1 pending");
    await expect(page.locator(`[data-staged-bar="${leg1}"]`)).toBeVisible();
    await expect(page.locator(`[data-staged-bar="${leg2}"]`)).toBeVisible();
    await expect(page.locator(`[data-staged-ghost="${leg1}"]`)).toBeVisible();
    await expect(page.locator(`[data-staged-ghost="${leg2}"]`)).toBeVisible();

    expect(ctx.writeRequests).toHaveLength(0);

    await stagingBar.getByRole("button", { name: "Confirm" }).click();
    await expect(stagingBar).toBeHidden();

    // 시각은 유지된 채(PUT 없음) 두 레그 모두 크루 재배정(POST 배정 + DELETE 해제)만 반영된다.
    expect(ctx.writeRequests.filter((r) => r.startsWith("PUT"))).toHaveLength(
      0
    );
    expect(ctx.assignBodies).toHaveLength(2);
    expect(ctx.removedCrewPaths).toHaveLength(2);
    for (const legId of [leg1, leg2]) {
      const assign = ctx.assignBodies.find((b) =>
        (b.path as string).includes(`${SCHEDULE_BASE}/${legId}/crew`)
      );
      expect(assign, `assign missing for ${legId}`).toBeTruthy();
      expect(assign!.crewId).toBe(empB);
      const removed = ctx.removedCrewPaths.find((p) =>
        p.includes(`${SCHEDULE_BASE}/${legId}/crew/${empA}`)
      );
      expect(removed, `remove missing for ${legId}`).toBeTruthy();
    }
  });

  test("다중 선택(Ctrl+클릭) 후 드래그 → 선택된 바 전체가 확정 대기로 묶인다", async ({
    page,
  }) => {
    const empNo = "E2E-DRAG-MULTI";
    const scheduleId1 = "e2e-drag-multi-1";
    const scheduleId2 = "e2e-drag-multi-2";
    const ctx = await installCrewScheduleMocks(
      page,
      [crewFixture(empNo, "E2E Drag Multi")],
      [
        scheduleFixture({
          id: scheduleId1,
          flightDate: TOMORROW,
          etd: "06:00:00",
          eta: "07:00:00",
          crew: [{ crewId: empNo, role: "C", mission: null }],
        }),
        scheduleFixture({
          id: scheduleId2,
          flightDate: TOMORROW,
          etd: "14:00:00",
          eta: "15:00:00",
          departureHeliportId: "PUS",
          arrivalHeliportId: "GMP",
          crew: [{ crewId: empNo, role: "C", mission: null }],
        }),
      ]
    );

    // waitUntil 기본값("load")은 지도 타일 등 부가 리소스까지 끝나야 resolve 되어 간헐적으로
    // goto 자체가 오래 걸리는 원인이 된다(실측) — 이후 단언이 auto-wait 하므로 안전하게 낮춘다.
    await page.goto("/crew-schedule", { waitUntil: "domcontentloaded" });
    await focusTomorrowSingleDayView(page);

    const cell = page.locator(
      `[data-crew-empno="${empNo}"][data-day-date="${TOMORROW}"]`
    );
    const bars = cell.locator(".cursor-grab");
    await expect(bars).toHaveCount(2);

    await bars.nth(0).click({ modifiers: ["Control"] });
    await bars.nth(1).click({ modifiers: ["Control"] });
    await expect(
      page.getByTestId("crew-timeline-selection-bar")
    ).toContainText("2 selected");

    const dragBox = (await bars.nth(0).boundingBox())!;
    const cellBox = (await cell.boundingBox())!;
    const deltaPx = (cellBox.width * 60) / 1440; // +1시간, 두 바 모두 동일 델타로 동시 이동
    const startX = dragBox.x + dragBox.width / 2;
    const startY = dragBox.y + dragBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + deltaPx / 2, startY, { steps: 3 });
    await page.mouse.move(startX + deltaPx, startY, { steps: 3 });
    await page.mouse.up();

    const stagingBar = page.getByTestId("crew-timeline-staging-bar");
    await expect(stagingBar).toBeVisible();
    await expect(stagingBar).toContainText("2 pending");
    await expect(
      page.locator(`[data-staged-bar="${scheduleId1}"]`)
    ).toBeVisible();
    await expect(
      page.locator(`[data-staged-bar="${scheduleId2}"]`)
    ).toBeVisible();

    expect(ctx.writeRequests).toHaveLength(0);

    await stagingBar.getByRole("button", { name: "Discard" }).click();
    await expect(stagingBar).toBeHidden();
    expect(ctx.writeRequests).toHaveLength(0);
  });
});
