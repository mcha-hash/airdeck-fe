import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import EventLogsPage from "@/app/(main)/event-logs/page";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

describe("EventLogsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("빈 목록에서 empty 메시지가 표시된다", async () => {
    getMock.mockResolvedValue([]);

    renderWithProviders(<EventLogsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("event-log-empty")).toBeInTheDocument();
    });
  });

  test("로그 목록이 최신순으로 렌더된다", async () => {
    getMock.mockResolvedValue([
      {
        id: "old",
        title: "Old event",
        eventType: "create",
        severity: "INFO",
        actionAt: "2026-04-20T09:00:00Z",
      },
      {
        id: "new",
        title: "New event",
        eventType: "update",
        severity: "WARNING",
        actionAt: "2026-04-22T12:00:00Z",
      },
    ]);

    renderWithProviders(<EventLogsPage />);

    // 기본 viewMode 가 "grid" 이므로 card 뷰로 전환해야 event-log-card-* testid 가 렌더됨.
    await waitFor(() => {
      expect(screen.getByTestId("event-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("event-log-view-card"));

    await waitFor(() => {
      expect(screen.getByTestId("event-log-card-old")).toBeInTheDocument();
    });
    expect(screen.getByTestId("event-log-card-new")).toBeInTheDocument();
    // 최신순: new 가 먼저 렌더됨
    const cards = [
      screen.getByTestId("event-log-card-new"),
      screen.getByTestId("event-log-card-old"),
    ];
    expect(cards[0].compareDocumentPosition(cards[1])).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  test("keyword 필터 적용 시 매칭 항목만 표시된다", async () => {
    getMock.mockResolvedValue([
      {
        id: "info-1",
        title: "Info event",
        severity: "INFO",
        actionAt: "2026-04-22T10:00:00Z",
      },
      {
        id: "err-1",
        title: "Error event",
        severity: "ERROR",
        actionAt: "2026-04-22T11:00:00Z",
      },
    ]);

    renderWithProviders(<EventLogsPage />);

    // 기본 viewMode 가 "grid" 이므로 card 뷰로 전환.
    await waitFor(() => {
      expect(screen.getByTestId("event-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("event-log-view-card"));

    await waitFor(() => {
      expect(screen.getByTestId("event-log-card-info-1")).toBeInTheDocument();
    });
    expect(screen.getByTestId("event-log-card-err-1")).toBeInTheDocument();

    // keyword 입력 → Search 클릭 (DynamicFilters 는 Search 시점에 필터 적용)
    const input = screen.getByLabelText(/Keyword/);
    fireEvent.change(input, { target: { value: "Error" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));

    await waitFor(() => {
      expect(screen.queryByTestId("event-log-card-info-1")).toBeNull();
    });
    expect(screen.getByTestId("event-log-card-err-1")).toBeInTheDocument();
  });

  test("카드 선택 시 detail 패널이 표시된다", async () => {
    getMock.mockResolvedValueOnce([
      {
        id: "l1",
        title: "Login attempt",
        eventType: "login",
        severity: "INFO",
        sourceTable: "user",
        description: "User logged in",
        actionAt: "2026-04-22T10:00:00Z",
        actionBy: "admin",
      },
    ]);

    renderWithProviders(<EventLogsPage />);

    // 기본 viewMode 가 "grid" 이므로 card 뷰로 전환.
    await waitFor(() => {
      expect(screen.getByTestId("event-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("event-log-view-card"));

    await waitFor(() => {
      expect(screen.getByTestId("event-log-card-l1")).toBeInTheDocument();
    });

    // 상세 조회는 useEventLogDetail 이 한번 더 GET 호출
    getMock.mockResolvedValueOnce({
      id: "l1",
      title: "Login attempt",
      eventType: "login",
      severity: "INFO",
      sourceTable: "user",
      description: "User logged in",
      actionAt: "2026-04-22T10:00:00Z",
      actionBy: "admin",
      ipAddress: "127.0.0.1",
    });

    fireEvent.click(screen.getByTestId("event-log-card-l1"));

    await waitFor(() => {
      expect(screen.getAllByText("Login attempt").length).toBeGreaterThan(0);
    });
    // 상세 패널에 Context 섹션 표시
    expect(screen.getByText("Context")).toBeInTheDocument();
  });
});
