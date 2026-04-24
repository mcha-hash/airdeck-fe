import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EventLogsPopover } from "@/components/layout/event-logs-popover";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

function renderPopover() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <EventLogsPopover />
    </QueryClientProvider>
  );
}

describe("EventLogsPopover", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("초기 상태: 트리거 버튼이 렌더되고 unread 배지가 없다", async () => {
    getMock.mockResolvedValue([
      {
        id: "l1",
        title: "Read event",
        severity: "INFO",
        isRead: true,
        actionAt: "2026-04-22T10:00:00Z",
      },
    ]);

    renderPopover();

    await waitFor(() => {
      expect(
        screen.getByTestId("event-logs-popover-trigger")
      ).toBeInTheDocument();
    });
    // 전부 읽음 → 배지 없음
    expect(
      screen.queryByTestId("event-logs-popover-badge")
    ).toBeNull();
  });

  test("unread 이벤트가 있으면 트리거에 배지 표시", async () => {
    getMock.mockResolvedValue([
      {
        id: "l1",
        title: "New event",
        severity: "INFO",
        isRead: false,
        actionAt: "2026-04-22T10:00:00Z",
      },
      {
        id: "l2",
        title: "Read event",
        severity: "INFO",
        isRead: true,
        actionAt: "2026-04-21T10:00:00Z",
      },
    ]);

    renderPopover();

    await waitFor(() => {
      const badge = screen.getByTestId("event-logs-popover-badge");
      expect(badge).toBeInTheDocument();
      expect(badge.textContent).toBe("1");
    });
  });

  test("99 초과 시 배지가 '99+' 로 표시된다", async () => {
    const logs = Array.from({ length: 120 }).map((_, i) => ({
      id: `l${i}`,
      title: `Event ${i}`,
      severity: "INFO",
      isRead: false,
      actionAt: `2026-04-22T10:00:00Z`,
    }));
    getMock.mockResolvedValue(logs);

    renderPopover();

    await waitFor(() => {
      expect(screen.getByTestId("event-logs-popover-badge").textContent).toBe(
        "99+"
      );
    });
  });

  test("트리거 클릭 시 팝오버가 열리고 최신순으로 전체 건수를 렌더한다 (스크롤 영역)", async () => {
    const logs = Array.from({ length: 10 }).map((_, i) => ({
      id: `l${i}`,
      title: `Event ${i}`,
      severity: "INFO",
      actionAt: `2026-04-${(20 + i).toString().padStart(2, "0")}T10:00:00Z`,
    }));
    getMock.mockResolvedValue(logs);

    renderPopover();

    await waitFor(() => {
      expect(
        screen.getByTestId("event-logs-popover-trigger")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("event-logs-popover-trigger"));

    await waitFor(() => {
      // l9 가 가장 최신 → 보임
      expect(
        screen.getByTestId("event-logs-popover-row-l9")
      ).toBeInTheDocument();
    });
    // 전체 10건 모두 DOM 에 렌더됨 (ScrollArea 로 표시)
    expect(screen.getByTestId("event-logs-popover-row-l0")).toBeInTheDocument();
    expect(screen.getByTestId("event-logs-popover-row-l5")).toBeInTheDocument();
  });

  test("빈 결과에서 empty 메시지", async () => {
    getMock.mockResolvedValue([]);

    renderPopover();

    await waitFor(() => {
      expect(
        screen.getByTestId("event-logs-popover-trigger")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("event-logs-popover-trigger"));

    await waitFor(() => {
      expect(
        screen.getByTestId("event-logs-popover-empty")
      ).toBeInTheDocument();
    });
  });

  test("View All 링크가 /event-logs 로 연결된다", async () => {
    getMock.mockResolvedValue([]);

    renderPopover();

    await waitFor(() => {
      expect(
        screen.getByTestId("event-logs-popover-trigger")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("event-logs-popover-trigger"));

    await waitFor(() => {
      expect(
        screen.getByTestId("event-logs-popover-view-all")
      ).toBeInTheDocument();
    });
    const link = screen.getByTestId("event-logs-popover-view-all");
    expect(link.tagName.toLowerCase()).toBe("a");
    expect(link.getAttribute("href")).toBe("/event-logs");
  });
});
