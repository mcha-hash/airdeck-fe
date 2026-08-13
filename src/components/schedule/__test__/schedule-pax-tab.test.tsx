/**
 * SchedulePaxTab — 편집 컨트롤 게이팅 회귀 테스트.
 *
 * ⚠ 이 컴포넌트는 `readOnly` prop 을 갖지 않는다(2026-08-13 확인 — 파일 내 `readOnly` 는
 * 메일 본문 미리보기 Textarea 의 HTML 속성뿐). 편집 가능 여부는 아래 두 prop 이 대신 결정하며,
 * "조회 컨텍스트로 재사용할 때 편집 컨트롤이 새어 나가는가"라는 동일 유형의 회귀를 만든다.
 *
 *   - `isCreating` — 스케줄 미저장 상태. 추가 폼·명단·PDF/메일 액션 전체가 안내 문구로 대체된다.
 *   - `onUpdate`   — 미전달 시 행 편집 버튼 미노출(기존 호출처 호환). 전달 시에만 노출.
 *
 * 각 케이스마다 대조군을 함께 둔다 — 동일 데이터에서 편집 모드는 노출되어야 "미노출"이
 * 데이터 부족 때문이 아님이 보장된다.
 */
import React from "react";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { Tabs } from "@/components/ui/tabs";
import { SchedulePaxTab } from "@/components/schedule/schedule-pax-tab";
import type { SchedulePassengerEntry } from "@/services/schedule";
import type { Passenger } from "@/services/passenger";

// ─── 외부 의존성 Mock ───────────────────────────────────────────────────────
// 탭 내부의 마스터 조회(VIP 유형·회사·헬리포트·첨부 문서 등)는 전부 빈 목록으로 둔다.
// 검증 대상은 prop 으로 주입되는 명단과 편집 컨트롤 노출 여부다.

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...(args as [string])),
    post: jest.fn().mockResolvedValue({}),
    put: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue(undefined),
    getBlob: jest.fn().mockResolvedValue(new Blob()),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

// ─── fixture ────────────────────────────────────────────────────────────────

const PASSENGER_MASTER: (Passenger & { id: string })[] = [
  {
    id: "hong@example.com",
    email: "hong@example.com",
    passengerName: "홍길동",
    weightKg: 70,
  } as Passenger & { id: string },
];

const ENTRIES: SchedulePassengerEntry[] = [
  {
    passengerId: "hong@example.com",
    passengerName: "홍길동",
    seatNo: "1A",
    passengerWeight: 70,
    baggageWeight: 10,
  } as SchedulePassengerEntry,
];

type PaxTabProps = React.ComponentProps<typeof SchedulePaxTab>;

function renderPaxTab(override: Partial<PaxTabProps> = {}) {
  const props: PaxTabProps = {
    isCreating: false,
    scheduleId: "sch-1",
    passengers: ENTRIES,
    availablePassengers: PASSENGER_MASTER,
    passengerList: PASSENGER_MASTER,
    isPassengerListPending: false,
    onAdd: jest.fn().mockResolvedValue(undefined),
    onRemove: jest.fn(),
    isAddPending: false,
    ...override,
  };
  // TabsContent 는 Tabs(Root) 컨텍스트 안에서만 렌더된다.
  return renderWithProviders(
    <Tabs value="pax">
      <SchedulePaxTab {...props} />
    </Tabs>,
  );
}

describe("SchedulePaxTab — isCreating 편집 컨트롤 게이팅", () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue([]);
  });

  test("isCreating 이면 추가 폼·명단·행 액션이 모두 사라지고 저장 안내만 남는다", () => {
    renderPaxTab({ isCreating: true, onUpdate: jest.fn() });

    expect(screen.getByTestId("schedule-pax-pending-create")).toBeInTheDocument();
    expect(screen.queryByTestId("add-passenger-button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("passenger-picker")).not.toBeInTheDocument();
    // 명단 행 자체가 렌더되지 않으므로 편집/제거 액션도 도달 불가여야 한다.
    expect(
      screen.queryByTestId(`passenger-row-${ENTRIES[0].passengerId}`),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId(`edit-passenger-button-${ENTRIES[0].passengerId}`),
    ).not.toBeInTheDocument();
  });

  test("isCreating 이 아니면 동일 데이터에서 추가 폼과 명단 행이 노출된다 (대조군)", () => {
    renderPaxTab({ isCreating: false, onUpdate: jest.fn() });

    expect(
      screen.queryByTestId("schedule-pax-pending-create"),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("add-passenger-button")).toBeInTheDocument();
    expect(screen.getByTestId("passenger-picker")).toBeInTheDocument();
    expect(
      screen.getByTestId(`passenger-row-${ENTRIES[0].passengerId}`),
    ).toBeInTheDocument();
  });
});

describe("SchedulePaxTab — onUpdate 미전달 시 행 편집 버튼 게이팅", () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue([]);
  });

  test("onUpdate 미전달이면 행 편집 버튼이 노출되지 않는다 (제거 버튼은 유지)", () => {
    renderPaxTab({ onUpdate: undefined });

    const row = screen.getByTestId(`passenger-row-${ENTRIES[0].passengerId}`);
    expect(
      screen.queryByTestId(`edit-passenger-button-${ENTRIES[0].passengerId}`),
    ).not.toBeInTheDocument();
    // 액션 열은 남아 있어야 한다 — 행 전체가 사라져 통과하는 위양성 방지.
    expect(row.querySelectorAll("button").length).toBe(1);
  });

  test("onUpdate 전달이면 행 편집 버튼이 노출된다 (대조군)", () => {
    renderPaxTab({ onUpdate: jest.fn().mockResolvedValue(undefined) });

    expect(
      screen.getByTestId(`edit-passenger-button-${ENTRIES[0].passengerId}`),
    ).toBeInTheDocument();
  });
});
