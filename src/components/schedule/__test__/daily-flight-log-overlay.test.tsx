/**
 * DailyFlightLogOverlay (ViewForm) — hydrate 결함 후보 탐지 테스트.
 *
 * 대상 결함 패턴:
 *   2) 필드 부분 유실 — `log` prop → editData/shifts/roster hydrate 시 전 필드가 반영되는지 검증.
 *   2/3) dirty 가드 부재 — FPL/Briefing/W&B 탭은 전부 `dirty` state 로 BE refetch 가 사용자
 *        편집을 덮지 않도록 가드하지만, ViewForm 의 `useEffect(() => { setEditData(...) }, [log])`
 *        에는 그 가드가 없다. `log` prop 이 (내용은 같아도) 새 객체 참조로 재전달되면 — 부모의
 *        재렌더/refetch 로 흔히 발생 — 사용자가 입력 중인 미저장 값이 경고 없이 조용히 초기화된다.
 */
import React from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { DailyFlightLogOverlay } from "@/components/schedule/daily-flight-log-overlay";
import type { DailyFlightLog } from "@/services/daily-flight-log";

const getMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...(args as [string])),
    post: jest.fn().mockResolvedValue({}),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

jest.mock("@/lib/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

beforeEach(() => {
  getMock.mockReset();
  putMock.mockReset();
  getMock.mockResolvedValue([]); // useDocumentList("daily-flight-log", logDate)
  putMock.mockResolvedValue({});
});

const LOG_A: DailyFlightLog = {
  id: "log-1",
  logDate: "2026-08-01",
  totalFlights: 5,
  completedFlights: 4,
  cancelledFlights: 1,
  delayedFlights: 2,
  totalFlightTime: 300,
  totalPassengers: 20,
  totalFuelConsumed: 1000,
  departureWeather: "A_DEP_WX",
  enrouteDestWeather: "A_ENR_WX",
  issues: "A_ISSUES",
  regularRouteNotes: "A_REGULAR",
  trainingCheckNotes: "A_TRAINING",
  charterNotes: "A_CHARTER",
  remarks: "A_REMARKS",
  dutyDispatcher: "A_DISPATCHER",
  dutyManager: "A_MANAGER",
  standbyCrew: JSON.stringify("A_STANDBY"),
  notamInfo: "A_NOTAM",
  handoverNotes: "A_HANDOVER",
  dispatcherShifts: JSON.stringify([
    { shift: "AM", timeRange: "0730~1630", name: "Kim" },
  ]),
  flightCrewRoster: JSON.stringify([{ category: "PIC", crew: "Lee" }]),
} as unknown as DailyFlightLog;

describe("DailyFlightLogOverlay ViewForm — 필드 전수 hydrate (패턴 2)", () => {
  test("log 의 모든 편집 필드 + 교대조/편조 행이 폼에 반영된다", async () => {
    renderWithProviders(
      <DailyFlightLogOverlay
        mode="view"
        log={LOG_A}
        date={null}
        schedules={[]}
        onClose={jest.fn()}
      />,
    );

    await waitFor(() =>
      expect(
        screen.getByTestId("daily-flight-log-overlay-duty-dispatcher"),
      ).toHaveValue("A_DISPATCHER"),
    );
    expect(screen.getByTestId("daily-flight-log-overlay-duty-manager")).toHaveValue(
      "A_MANAGER",
    );
    // standbyCrew 는 parseStandbyCrew 로 역직렬화된 평문이어야 한다 (JSON 문자열 그대로 아님).
    expect(screen.getByTestId("daily-flight-log-overlay-standby-crew")).toHaveValue(
      "A_STANDBY",
    );
    expect(
      screen.getByTestId("daily-flight-log-overlay-regular-route-notes"),
    ).toHaveValue("A_REGULAR");
    expect(
      screen.getByTestId("daily-flight-log-overlay-training-check-notes"),
    ).toHaveValue("A_TRAINING");
    expect(
      screen.getByTestId("daily-flight-log-overlay-charter-notes"),
    ).toHaveValue("A_CHARTER");
    expect(screen.getByTestId("daily-flight-log-overlay-issues")).toHaveValue(
      "A_ISSUES",
    );
    expect(
      screen.getByTestId("daily-flight-log-overlay-departure-weather"),
    ).toHaveValue("A_DEP_WX");
    expect(
      screen.getByTestId("daily-flight-log-overlay-enroute-dest-weather"),
    ).toHaveValue("A_ENR_WX");
    expect(screen.getByTestId("daily-flight-log-overlay-notam-info")).toHaveValue(
      "A_NOTAM",
    );
    expect(screen.getByTestId("daily-flight-log-overlay-remarks")).toHaveValue(
      "A_REMARKS",
    );
    expect(
      screen.getByTestId("daily-flight-log-overlay-handover-notes"),
    ).toHaveValue("A_HANDOVER");

    // 교대조 행 편집기 — dispatcherShifts 역직렬화
    expect(screen.getByDisplayValue("AM")).toBeInTheDocument();
    expect(screen.getByDisplayValue("0730~1630")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Kim")).toBeInTheDocument();

    // 편조 행 편집기 — flightCrewRoster 역직렬화
    expect(screen.getByDisplayValue("PIC")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Lee")).toBeInTheDocument();
  });
});

describe("DailyFlightLogOverlay ViewForm — dirty 가드 부재 (패턴 2, 결함 후보)", () => {
  test("사용자가 편집 중 log prop 이 (동일 내용의) 새 참조로 재전달되면 미저장 입력이 경고 없이 초기화된다", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <DailyFlightLogOverlay
        mode="view"
        log={LOG_A}
        date={null}
        schedules={[]}
        onClose={jest.fn()}
      />,
    );

    const dispatcherInput = await screen.findByTestId(
      "daily-flight-log-overlay-duty-dispatcher",
    );
    await waitFor(() => expect(dispatcherInput).toHaveValue("A_DISPATCHER"));

    // 사용자가 저장하지 않은 상태로 값을 수정 중
    await user.clear(dispatcherInput);
    await user.type(dispatcherInput, "USER TYPED UNSAVED");
    expect(dispatcherInput).toHaveValue("USER TYPED UNSAVED");

    // log 이 새 참조로 바뀌면 editData/shifts/roster 가 무조건 재hydrate 된다.
    // 실사용에서 이 입력이 발생하는 경로는 "다른 날짜의 운항일지 보기 클릭" 하나뿐이다
    // (log 은 React Query 결과가 아니라 클릭 핸들러에서만 세팅되는 로컬 state 스냅샷이라
    //  목록 refetch·창 포커스·부모 리렌더로는 참조가 바뀌지 않는다 — page.tsx:196,239).
    //
    // 주의: 여기에 FPL/Briefing 식 dirty 가드를 넣으면 안 된다. 문서 A→B 전환 시 헤더·logDate·
    // updateMutation 은 B 를 가리키는데 editData 만 A 로 남아, 저장 시 A 의 내용이 B 레코드에
    // 기록되는 교차 오염이 된다. 손실 방지가 필요하면 가드가 아니라 remount + 확인 다이얼로그.
    rerender(
      <DailyFlightLogOverlay
        mode="view"
        log={{ ...LOG_A }}
        date={null}
        schedules={[]}
        onClose={jest.fn()}
      />,
    );

    // 현행 동작: 미저장 입력은 보존되지 않고 새 log 값으로 되돌아간다(닫기·ESC 와 동일 수용 동작).
    await waitFor(() =>
      expect(
        screen.getByTestId("daily-flight-log-overlay-duty-dispatcher"),
      ).toHaveValue("A_DISPATCHER"),
    );
  });
});
