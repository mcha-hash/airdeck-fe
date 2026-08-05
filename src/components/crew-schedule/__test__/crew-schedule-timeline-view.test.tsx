/**
 * CrewScheduleTimelineView — 바 렌더링·다중선택(Ctrl+클릭)·휴식 블록 표시 검증.
 *
 * 드래그 편집·확정 대기(pending)·연결 화살표는 jsdom 재현이 비현실적이라 제외했다
 * (관련 순수 로직은 lib/crew-schedule-pending-edit.ts, lib/crew-schedule-staged-arrow.ts
 * 테스트가 이미 커버). 선택 키 생성/토글 로직 자체(barSelectionKey/toggleBarSelection)도
 * lib/__test__/crew-schedule-selection.test.ts 가 이미 커버하므로, 여기서는 그 결과가
 * 바의 ring 클래스로 실제 반영되는지만 확인한다.
 *
 * jsdom 은 레이아웃을 계산하지 않으므로 BarCallsignLabel(ResizeObserver 실측 기반 텍스트)은
 * 항상 "hidden" 모드로 남는다 — 바 식별은 시각 텍스트가 아니라 data-crew-empno/data-day-date
 * 속성과 className(색상 토큰·cursor-grab) 으로 수행한다.
 */
import { screen, fireEvent, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addDays, addWeeks, format, startOfWeek } from "date-fns";
import { renderWithProviders } from "@/__test-utils__/render";
import { CrewScheduleTimelineView } from "@/components/crew-schedule/crew-schedule-timeline-view";
import type { Crew } from "@/services/crew";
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

// FlightPopover(useCrewList) + duty-limits fan-out(useCrewDutyLimitsSummary) 가 내부에서
// 호출하는 GET 요청들 — 바 렌더/선택/휴식 블록 검증에는 응답 내용이 관여하지 않으므로 전부 빈 값.
beforeEach(() => {
  getMock.mockReset();
  getMock.mockImplementation((url: string) => {
    if (url.includes("/duty-limits")) return Promise.resolve({});
    return Promise.resolve([]);
  });
});

// "다음 기간" 클릭 한 번으로 이동하는 다음 주 월요일 — 항상 오늘보다 미래라
// isScheduleLocked(과거/오늘 경과 시각 잠금) 영향을 받지 않는 안정적인 테스트 기준일.
const NEXT_MONDAY = startOfWeek(addWeeks(new Date(), 1), { weekStartsOn: 1 });
const DAY1 = format(NEXT_MONDAY, "yyyy-MM-dd");
const DAY2 = format(addDays(NEXT_MONDAY, 1), "yyyy-MM-dd");

const crewMember: Crew = {
  id: "c1",
  employeeNo: "EMP001",
  crewName: "Kim Test",
  crewRole: "C",
  status: "ACTIVE",
} as Crew;

function makeSchedule(): Schedule {
  return {
    id: "sch-1",
    flightDate: DAY1,
    etd: "08:00",
    eta: "20:00", // 12h — showText 임계값(90분) 초과
    status: "CONFIRMED",
    departureHeliportId: "GMP",
    arrivalHeliportId: "PUS",
    crew: [{ crewId: "EMP001", role: "C" }],
  } as unknown as Schedule;
}

/** "다음 기간" 버튼 클릭 — 항상 미래인 다음 주로 뷰를 이동시킨다. */
async function goToNextRange(user: ReturnType<typeof userEvent.setup>) {
  const nextBtn = screen.getByRole("button", { name: "Next range" });
  await user.click(nextBtn);
}

function getDayCell(container: HTMLElement, empNo: string, dateStr: string) {
  const cell = container.querySelector(
    `[data-crew-empno="${empNo}"][data-day-date="${dateStr}"]`,
  );
  expect(cell).toBeTruthy();
  return cell as HTMLElement;
}

function getBar(cell: HTMLElement): HTMLElement {
  const bar = cell.querySelector(".cursor-grab");
  expect(bar).toBeTruthy();
  return bar as HTMLElement;
}

