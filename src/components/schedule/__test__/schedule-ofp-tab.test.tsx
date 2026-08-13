/**
 * ScheduleOfpTab — readOnly 누수 회귀 테스트.
 *
 * 대상 결함 패턴(readOnly 누수):
 *   - 조회 전용(readOnly) 컨텍스트에서 작성 액션(PDF 작성 / 저장본 이력)이 노출되면 안 된다.
 *   - readOnly 일 때 레그 표의 입력 셀 편집이 draft 에 반영되면 안 된다
 *     (updateLeg 의 `if (readOnly) return` 가드).
 *
 * 대조군(편집 컨텍스트) 테스트를 함께 둔다 — 동일 데이터에서 편집 모드는 버튼이 노출되고
 * 입력이 반영되어야, readOnly 테스트의 "미노출"이 데이터 부족 때문이 아님이 보장된다.
 */
import React from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { ScheduleOfpTab } from "@/components/schedule/schedule-ofp-tab";

// ─── 외부 의존성 Mock ───────────────────────────────────────────────────────

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...(args as [string])),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn().mockResolvedValue(undefined),
    getBlob: jest.fn().mockResolvedValue(new Blob()),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

// ─── fixture ────────────────────────────────────────────────────────────────
// HL9609 는 W&B 마스터에 제원(DEW/MTOW)이 있어 계산이 성립한다 → PDF 버튼이 disabled 되지 않음.
// tripId 를 채워 ofpId 를 확보해야 "저장본" 이력 popover 가 렌더 대상이 된다.
const SCHEDULE = {
  id: "sch-1",
  aircraftId: "HL9609",
  flightDate: "2026-08-05",
  departureHeliportId: "RKSS",
  arrivalHeliportId: "RKPC",
  etd: "09:00:00",
  eta: "10:00:00",
  passengerCount: 2,
  flightRule: "V",
  legSequence: 1,
  tripId: "ofp-1",
};

const OFP = { id: "ofp-1", ofpNo: "OFP-001", revision: 1 };

const SAVED_DOC = {
  id: "doc-1",
  version: 1,
  originalFilename: "OFP_20260805_1.pdf",
  createdBy: "tester",
  createdAt: "2026-08-05T00:00:00Z",
};

function setupMocks() {
  getMock.mockImplementation((url: string) => {
    if (url === "/api/v1/operational-schedules") return Promise.resolve([SCHEDULE]);
    if (url.startsWith("/api/v1/operational-schedules/"))
      return Promise.resolve(SCHEDULE);
    if (url.startsWith("/api/v1/aircrafts/")) {
      return Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
    }
    if (url.startsWith("/api/v1/ofps/")) return Promise.resolve(OFP);
    if (url.includes("/documents/ofp/") && url.endsWith("/list"))
      return Promise.resolve([SAVED_DOC]);
    return Promise.resolve([]);
  });
  postMock.mockResolvedValue({ id: "ofp-1" });
  putMock.mockResolvedValue({ id: "ofp-1" });
}

/** 레그 표(NumCell) 가 렌더될 때까지 대기. 첫 spinbutton = 1번 레그의 "급유". */
async function waitForLegTable(): Promise<HTMLInputElement[]> {
  await waitFor(() =>
    expect(screen.getAllByRole("spinbutton").length).toBeGreaterThan(0),
  );
  return screen.getAllByRole("spinbutton") as HTMLInputElement[];
}

describe("ScheduleOfpTab — readOnly 누수", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks();
  });

  test("readOnly 렌더 시 작성 액션(PDF 작성·저장본)이 노출되지 않고 레그 입력 편집도 반영되지 않는다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleOfpTab scheduleId="sch-1" readOnly />);
    const inputs = await waitForLegTable();

    // 작성 액션 미노출
    expect(screen.queryByTestId("ofp-pdf-button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("ofp-saved-pdf-button")).not.toBeInTheDocument();

    // 레그 입력 편집 무효 — updateLeg 가 readOnly 가드로 no-op 이라 값이 유지되어야 한다.
    const refuel = inputs[0];
    expect(refuel.value).toBe("0");
    await user.type(refuel, "555");
    await waitFor(() => expect(refuel.value).toBe("0"));
  });

  test("편집(비readOnly) 렌더 시 작성 액션이 노출되고 레그 입력 편집이 반영된다 (대조군)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleOfpTab scheduleId="sch-1" />);
    const inputs = await waitForLegTable();

    expect(screen.getByTestId("ofp-pdf-button")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("ofp-saved-pdf-button")).toBeInTheDocument(),
    );

    const refuel = inputs[0];
    expect(refuel.value).toBe("0");
    await user.type(refuel, "555");
    await waitFor(() => expect(refuel.value).toBe("555"));
  });
});
