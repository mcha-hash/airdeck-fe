import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReservationPage from "@/app/(main)/charter-reservation/page";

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

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ReservationPage />
    </QueryClientProvider>
  );
}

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
        return Promise.resolve([{ id: "co1", companyName: "Samsung" }]);
      }
      return Promise.resolve([
        {
          id: "r1",
          contractNo: "R-2026-001",
          companyId: "co1",
          status: "Requested",
          purpose: "VIP",
          startDate: "2026-04-20",
          endDate: "2026-04-21",
          passengerCount: 3,
        },
      ]);
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("R-2026-001")).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByText("Samsung")).toBeInTheDocument();
    });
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
      return Promise.resolve([
        { id: "r1", contractNo: "R1", status: "Requested" },
        { id: "r2", contractNo: "R2", status: "Confirmed" },
        { id: "r3", contractNo: "R3", status: "Confirmed" },
      ]);
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId("status-count-All")).toHaveTextContent("3");
    });
    expect(screen.getByTestId("status-count-Confirmed")).toHaveTextContent("2");
    expect(screen.getByTestId("status-count-Requested")).toHaveTextContent("1");
    expect(screen.getByTestId("status-count-Canceled")).toHaveTextContent("0");
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getMock.mockResolvedValue([]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("reservation-list-empty")).toBeInTheDocument();
    });
  });

  test("에러 상태 표시", async () => {
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/customer-companies")) {
        return Promise.resolve([]);
      }
      return Promise.reject(new Error("network down"));
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("reservation-list-error")).toBeInTheDocument();
    });
  });
});