describe("CrewScheduleTimelineView — 바 렌더링", () => {
  test("스케줄이 해당 크루 행·날짜 셀에 상태색 바로 렌더된다", async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();
    const { container } = renderWithProviders(
      <CrewScheduleTimelineView
        crew={[crewMember]}
        schedules={[makeSchedule()]}
        selectedId={null}
        onSelect={onSelect}
      />,
    );

    await waitFor(() =>
      expect(screen.getByTestId("crew-schedule-timeline")).toBeInTheDocument(),
    );
    await goToNextRange(user);

    // 크루 행 자체(이름/사번)가 렌더되는지 — showOnlyWithFlights 필터를 통과했다는 근거.
    await waitFor(() => {
      expect(screen.getByText("Kim Test")).toBeInTheDocument();
    });

    const cell = getDayCell(container, "EMP001", DAY1);
    const bar = getBar(cell);

    // CONFIRMED 상태 색 토큰 (timeline-primitives TIMELINE_BAR_COLORS.CONFIRMED)
    expect(bar.className).toContain("bg-blue-500/30");
    expect(bar.className).toContain("border-blue-600/70");
    // 미래 날짜 + CONFIRMED → 잠금 아님 → 선택 전에는 ring 없음
    expect(bar.className).not.toContain("ring-2 ring-ring");
  });
});

describe("CrewScheduleTimelineView — Ctrl+클릭 다중선택 토글", () => {
  test("Ctrl+클릭으로 선택되면 ring 이 표시되고, 다시 누르면 해제된다", async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();
    const { container } = renderWithProviders(
      <CrewScheduleTimelineView
        crew={[crewMember]}
        schedules={[makeSchedule()]}
        selectedId={null}
        onSelect={onSelect}
      />,
    );

    await waitFor(() =>
      expect(screen.getByTestId("crew-schedule-timeline")).toBeInTheDocument(),
    );
    await goToNextRange(user);
    await waitFor(() => {
      expect(screen.getByText("Kim Test")).toBeInTheDocument();
    });

    const cell = getDayCell(container, "EMP001", DAY1);
    let bar = getBar(cell);
    expect(bar.className).not.toContain("ring-2");

    fireEvent.mouseDown(bar, { button: 0, ctrlKey: true });
    bar = getBar(cell);
    expect(bar.className).toContain("ring-2");
    expect(bar.className).toContain("ring-ring");

    fireEvent.mouseDown(bar, { button: 0, ctrlKey: true });
    bar = getBar(cell);
    expect(bar.className).not.toContain("ring-2 ring-ring");

    // Ctrl+클릭 선택 토글은 onSelect(크루 행 클릭 콜백)를 호출하지 않는다 — 별개 상호작용.
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("CrewScheduleTimelineView — 휴식 블록", () => {
  test("ETA 이후 12h 휴식(BE 값 없을 때 폴백)이 블록으로 표시되고, 자정을 넘긴 구간은 다음 날 셀로 이어진다", async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(
      <CrewScheduleTimelineView
        crew={[crewMember]}
        schedules={[makeSchedule()]}
        selectedId={null}
        onSelect={jest.fn()}
      />,
    );

    await waitFor(() =>
      expect(screen.getByTestId("crew-schedule-timeline")).toBeInTheDocument(),
    );
    await goToNextRange(user);
    await waitFor(() => {
      expect(screen.getByText("Kim Test")).toBeInTheDocument();
    });

    // ETA 20:00(1200분) + REST_MINUTES(720분, BE 값 없어 폴백) = 종료 1920분(자정+8h).
    // 당일 셀: 1200~1440분(240분) 구간, 다음날 셀: 0~480분(480분) overflow 구간.
    const day1Cell = getDayCell(container, "EMP001", DAY1);
    const restBlocks = Array.from(
      day1Cell.querySelectorAll(".border-dashed"),
    ) as HTMLElement[];
    expect(restBlocks).toHaveLength(1);
    expect(parseFloat(restBlocks[0].style.left)).toBeCloseTo((1200 / 1440) * 100);
    expect(parseFloat(restBlocks[0].style.width)).toBeCloseTo((240 / 1440) * 100);

    const day2Cell = getDayCell(container, "EMP001", DAY2);
    const overflowBlocks = Array.from(
      day2Cell.querySelectorAll(".border-dashed"),
    ) as HTMLElement[];
    expect(overflowBlocks).toHaveLength(1);
    expect(parseFloat(overflowBlocks[0].style.left)).toBeCloseTo(0);
    expect(parseFloat(overflowBlocks[0].style.width)).toBeCloseTo((480 / 1440) * 100);

    // 휴식 시간 라벨("12시간 휴식" / "12h rest") — 7일 뷰 + 90분 이상 조각에만 표시.
    // 당일 조각(240분)엔 표시, overflow 조각(480분)도 90분 이상이라 표시된다.
    expect(within(day1Cell).getByText(/12h rest/i)).toBeInTheDocument();
    expect(within(day2Cell).getByText(/12h rest/i)).toBeInTheDocument();
  });
});
