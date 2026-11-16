import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import ReservationPage from "@/app/(main)/charter-reservation/page";

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

describe("ReservationPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 예약 카드를 렌더하고 /reservation-contracts 를 호출한다", async () => {
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/customer-companies")) {
        return Promise.resolve([
          { id: "123-45-67890", businessNo: "123-45-67890", companyName: "Samsung" },
        ]);
      }
      if (url.startsWith("/api/v1/operational-schedules")) {
        return Promise.resolve([]);
      }
      return Promise.resolve([
        {
          id: "r1",
          contractNo: "R-2026-001",
          companyId: "123-45-67890",
          status: "DRAFT",
          purpose: "VIP",
          startDate: "2026-04-20",
          endDate: "2026-04-21",
          passengerCount: 3,
        },
      ]);
    });

    renderWithProviders(<ReservationPage />);

    // 기본 viewMode 가 "timeline" 이므로 card 뷰로 전환하여 카드 testid 확인.
    await waitFor(() => {
      expect(screen.getByTestId("reservation-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("reservation-view-card"));

    await waitFor(() => {
      expect(screen.getByText("R-2026-001")).toBeInTheDocument();
    });
    expect(screen.getByText("Samsung")).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/reservation-contracts",
      expect.objectContaining({ query: expect.any(Object) })
    );
  });

  test("status-cards 카운트가 status 별로 집계된다", async () => {
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/customer-companies")) {
        return Promise.resolve([]);
      }
      if (url.startsWith("/api/v1/operational-schedules")) {
        return Promise.resolve([]);
      }
      return Promise.resolve([
        { id: "r1", contractNo: "R1", status: "DRAFT" },
        { id: "r2", contractNo: "R2", status: "CONFIRMED" },
        { id: "r3", contractNo: "R3", status: "CONFIRMED" },
      ]);
    });

    renderWithProviders(<ReservationPage />);

    // "All" 버튼 testid 는 소문자 "status-count-all" (소스 기준).
    // count=0 인 status segment 는 렌더되지 않으므로 CANCELED(0건) 검사 제거.
    await waitFor(() => {
      expect(screen.getByTestId("status-count-all")).toHaveTextContent("3");
    });
    expect(screen.getByTestId("status-count-CONFIRMED")).toHaveTextContent("2");
    expect(screen.getByTestId("status-count-DRAFT")).toHaveTextContent("1");
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getMock.mockResolvedValue([]);
    renderWithProviders(<ReservationPage />);
    // 기본 viewMode 가 "timeline" 이므로 card 뷰로 전환해야 reservation-list-empty testid 가 렌더됨.
    await waitFor(() => {
      expect(screen.getByTestId("reservation-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("reservation-view-card"));
    await waitFor(() => {
      expect(screen.getByTestId("reservation-list-empty")).toBeInTheDocument();
    });
  });

  test("에러 상태 표시", async () => {
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/customer-companies")) {
        return Promise.resolve([]);
      }
      if (url.startsWith("/api/v1/operational-schedules")) {
        return Promise.resolve([]);
      }
      return Promise.reject(new Error("network down"));
    });
    renderWithProviders(<ReservationPage />);
    await waitFor(() => {
      expect(screen.getByTestId("reservation-list-error")).toBeInTheDocument();
    });
  });

  test("segs 카운트와 next flight 가 reservationContractId 별로 집계되어 카드에 반영된다", async () => {
    const future = "2099-12-31";
    getMock.mockImplementation((url: string, opts?: { query?: Record<string, unknown> }) => {
      if (url.startsWith("/api/v1/customer-companies")) {
        return Promise.resolve([]);
      }
      if (url.startsWith("/api/v1/operational-schedules")) {
        // reservationContractId 쿼리 파라미터 별로 해당 스케줄만 반환하여 집계 정합 유지.
        const rid = opts?.query?.reservationContractId;
        if (rid === "r1") {
          return Promise.resolve([
            { id: "s1", reservationContractId: "r1", flightDate: future, aircraftId: "B-HKC" },
            { id: "s2", reservationContractId: "r1", flightDate: "2099-12-30", aircraftId: "B-HPA" },
          ]);
        }
        if (rid === "r2") {
          return Promise.resolve([
            { id: "s3", reservationContractId: "r2", flightDate: future, aircraftId: "B-HXZ" },
          ]);
        }
        return Promise.resolve([]);
      }
      return Promise.resolve([
        {
          id: "r1",
          contractNo: "R-1",
          startDate: "2026-04-20",
          endDate: "2099-12-31",
        },
        {
          id: "r2",
          contractNo: "R-2",
          startDate: "2026-04-20",
          endDate: "2099-12-31",
        },
      ]);
    });

    renderWithProviders(<ReservationPage />);

    // reservation-segs-*, reservation-aircrafts-* testid 는 ReservationCard(card 뷰)에만 존재.
    // 기본 viewMode 가 "timeline" 이므로 card 뷰로 전환.
    await waitFor(() => {
      expect(screen.getByTestId("reservation-view-card")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId("reservation-view-card"));

    await waitFor(() => {
      expect(screen.getByTestId("reservation-segs-r1")).toHaveTextContent("2");
    });
    expect(screen.getByTestId("reservation-segs-r2")).toHaveTextContent("1");
    expect(screen.getByTestId("reservation-aircrafts-r1")).toHaveTextContent(
      /B-HKC/
    );
    expect(screen.getByTestId("reservation-aircrafts-r1")).toHaveTextContent(
      /B-HPA/
    );
  });
});
