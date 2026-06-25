import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import TransactionLogsPage from "@/app/(main)/transaction-logs/page";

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

// 페이지가 마운트되면 list / endpoints 두 GET 이 동시에 발생.
// (action enum 은 정적 상수라 더 이상 GET 하지 않음)
// getMock 은 path 별로 분기 응답을 돌려준다.
function setGetRouter(
  responses: Partial<{
    list: unknown;
    endpoints: unknown;
    history: unknown;
  }>,
) {
  getMock.mockImplementation((path: string) => {
    if (path === "/api/v1/system/transaction-logs/endpoints") {
      return Promise.resolve(responses.endpoints ?? []);
    }
    if (path === "/api/v1/system/transaction-logs/history") {
      return Promise.resolve(responses.history ?? []);
    }
    if (path === "/api/v1/system/transaction-logs") {
      return Promise.resolve(responses.list ?? []);
    }
    return Promise.resolve([]);
  });
}

describe("TransactionLogsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("빈 목록에서 empty 메시지가 표시된다", async () => {
    setGetRouter({ list: [] });

    renderWithProviders(<TransactionLogsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-empty")).toBeInTheDocument();
    });
  });

  test("로그 목록이 최신순으로 렌더된다 (card view)", async () => {
    setGetRouter({
      list: [
        {
          id: "old",
          endpoint: "/api/v1/x",
          action: "POST",
          time: "2026-04-20T09:00:00Z",
          userId: "u1",
        },
        {
          id: "new",
          endpoint: "/api/v1/y",
          action: "DELETE",
          time: "2026-04-22T12:00:00Z",
          userId: "u2",
        },
      ],
    });

    renderWithProviders(<TransactionLogsPage />);

    // 기본 viewMode 는 grid → card view 토글
    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    await waitFor(() => {
      expect(
        screen.getByTestId("transaction-log-card-old"),
      ).toBeInTheDocument();
    });
    expect(screen.getByTestId("transaction-log-card-new")).toBeInTheDocument();
    const cards = [
      screen.getByTestId("transaction-log-card-new"),
      screen.getByTestId("transaction-log-card-old"),
    ];
    expect(cards[0].compareDocumentPosition(cards[1])).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  test("keyword 필터 적용 시 매칭 항목만 표시된다", async () => {
    setGetRouter({
      list: [
        {
          id: "sched-1",
          endpoint: "/api/v1/schedules",
          action: "PATCH",
          userId: "admin",
          time: "2026-04-22T10:00:00Z",
        },
        {
          id: "pax-1",
          endpoint: "/api/v1/passengers",
          action: "POST",
          userId: "admin",
          time: "2026-04-22T11:00:00Z",
        },
      ],
    });

    renderWithProviders(<TransactionLogsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    await waitFor(() => {
      expect(
        screen.getByTestId("transaction-log-card-sched-1"),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByTestId("transaction-log-card-pax-1"),
    ).toBeInTheDocument();

    const keywordInput = screen.getByLabelText(/Keyword|키워드/);
    fireEvent.change(keywordInput, { target: { value: "schedules" } });
    fireEvent.click(screen.getByRole("button", { name: /Search|검색/ }));

    await waitFor(() => {
      expect(screen.queryByTestId("transaction-log-card-pax-1")).toBeNull();
    });
    expect(
      screen.getByTestId("transaction-log-card-sched-1"),
    ).toBeInTheDocument();
  });

  test("PUT context 변경 필드가 git diff 스타일로 표시된다 (이전/현재 + 신규 라벨)", async () => {
    setGetRouter({
      list: [
        {
          id: "p3",
          endpoint: "/api/v1/aircrafts",
          targetId: "HL2148",
          action: "PUT",
          userId: "admin",
          time: "2026-05-18T21:32:56Z",
          context: { aircraftType: "UAV", maxPassenger: 9 },
        },
      ],
      history: [
        {
          id: "p1",
          endpoint: "/api/v1/aircrafts",
          targetId: "HL2148",
          action: "PUT",
          time: "2026-05-18T21:02:56Z",
          context: { aircraftType: "FIXED_WING" },
        },
        {
          id: "p2",
          endpoint: "/api/v1/aircrafts",
          targetId: "HL2148",
          action: "PUT",
          time: "2026-05-18T21:32:53Z",
          context: { aircraftType: "HELICOPTER" },
        },
        {
          id: "p3",
          endpoint: "/api/v1/aircrafts",
          targetId: "HL2148",
          action: "PUT",
          time: "2026-05-18T21:32:56Z",
          context: { aircraftType: "UAV", maxPassenger: 9 },
        },
      ],
    });

    renderWithProviders(<TransactionLogsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-card-p3")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-card-p3"));

    // diff 섹션 + 각 필드 entry
    await waitFor(() => {
      expect(
        screen.getByTestId("transaction-log-context-diff"),
      ).toBeInTheDocument();
    });
    const typeEntry = await screen.findByTestId(
      "transaction-log-diff-aircraftType",
    );
    // aircraftType: HELICOPTER(이전) → UAV(현재)
    expect(typeEntry).toHaveTextContent("HELICOPTER");
    expect(typeEntry).toHaveTextContent("UAV");

    // maxPassenger 는 history 에 등장한 적 없으므로 "신규" 라벨
    const paxEntry = screen.getByTestId("transaction-log-diff-maxPassenger");
    expect(paxEntry).toHaveTextContent("9");
    expect(paxEntry).toHaveTextContent(/New|신규/);
  });

  test("POST 는 diff 가 아니라 컨텍스트 JSON 으로 표시된다", async () => {
    setGetRouter({
      list: [
        {
          id: "post-1",
          endpoint: "/api/v1/aircrafts",
          targetId: "HL2200",
          action: "POST",
          userId: "admin",
          time: "2026-05-18T22:00:00Z",
          context: { aircraftType: "HELICOPTER", maxPassenger: 5 },
        },
      ],
      history: [
        {
          id: "post-1",
          endpoint: "/api/v1/aircrafts",
          targetId: "HL2200",
          action: "POST",
          time: "2026-05-18T22:00:00Z",
          context: { aircraftType: "HELICOPTER", maxPassenger: 5 },
        },
      ],
    });

    renderWithProviders(<TransactionLogsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    await waitFor(() => {
      expect(
        screen.getByTestId("transaction-log-card-post-1"),
      ).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-card-post-1"));

    // JSON 카드 표시, diff 카드 미표시
    await waitFor(() => {
      expect(
        screen.getByTestId("transaction-log-context-json"),
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId("transaction-log-context-diff")).toBeNull();
  });

  test("카드 선택 시 detail 패널과 history 섹션이 표시된다", async () => {
    setGetRouter({
      list: [
        {
          id: "t1",
          endpoint: "/api/v1/schedules",
          targetId: "s-1",
          action: "PATCH",
          userId: "admin",
          time: "2026-04-22T10:00:00Z",
          context: { reason: "manual update" },
        },
      ],
      history: [
        {
          id: "h1",
          endpoint: "/api/v1/schedules",
          targetId: "s-1",
          action: "POST",
          userId: "admin",
          time: "2026-04-20T08:00:00Z",
        },
        {
          id: "h2",
          endpoint: "/api/v1/schedules",
          targetId: "s-1",
          action: "PATCH",
          userId: "admin",
          time: "2026-04-22T10:00:00Z",
        },
      ],
    });

    renderWithProviders(<TransactionLogsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-card-t1")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("transaction-log-card-t1"));

    await waitFor(() => {
      expect(screen.getByText("Transaction Log")).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-history")).toBeInTheDocument();
    });
  });

  test("사용자 탭 클릭 시 해당 사용자 로그만 표시된다", async () => {
    setGetRouter({
      list: [
        {
          id: "log-admin",
          endpoint: "/api/v1/schedules",
          action: "POST",
          userId: "admin",
          time: "2026-04-22T10:00:00Z",
        },
        {
          id: "log-pilot",
          endpoint: "/api/v1/flights",
          action: "PATCH",
          userId: "pilot01",
          time: "2026-04-22T11:00:00Z",
        },
      ],
    });

    renderWithProviders(<TransactionLogsPage />);

    // card view 로 전환
    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    // 두 카드 모두 표시됨 확인
    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-card-log-admin")).toBeInTheDocument();
    });
    expect(screen.getByTestId("transaction-log-card-log-pilot")).toBeInTheDocument();

    // admin 탭 클릭
    fireEvent.click(screen.getByTestId("user-tab-admin"));

    // admin 로그만 표시, pilot01 로그 숨김
    await waitFor(() => {
      expect(screen.queryByTestId("transaction-log-card-log-pilot")).toBeNull();
    });
    expect(screen.getByTestId("transaction-log-card-log-admin")).toBeInTheDocument();

    // 전체 탭 클릭 시 두 로그 모두 복원
    fireEvent.click(screen.getByTestId("user-tab-all"));
    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-card-log-pilot")).toBeInTheDocument();
    });
    expect(screen.getByTestId("transaction-log-card-log-admin")).toBeInTheDocument();
  });

  test("활성 사용자 9명 이상 시 9번째 사용자가 더보기 팝오버에 있고 선택 시 탭으로 승격된다", async () => {
    // 9명의 사용자 로그 — 각 1건씩 (user01~user09)
    // user01 건수=9, user02=8, ... user09=1 로 만들어 건수 순 정렬이 확실히 되도록 함
    const list = Array.from({ length: 9 }, (_, i) => {
      const userId = `user0${i + 1}`;
      // i+1 번 반복해서 건수 차이
      return Array.from({ length: 9 - i }, (__, j) => ({
        id: `log-${userId}-${j}`,
        endpoint: "/api/v1/test",
        action: "POST",
        userId,
        time: `2026-04-22T${String(i).padStart(2, "0")}:0${j}:00Z`,
      }));
    }).flat();

    setGetRouter({ list });

    renderWithProviders(<TransactionLogsPage />);

    // card view 로 전환
    await waitFor(() => {
      expect(screen.getByTestId("transaction-log-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("transaction-log-view-card"));

    // 더보기 버튼이 렌더되어야 함 (9명 → 상위 8 탭 + 1 오버플로우)
    await waitFor(() => {
      expect(screen.getByTestId("user-tab-overflow-trigger")).toBeInTheDocument();
    });

    // user09 는 오버플로우에 있어야 함 (탭으로 보이지 않음)
    expect(screen.queryByTestId("user-tab-user09")).toBeNull();

    // 더보기 팝오버 열기
    fireEvent.click(screen.getByTestId("user-tab-overflow-trigger"));

    await waitFor(() => {
      expect(screen.getByTestId("user-overflow-item-user09")).toBeInTheDocument();
    });

    // 팝오버에서 user09 클릭 → 탭으로 승격
    fireEvent.click(screen.getByTestId("user-overflow-item-user09"));

    // 승격 후 user09 탭이 화면에 표시됨
    await waitFor(() => {
      expect(screen.getByTestId("user-tab-user09")).toBeInTheDocument();
    });

    // 더보기 팝오버는 닫혀야 함
    expect(screen.queryByTestId("user-tab-overflow-popover")).toBeNull();
  });
});
