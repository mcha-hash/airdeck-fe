/**
 * ScheduleOpsTab — 이착륙 수행자 카드 회귀 테스트.
 *
 * - 수행자 입력란은 운항 후 로그북 기준 입력이라 엔진 시각·연료량 아래 별도 카드에 둔다.
 * - 저장값이 없을 때 미리 채워진 기장 기본값도 바로 저장할 수 있어야 한다.
 */
import React from "react";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { Tabs } from "@/components/ui/tabs";
import { ScheduleOpsTab } from "@/components/schedule/schedule-ops-tab";

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: jest.fn().mockResolvedValue([]),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

const noop = () => {};
const noopAsync = async () => {};

type Props = React.ComponentProps<typeof ScheduleOpsTab>;

function makeProps(overrides: Partial<Props> = {}): Props {
  return {
    isCreating: false,
    scheduleId: "sch-1",
    atd: "",
    ata: "",
    onAtdChange: noop,
    onAtaChange: noop,
    currentNormalizedStatus: "FINISHED",
    departureOverdue: false,
    arrivalOverdue: false,
    savedAtd: "",
    savedAta: "",
    scheduledEtd: "09:00",
    scheduledEta: "10:00",
    onRecordTimes: noop,
    onClearAtd: noop,
    onClearAta: noop,
    isTimesPending: false,
    // 저장값 없음 + 기장(P001) 기본값이 채워진 상태
    takeoffBy: "P001",
    takeoffCount: "",
    onTakeoffByChange: noop,
    onTakeoffCountChange: noop,
    landingBy: "P001",
    landingCount: "",
    onLandingByChange: noop,
    onLandingCountChange: noop,
    onRecordPerformers: noop,
    isPerformersPending: false,
    savedTakeoffBy: "",
    savedTakeoffCount: "",
    savedLandingBy: "",
    savedLandingCount: "",
    crews: [{ crewId: "P001", role: "C" }],
    isCrewsPending: false,
    dispatchApproved: true,
    onSetDispatchApproval: noop,
    isDispatchApprovalPending: false,
    delayReason: "",
    onDelayReasonChange: noop,
    showDelayReason: false,
    delayReasonChanged: false,
    onSaveDelayReason: noopAsync,
    isDelayReasonSaving: false,
    cancelReason: "",
    departureFuel: 0,
    arrivalFuel: 0,
    fuelConsumed: 0,
    onDepartureFuelChange: noop,
    onArrivalFuelChange: noop,
    onFuelConsumedChange: noop,
    fuelChanged: false,
    onSaveFuel: noopAsync,
    isFuelSaving: false,
    divertArrivalHeliportId: "",
    onDivertArrivalHeliportIdChange: noop,
    divertReason: "",
    onDivertReasonChange: noop,
    divertChanged: false,
    onSaveDivert: noopAsync,
    isDivertSaving: false,
    heliports: [],
    isHeliportsPending: false,
    engineOn: "",
    engineOff: "",
    onEngineOnChange: noop,
    onEngineOffChange: noop,
    savedEngineOn: "",
    savedEngineOff: "",
    dutyReportTime: "",
    briefingTime: "",
    onDutyReportTimeChange: noop,
    onBriefingTimeChange: noop,
    onRecordEngineTime: noop,
    isEnginePending: false,
    engineChanged: false,
    ...overrides,
  } as Props;
}

function renderTab(overrides: Partial<Props> = {}) {
  return renderWithProviders(
    <Tabs value="ops">
      <ScheduleOpsTab {...makeProps(overrides)} />
    </Tabs>
  );
}

describe("ScheduleOpsTab — 이착륙 수행자 카드", () => {
  it("수행자 카드는 연료량 카드 아래에 있고 수행자 입력란을 담는다", () => {
    renderTab();
    const fuel = screen.getByTestId("schedule-fuel-section");
    const performer = screen.getByTestId("schedule-performer-section");
    expect(
      fuel.compareDocumentPosition(performer) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(performer).toContainElement(screen.getByTestId("takeoff-by-combobox"));
    expect(performer).toContainElement(screen.getByTestId("landing-by-combobox"));
  });

  it("저장값이 없고 기장 기본값이 채워져 있으면 바로 수행자 저장 버튼이 활성", () => {
    renderTab();
    expect(screen.getByTestId("record-performers-button")).toBeEnabled();
  });

  it("저장된 값과 같으면 수행자 저장 버튼이 비활성", () => {
    renderTab({ savedTakeoffBy: "P001", savedLandingBy: "P001" });
    expect(screen.getByTestId("record-performers-button")).toBeDisabled();
  });

  it("수행자 변경은 시각 저장 버튼을 활성화하지 않는다", () => {
    renderTab();
    expect(screen.getByTestId("record-times-button")).toBeDisabled();
  });
});
