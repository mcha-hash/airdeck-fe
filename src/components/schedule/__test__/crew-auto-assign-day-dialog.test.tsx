/**
 * CrewAutoAssignDayDialog — UI 통합 경로 검증.
 *
 * 계산 로직(planDayAutoAssign) 자체는 src/lib/__test__/crew-auto-assign-day.test.ts 가
 * 이미 순수 함수 레벨로 전수 커버한다. 이 파일의 책임은 "그 계산 결과가 화면에 올바르게
 * 반영되는가"와 "사용자 조작(좌석 클릭/비우기/적용/되돌리기)이 실제 API 호출로 이어지는가" 이다.
 */
import { screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { CrewAutoAssignDayDialog } from "@/components/schedule/crew-auto-assign-day-dialog";
import {
  NO_CANDIDATE_REASON,
  OVERRIDE_HATECREW_WARNING,
  OVERRIDE_DUPLICATE_SEAT_WARNING,
} from "@/lib/crew-auto-assign-day";
import { translate } from "@/lib/i18n";
import type { Schedule } from "@/services/schedule";
import type { Crew } from "@/services/crew";

// ─── 외부 의존성 Mock ───────────────────────────────────────────────────────

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    loading: jest.fn(),
  },
}));

// ─── 픽스처 헬퍼 — src/lib/__test__/crew-auto-assign-day.test.ts 의 mk/mkCrew 와 동일 규약 ──

function mkSchedule(p: {
  id: string;
  tripId?: string;
  legSequence?: number;
  flightDate?: string;
  etd?: string;
  eta?: string;
  crew?: { crewId: string; mission: string; role?: string }[];
  status?: string;
}): Schedule {
  return {
    id: p.id,
    tripId: p.tripId,
    legSequence: p.legSequence,
    flightDate: p.flightDate ?? "2026-08-05",
    etd: p.etd,
    eta: p.eta,
    crew: p.crew ?? [],
    callsign: p.id,
    status: p.status,
    departureHeliportId: "RKSS",
    arrivalHeliportId: "RKPC",
  } as unknown as Schedule;
}

function mkCrew(p: {
  employeeNo: string;
  crewName?: string;
  availableMission?: string[];
  hatecrew?: string[];
  status?: string;
}): Crew {
  const availableMission = p.availableMission ?? ["C", "F"];
  return {
    employeeNo: p.employeeNo,
    crewName: p.crewName ?? p.employeeNo,
    crewRole: availableMission[0],
    availableMission,
    hatecrew: p.hatecrew ?? [],
    status: p.status ?? "ACTIVE",
  } as unknown as Crew;
}

/** CrewCombobox(useCrewList) 가 팝오버 오픈 시 쏘는 /crew-members 호출을 crewMaster 로 응답 */
function mockCrewMembersEndpoint(crewMaster: Crew[]) {
  getMock.mockImplementation((url: string) => {
    if (url.includes("/crew-members")) return Promise.resolve(crewMaster);
    return Promise.resolve([]);
  });
}

function renderDialog(props: {
  daySchedules: Schedule[];
  crewMaster: Crew[];
  onOpenChange?: (open: boolean) => void;
  dateLabel?: string;
}) {
  mockCrewMembersEndpoint(props.crewMaster);
  return renderWithProviders(
    <CrewAutoAssignDayDialog
      open
      onOpenChange={props.onOpenChange ?? jest.fn()}
      dateLabel={props.dateLabel ?? "2026-08-05"}
      daySchedules={props.daySchedules}
      crewMaster={props.crewMaster}
    />,
    { defaultLang: "ko" },
  );
}

function findRowByText(text: string): HTMLElement {
  const rows = screen.getAllByRole("row");
  const row = rows.find((r) => r.textContent?.includes(text));
  if (!row) throw new Error(`row with "${text}" not found`);
  return row;
}

beforeEach(() => {
  getMock.mockReset();
  postMock.mockReset();
  putMock.mockReset();
  deleteMock.mockReset();
});

describe("CrewAutoAssignDayDialog — 빈 상태", () => {
  test("결손 스케줄이 없으면 안내 문구를 표시하고 적용 버튼이 비활성화된다", async () => {
    renderDialog({ daySchedules: [], crewMaster: [] });

    await waitFor(() => {
      expect(screen.getByText("결손 좌석이 없습니다.")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "적용 (0)" })).toBeDisabled();
  });
});

