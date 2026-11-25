/**
 * FleetScheduleTimelineView — readOnly 누수 검증 (docs/16 §4 A).
 *
 * 이 컴포넌트는 편집(드래그 이동·멀티선택·스테이징 확정) 기능을 가진 타임라인을
 * 조회 전용 컨텍스트에서도 재사용한다. readOnly 가 새면 조회 화면에서 스케줄이
 * 드래그·선택되고 하단 확정 바까지 뜨므로, 아래 두 지점을 고정한다.
 *
 *   1) isScheduleLocked 의 `if (readOnly) return true` — 바 자체가 잠긴 상태로 렌더
 *   2) 하단 floating 바의 `!readOnly &&` 가드 — 선택/스테이징 액션 바 미노출
 *
 * 대조군(비readOnly) 테스트를 함께 둔다. 그게 없으면 "원래 아무 일도 안 일어나는
 * 조작"을 검증하는 껍데기 테스트와 구분되지 않는다.
 *
 * 드래그 이동 자체는 jsdom 이 레이아웃(getBoundingClientRect)을 계산하지 않아
 * 재현이 불가능하므로 제외했다 — readOnly 판정 지점은 드래그 시작 이전의
 * isScheduleLocked 이라 Ctrl+클릭 경로만으로 동일한 분기를 통과한다.
 */
import { screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addWeeks, format, startOfWeek } from "date-fns";
import { renderWithProviders } from "@/__test-utils__/render";
import { FleetScheduleTimelineView } from "@/components/fleet-schedule/fleet-schedule-timeline-view";
import type { Aircraft } from "@/services/aircraft";
import type { Schedule } from "@/services/schedule";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

// FlightPopover / CrewAssignMiniDialog 의 useCrewList 등 — 바 잠금 검증에 응답 내용이
// 관여하지 않으므로 전부 빈 값.
beforeEach(() => {
  getMock.mockReset();
  getMock.mockImplementation(() => Promise.resolve([]));
});

// "다음 기간" 클릭 한 번으로 이동하는 다음 주 월요일 — 항상 오늘보다 미래라
// isScheduleLocked 의 과거/경과 시각 잠금과 무관한 안정적 기준일.
const NEXT_MONDAY = startOfWeek(addWeeks(new Date(), 1), { weekStartsOn: 1 });
const DAY1 = format(NEXT_MONDAY, "yyyy-MM-dd");

const AIRCRAFT: Aircraft = {
  registrationNo: "HL9609",
  aircraftType: "AW139",
  aircraftModel: "AW139",
  status: "AVAILABLE",
} as Aircraft;

// CONFIRMED = LOCKED_STATUSES 밖 → readOnly 가 아니면 잠기지 않는다.
function makeSchedule(): Schedule {
  return {
    id: "sch-1",
    flightDate: DAY1,
    etd: "08:00",
    eta: "12:00",
    status: "CONFIRMED",
    aircraftId: "HL9609",
    departureHeliportId: "GMP",
    arrivalHeliportId: "PUS",
    crew: [],
  } as unknown as Schedule;
}

function renderView(readOnly: boolean) {
  return renderWithProviders(
    <FleetScheduleTimelineView
      aircrafts={[AIRCRAFT]}
      schedules={[makeSchedule()]}
      selectedId={null}
      onSelect={jest.fn()}
      readOnly={readOnly}
    />,
  );
}

/** "다음 기간" 버튼 클릭 — 항상 미래인 다음 주로 뷰를 이동시킨다. */
async function goToNextRange(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Next range" }));
}

function getDayCell(container: HTMLElement, regNo: string, dateStr: string) {
  const cell = container.querySelector(
    `[data-aircraft-regno="${regNo}"][data-day-date="${dateStr}"]`,
  );
  expect(cell).toBeTruthy();
  return cell as HTMLElement;
}

/** 셀 안의 스케줄 바 — FlightPopover 트리거(asChild)라 popover-trigger 슬롯을 갖는다. */
function getBar(cell: HTMLElement): HTMLElement {
  const bar = cell.querySelector('[data-slot="popover-trigger"]');
  expect(bar).toBeTruthy();
  return bar as HTMLElement;
}

async function renderAndFindBar(readOnly: boolean) {
  const user = userEvent.setup();
  const { container } = renderView(readOnly);

  await waitFor(() =>
    expect(screen.getByTestId("fleet-schedule-timeline")).toBeInTheDocument(),
  );
  await goToNextRange(user);
  // 기체 행이 렌더됐다는 근거 — showOnlyWithSchedules 필터를 통과했다.
  await waitFor(() => expect(screen.getByText("HL9609")).toBeInTheDocument());

  return { container, cell: getDayCell(container, "HL9609", DAY1) };
}

describe("FleetScheduleTimelineView — readOnly 누수", () => {
  test("readOnly 로 렌더하면 미래·CONFIRMED 스케줄 바도 잠금(cursor-not-allowed) 상태다", async () => {
    const { cell } = await renderAndFindBar(true);

    const bar = getBar(cell);
    expect(bar.className).toContain("cursor-not-allowed");
    expect(bar.className).not.toContain("cursor-grab");
  });

  test("readOnly 에서는 Ctrl+클릭 멀티선택이 동작하지 않고 하단 선택 액션 바도 뜨지 않는다", async () => {
    const { cell } = await renderAndFindBar(true);

    fireEvent.mouseDown(getBar(cell), { button: 0, ctrlKey: true });

    expect(getBar(cell).className).not.toContain("ring-2");
    expect(
      screen.queryByTestId("fleet-timeline-selection-bar"),
    ).not.toBeInTheDocument();
  });

  test("[대조군] readOnly 가 아니면 같은 Ctrl+클릭으로 선택되고 하단 액션 바가 뜬다", async () => {
    const { cell } = await renderAndFindBar(false);

    const bar = getBar(cell);
    expect(bar.className).toContain("cursor-grab");

    fireEvent.mouseDown(bar, { button: 0, ctrlKey: true });

    expect(getBar(cell).className).toContain("ring-2");
    expect(
      screen.getByTestId("fleet-timeline-selection-bar"),
    ).toBeInTheDocument();
  });
});

describe("FleetScheduleTimelineView — 훈련·검정비행 SIC 미배정 배지", () => {
  async function renderWithCrew(crew: { crewId: string; role: string; mission: string }[]) {
    const user = userEvent.setup();
    renderWithProviders(
      <FleetScheduleTimelineView
        aircrafts={[AIRCRAFT]}
        schedules={[{ ...makeSchedule(), crew } as unknown as Schedule]}
        selectedId={null}
        onSelect={jest.fn()}
      />,
    );
    await waitFor(() =>
      expect(screen.getByTestId("fleet-schedule-timeline")).toBeInTheDocument(),
    );
    await goToNextRange(user);
    await waitFor(() => expect(screen.getByText("HL9609")).toBeInTheDocument());
  }

  test("교관(T) + 기장(C) 배정이면 SIC 미배정 배지가 뜨지 않는다", async () => {
    await renderWithCrew([
      { crewId: "P001", role: "C", mission: "C" },
      { crewId: "P002", role: "C", mission: "T" },
    ]);
    expect(screen.queryByLabelText("SIC unassigned")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("PIC unassigned")).not.toBeInTheDocument();
  });

  test("기장(C)만 배정이면 SIC 미배정 배지가 뜬다 (대조군)", async () => {
    await renderWithCrew([{ crewId: "P001", role: "C", mission: "C" }]);
    expect(screen.getByLabelText("SIC unassigned")).toBeInTheDocument();
  });
});
