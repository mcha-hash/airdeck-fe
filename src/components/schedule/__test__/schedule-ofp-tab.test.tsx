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

describe("ScheduleOfpTab — 입력값 복원·이전 OFP 불러오기", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks();
  });

  test("이 OFP 에 저장된 레그 입력값으로 표를 복원한다", async () => {
    const base = getMock.getMockImplementation()!;
    getMock.mockImplementation((url: string) =>
      url === "/api/v1/ofps/ofp-1"
        ? Promise.resolve({
            ...OFP,
            legs: [{ scheduleId: "sch-1", sector: "RKSS - RKPC", refuelKg: 700, distanceNm: 40 }],
          })
        : base(url),
    );
    renderWithProviders(<ScheduleOfpTab scheduleId="sch-1" />);
    await waitFor(async () => expect((await waitForLegTable())[0].value).toBe("700"));
  });

  test("구간 순서가 같은 이전 OFP 의 노선 고정값을 불러온다", async () => {
    const user = userEvent.setup();
    const base = getMock.getMockImplementation()!;
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/documents/ofp/list") {
        return Promise.resolve([
          { ofpId: "other", createdAt: "2026-08-03T00:00:00Z" },
          { ofpId: "old-1", createdAt: "2026-08-04T00:00:00Z" },
        ]);
      }
      if (url === "/api/v1/ofps/other") {
        return Promise.resolve({ id: "other", legs: [{ sector: "RKSS - RKBE", refuelKg: 1 }] });
      }
      if (url === "/api/v1/ofps/old-1") {
        return Promise.resolve({
          id: "old-1",
          members: [{ flightDate: "2026-08-04" }],
          legs: [{ sector: "RKSS - RKPC", refuelKg: 900, distanceNm: 55, pax: 9 }],
        });
      }
      return base(url);
    });
    renderWithProviders(<ScheduleOfpTab scheduleId="sch-1" />);
    await waitForLegTable();

    await user.click(screen.getByTestId("ofp-load-previous-button"));
    // 구간 순서가 다른 OFP(other)는 목록에서 빠진다
    const pick = await screen.findByTestId("ofp-previous-old-1");
    expect(screen.queryByTestId("ofp-previous-other")).not.toBeInTheDocument();
    await user.click(pick);
    await waitFor(() => expect(screen.getAllByRole("spinbutton")[0]).toHaveValue(900));
    // 승객은 그날 값이라 복사하지 않는다 (스케줄 passengerCount=2 유지)
    expect(screen.getAllByRole("spinbutton").some((el) => (el as HTMLInputElement).value === "9")).toBe(false);
  });
});