describe("CrewAutoAssignDayDialog — 계산 결과 렌더링", () => {
  test("planned 좌석은 좌석 배지 + 이름으로 표시되고 적용 버튼 카운트에 반영된다", async () => {
    const s1 = mkSchedule({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster = [
      mkCrew({ employeeNo: "C1", crewName: "Alice", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", crewName: "Frank", availableMission: ["F"] }),
    ];
    renderDialog({ daySchedules: [s1], crewMaster });

    await waitFor(() => {
      expect(document.querySelector('[data-slot="dialog-description"]')?.textContent).toContain(
        "결손 편 1건",
      );
    });

    const row = findRowByText("S1");
    expect(within(row).getByText("Alice")).toBeInTheDocument();
    expect(within(row).getByText("Frank")).toBeInTheDocument();
    // 좌석 배지 — planned 셀에만 렌더되는 C/F 글자 배지.
    expect(within(row).getByText("C")).toBeInTheDocument();
    expect(within(row).getByText("F")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "적용 (2)" })).toBeEnabled();
  });

  test("기존 배정(existing) 좌석은 편집 불가하며 '(기존)' 라벨이 붙는다", async () => {
    const s1 = mkSchedule({
      id: "S1",
      etd: "08:00",
      eta: "09:00",
      crew: [{ crewId: "W1", mission: "C", role: "C" }],
    });
    const crewMaster = [
      mkCrew({ employeeNo: "W1", crewName: "William", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", crewName: "Frank", availableMission: ["F"] }),
    ];
    renderDialog({ daySchedules: [s1], crewMaster });

    const row = await waitFor(() => findRowByText("S1"));
    const cells = within(row).getAllByRole("cell");
    const cCell = cells[2];
    const fCell = cells[3];

    expect(within(cCell).getByText("William")).toBeInTheDocument();
    expect(within(cCell).getByText("(기존)")).toBeInTheDocument();
    expect(within(cCell).queryByTestId("crew-auto-assign-seat-trigger")).toBeNull();

    // F 는 결손이라 편집 가능 — 트리거 버튼이 렌더된다.
    expect(within(fCell).getByTestId("crew-auto-assign-seat-trigger")).toBeInTheDocument();
  });

  test("후보 소진(unassignable) 좌석은 '-' 로 표시되고 안내 문구·팝오버 사유가 노출된다", async () => {
    const s1 = mkSchedule({ id: "S1", etd: "08:00", eta: "09:00" });
    // F 자격을 가진 후보가 crewMaster 에 아예 없다 → F 는 NO_CANDIDATE_REASON 으로 미배정.
    const crewMaster = [mkCrew({ employeeNo: "C1", crewName: "Alice", availableMission: ["C"] })];
    renderDialog({ daySchedules: [s1], crewMaster });

    const row = await waitFor(() => findRowByText("S1"));
    const cells = within(row).getAllByRole("cell");
    const fCell = cells[3];
    expect(within(fCell).getByText("-")).toBeInTheDocument();

    // 요약 경고 문구 — 사용자가 몇 개 좌석이 스킵됐는지 즉시 알 수 있어야 한다.
    expect(
      screen.getByText("1개 좌석은 후보가 없어 배정되지 않습니다."),
    ).toBeInTheDocument();

    // 팝오버를 열면 구체적인 미배정 사유가 노출된다.
    fireEvent.click(within(fCell).getByTestId("crew-auto-assign-seat-trigger"));
    const popover = await screen.findByTestId("crew-auto-assign-seat-popover");
    expect(within(popover).getByText(translate("ko", NO_CANDIDATE_REASON))).toBeInTheDocument();
  });
});

describe("CrewAutoAssignDayDialog — 사용자 조작", () => {
  test("좌석을 수동으로 다른 후보로 변경하면 '(수동)' 라벨이 붙고 화면에 즉시 반영된다", async () => {
    const user = userEvent.setup();
    const s1 = mkSchedule({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster = [
      mkCrew({ employeeNo: "C1", crewName: "Alice", availableMission: ["C"] }),
      mkCrew({ employeeNo: "C2", crewName: "Bob", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", crewName: "Frank", availableMission: ["F"] }),
    ];
    renderDialog({ daySchedules: [s1], crewMaster });

    const row = await waitFor(() => findRowByText("S1"));
    // 자동배정 기본값 — 동률(0시간)이면 사번 오름차순이라 Alice(C1) 가 먼저 채워진다.
    expect(within(row).getByText("Alice")).toBeInTheDocument();

    const cCell = within(row).getAllByRole("cell")[2];
    fireEvent.click(within(cCell).getByTestId("crew-auto-assign-seat-trigger"));
    const popover = await screen.findByTestId("crew-auto-assign-seat-popover");
    await user.click(within(popover).getByRole("button", { name: /Bob/ }));

    await waitFor(() => {
      const updatedRow = findRowByText("S1");
      expect(within(updatedRow).getByText("Bob")).toBeInTheDocument();
      expect(within(updatedRow).getByText("(수동)")).toBeInTheDocument();
    });
  });

  test("좌석을 비우면(cleared) '비움' 으로 표시되고 적용 대상에서 제외된다", async () => {
    const s1 = mkSchedule({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster = [
      mkCrew({ employeeNo: "C1", crewName: "Alice", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", crewName: "Frank", availableMission: ["F"] }),
    ];
    renderDialog({ daySchedules: [s1], crewMaster });

    await waitFor(() => expect(screen.getByRole("button", { name: "적용 (2)" })).toBeEnabled());

    const row = findRowByText("S1");
    const cCell = within(row).getAllByRole("cell")[2];
    fireEvent.click(within(cCell).getByTestId("crew-auto-assign-seat-trigger"));
    const popover = await screen.findByTestId("crew-auto-assign-seat-popover");
    await userEvent.setup().click(within(popover).getByRole("button", { name: "비우기" }));

    await waitFor(() => {
      const updatedRow = findRowByText("S1");
      const updatedCCell = within(updatedRow).getAllByRole("cell")[2];
      expect(within(updatedCCell).getByText("비움")).toBeInTheDocument();
    });
    // C 좌석이 빠져 적용 대상은 F 1건만 남는다.
    expect(screen.getByRole("button", { name: "적용 (1)" })).toBeInTheDocument();
  });

  test("수동 지정이 동승 금지(hatecrew) 충돌을 일으키면 자동배정과 달리 차단하지 않고 경고만 노출한다", async () => {
    const user = userEvent.setup();
    // F 는 두 편 모두 이미 채워둬(existing) 이 테스트가 C 좌석의 hatecrew override 에만 집중되게 한다.
    const leg1 = mkSchedule({
      id: "S1",
      etd: "08:00",
      eta: "09:00",
      crew: [{ crewId: "F0", mission: "F" }],
    });
    const leg2 = mkSchedule({
      id: "S2",
      etd: "10:00",
      eta: "11:00",
      crew: [{ crewId: "F0", mission: "F" }],
    });
    const crewMaster = [
      mkCrew({ employeeNo: "F0", crewName: "Fiona", availableMission: ["F"] }),
      mkCrew({
        employeeNo: "AAA",
        crewName: "Alice",
        availableMission: ["C"],
        hatecrew: ["BBB"],
      }),
      mkCrew({ employeeNo: "BBB", crewName: "Bob", availableMission: ["C"] }),
    ];
    renderDialog({ daySchedules: [leg1, leg2], crewMaster });

    // 자동배정 기본값 — S2 는 AAA 와 hatecrew 인 BBB 가 배제되어 AAA 가 재배정된다(차단 없이 회피).
    await waitFor(() => {
      const row2 = findRowByText("S2");
      expect(within(row2).getByText("Alice")).toBeInTheDocument();
    });
    expect(
      screen.queryByText(translate("ko", OVERRIDE_HATECREW_WARNING)),
    ).not.toBeInTheDocument();

    // 사용자가 S2 의 C 좌석에 Bob(hatecrew 충돌)을 직접 지정한다 — 자동배정과 달리 막지 않는다.
    const row2 = findRowByText("S2");
    const cCell = within(row2).getAllByRole("cell")[2];
    fireEvent.click(within(cCell).getByTestId("crew-auto-assign-seat-trigger"));
    const popover = await screen.findByTestId("crew-auto-assign-seat-popover");
    await user.click(within(popover).getByRole("button", { name: /Bob/ }));

    await waitFor(() => {
      const updatedRow = findRowByText("S2");
      expect(within(updatedRow).getByText("Bob")).toBeInTheDocument();
      expect(within(updatedRow).getByText("(수동)")).toBeInTheDocument();
    });

    // 팝오버를 다시 열면 배정은 유지된 채 경고 사유가 노출된다(차단이 아니라 advisory).
    const updatedRow = findRowByText("S2");
    const updatedCCell = within(updatedRow).getAllByRole("cell")[2];
    fireEvent.click(within(updatedCCell).getByTestId("crew-auto-assign-seat-trigger"));
    const reopenedPopover = await screen.findByTestId("crew-auto-assign-seat-popover");
    expect(within(reopenedPopover).getByText(translate("ko", OVERRIDE_HATECREW_WARNING))).toBeInTheDocument();
  });

  test("이미 같은 편 다른 좌석에 배정된 인원을 수동 지정하면 중복 경고를 노출한다", async () => {
    const user = userEvent.setup();
    const s1 = mkSchedule({ id: "S1", etd: "08:00", eta: "09:00" });
    // 후보가 X 뿐이라 C 는 자동으로 X 로 채워진다 — F 후보 풀에도 같은 X 가 나타난다
    // (availableMission 이 C/F 둘 다이므로 두 좌석 후보 목록에 모두 포함).
    const crewMaster = [
      mkCrew({ employeeNo: "X", crewName: "Xavier", availableMission: ["C", "F"] }),
    ];
    renderDialog({ daySchedules: [s1], crewMaster });

    const row = await waitFor(() => findRowByText("S1"));
    expect(within(row).getByText("Xavier")).toBeInTheDocument();

    // 사용자가 F 좌석에도 같은 Xavier 를 직접 지정한다 — 한 사람이 같은 편의 기장·부기장을
    // 겸할 수 없으므로 물리적으로 불가능한 배정이지만, 수동 지정은 막지 않고 경고만 표시한다.
    const fCell = within(row).getAllByRole("cell")[3];
    fireEvent.click(within(fCell).getByTestId("crew-auto-assign-seat-trigger"));
    const popover = await screen.findByTestId("crew-auto-assign-seat-popover");
    await user.click(within(popover).getByRole("button", { name: /Xavier/ }));

    await waitFor(() => {
      const updatedRow = findRowByText("S1");
      const updatedFCell = within(updatedRow).getAllByRole("cell")[3];
      expect(within(updatedFCell).getByText("Xavier")).toBeInTheDocument();
      expect(within(updatedFCell).getByText("(수동)")).toBeInTheDocument();
    });

    // 팝오버를 다시 열면 배정은 유지된 채 중복 경고 사유가 노출된다.
    const updatedRow = findRowByText("S1");
    const updatedFCell = within(updatedRow).getAllByRole("cell")[3];
    fireEvent.click(within(updatedFCell).getByTestId("crew-auto-assign-seat-trigger"));
    const reopenedPopover = await screen.findByTestId("crew-auto-assign-seat-popover");
    expect(
      within(reopenedPopover).getByText(translate("ko", OVERRIDE_DUPLICATE_SEAT_WARNING)),
    ).toBeInTheDocument();
  });
});

describe("CrewAutoAssignDayDialog — 적용/되돌리기", () => {
  test("적용 버튼 클릭 시 (수동 변경 포함) 계획대로 assignCrew 를 호출하고, 되돌리기 시 removeCrew 를 호출한다", async () => {
    const user = userEvent.setup();
    const s1 = mkSchedule({ id: "S1", etd: "08:00", eta: "09:00" });
    const crewMaster = [
      mkCrew({ employeeNo: "C1", crewName: "Alice", availableMission: ["C"] }),
      mkCrew({ employeeNo: "C2", crewName: "Bob", availableMission: ["C"] }),
      mkCrew({ employeeNo: "F1", crewName: "Frank", availableMission: ["F"] }),
    ];
    postMock.mockResolvedValue({});
    deleteMock.mockResolvedValue(undefined);
    const onOpenChange = jest.fn();
    renderDialog({ daySchedules: [s1], crewMaster, onOpenChange });

    // 자동배정 기본값(Alice)을 사용자가 Bob 으로 수동 변경 — 이 값이 그대로 API 호출에 반영돼야 한다.
    const row = await waitFor(() => findRowByText("S1"));
    const cCell = within(row).getAllByRole("cell")[2];
    fireEvent.click(within(cCell).getByTestId("crew-auto-assign-seat-trigger"));
    const popover = await screen.findByTestId("crew-auto-assign-seat-popover");
    await user.click(within(popover).getByRole("button", { name: /Bob/ }));
    await waitFor(() => {
      expect(within(findRowByText("S1")).getByText("Bob")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "적용 (2)" }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith(
        "/api/v1/operational-schedules/S1/crew",
        { crewId: "C2", role: "C", mission: "C" },
        expect.objectContaining({ skipErrorToast: true }),
      );
    });
    expect(postMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/S1/crew",
      { crewId: "F1", role: "F", mission: "F" },
      expect.objectContaining({ skipErrorToast: true }),
    );

    const undoButton = await screen.findByRole("button", { name: /되돌리기/ });
    await user.click(undoButton);

    await waitFor(() => {
      expect(deleteMock).toHaveBeenCalledWith(
        "/api/v1/operational-schedules/S1/crew/C2",
        expect.objectContaining({ skipErrorToast: true }),
      );
    });
    expect(deleteMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules/S1/crew/F1",
      expect.objectContaining({ skipErrorToast: true }),
    );
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
