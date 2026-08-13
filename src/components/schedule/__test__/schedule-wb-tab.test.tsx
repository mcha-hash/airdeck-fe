/**
 * ScheduleWbTab — readOnly 누수 회귀 테스트.
 *
 * 대상 결함 패턴(readOnly 누수):
 *   - 조회 전용(readOnly) 컨텍스트(documentation/wb 페이지)에서 액션 헤더의 편집 액션
 *     (저장 / PDF 미리보기)과 첨부 PDF 삭제 버튼이 노출되면 안 된다. 다운로드(읽기)는 유지.
 *   - EmptyState 의 "W&B 생성" 버튼도 readOnly 에서 노출되면 안 된다.
 *
 * 각 케이스마다 대조군(편집 컨텍스트)을 함께 둔다 — 동일 데이터에서 편집 모드는 노출되어야
 * readOnly 의 "미노출"이 데이터 부족 때문이 아님이 보장된다.
 */
import React from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { ScheduleWbTab } from "@/components/schedule/schedule-wb-tab";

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

const SCHEDULE = {
  id: "sch-1",
  scheduleNo: "KE-0001",
  aircraftId: "HL9609",
  flightDate: "2026-08-05",
};

const WB_V1 = {
  id: "wb-1",
  version: 1,
  createdAt: "2026-08-01T00:00:00Z",
  calculatedBy: "tester",
  load: {
    fuelKg: 500,
    baggageKg: 40,
    paxZones: [
      { zone: "fwd", count: 2 },
      { zone: "mid", count: 1 },
      { zone: "aft", count: 0 },
    ],
  },
};

const WB_FILE = {
  id: "file-1",
  originalFilename: "WB_20260805_1.pdf",
  createdAt: "2026-08-05T00:00:00Z",
  fileSize: 2048,
};

/** versions/files 를 비우면 EmptyState 경로가 된다. */
function setupMocks(opts: { versions: unknown[]; files: unknown[] }) {
  getMock.mockImplementation((url: string) => {
    if (url === "/api/v1/weight-balances/sch-1/versions")
      return Promise.resolve(opts.versions);
    if (url === "/api/v1/weight-balances/sch-1") {
      return opts.versions.length > 0
        ? Promise.resolve(WB_V1)
        : Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
    }
    if (url === "/api/v1/documents/wb/sch-1/list")
      return Promise.resolve(opts.files);
    if (url === "/api/v1/operational-schedules")
      return Promise.resolve([SCHEDULE]);
    return Promise.resolve([]);
  });
  postMock.mockResolvedValue({ id: "wb-1", version: 1 });
  putMock.mockResolvedValue({ id: "wb-1", version: 1 });
}

/** 첨부 PDF 목록 popover 를 열고 파일 행을 반환. */
async function openFileRow(
  user: ReturnType<typeof userEvent.setup>,
): Promise<HTMLElement> {
  const trigger = await screen.findByTestId("wb-pdf-popover-trigger");
  await waitFor(() => expect(trigger).not.toBeDisabled());
  await user.click(trigger);
  return screen.findByTestId(`wb-file-row-${WB_FILE.id}`);
}

describe("ScheduleWbTab — readOnly 누수 (액션 헤더 · 첨부 PDF)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks({ versions: [WB_V1], files: [WB_FILE] });
  });

  test("readOnly 렌더 시 저장·PDF 미리보기 액션과 첨부 삭제 버튼이 노출되지 않고 다운로드만 남는다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleWbTab scheduleId="sch-1" readOnly />);

    await screen.findByTestId("wb-action-bar");
    // 버전 이력이 도착해 액션 헤더가 완전히 렌더된 뒤 판정 (미노출이 로딩 지연 때문이 아님을 보장).
    await waitFor(() =>
      expect(screen.getByTestId("wb-version-select-trigger")).toHaveTextContent(
        "rev 1",
      ),
    );

    expect(screen.queryByTestId("wb-save-button")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("wb-preview-pdf-button"),
    ).not.toBeInTheDocument();

    const row = await openFileRow(user);
    // 읽기 액션(다운로드)은 유지, 편집 액션(삭제)만 사라져야 한다.
    expect(within(row).getByTitle("Download")).toBeInTheDocument();
    expect(within(row).queryByTitle("Delete")).not.toBeInTheDocument();
  });

  test("편집(비readOnly) 렌더 시 저장·PDF 미리보기 액션과 첨부 삭제 버튼이 모두 노출된다 (대조군)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleWbTab scheduleId="sch-1" />);

    await screen.findByTestId("wb-action-bar");
    // 계산기가 액션을 emit 한 뒤에야 저장/미리보기 버튼이 렌더된다.
    await waitFor(() =>
      expect(screen.getByTestId("wb-save-button")).toBeInTheDocument(),
    );
    expect(screen.getByTestId("wb-preview-pdf-button")).toBeInTheDocument();

    const row = await openFileRow(user);
    expect(within(row).getByTitle("Download")).toBeInTheDocument();
    expect(within(row).getByTitle("Delete")).toBeInTheDocument();
  });
});

describe("ScheduleWbTab — readOnly 누수 (EmptyState 생성 버튼)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks({ versions: [], files: [] });
  });

  test("readOnly 렌더 시 EmptyState 의 'W&B 생성' 버튼이 노출되지 않는다", async () => {
    renderWithProviders(<ScheduleWbTab scheduleId="sch-1" readOnly />);
    await screen.findByTestId("wb-empty-state");
    expect(screen.queryByTestId("wb-create-button")).not.toBeInTheDocument();
  });

  test("편집(비readOnly) 렌더 시 EmptyState 의 'W&B 생성' 버튼이 노출된다 (대조군)", async () => {
    renderWithProviders(<ScheduleWbTab scheduleId="sch-1" />);
    await screen.findByTestId("wb-empty-state");
    expect(screen.getByTestId("wb-create-button")).toBeInTheDocument();
  });
});
