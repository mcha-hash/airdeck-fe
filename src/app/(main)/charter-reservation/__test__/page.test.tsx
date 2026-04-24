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
      if (url.startsWith("/api/v1/operational-schedules")) {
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
      if (url.startsWith("/api/v1/operational-schedules")) {
        return Promise.resolve([]);
      }
      return Promise.reject(new Error("network down"));
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("reservation-list-error")).toBeInTheDocument();
    });
  });

  test("segs 카운트와 next flight 가 reservationContractId 별로 집계되어 카드에 반영된다", async () => {
    const future = "2099-12-31";
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/customer-companies")) {
        return Promise.resolve([]);
      }
      if (url.startsWith("/api/v1/operational-schedules")) {
        return Promise.resolve([
          {
            id: "s1",
            reservationContractId: "r1",
            flightDate: future,
            aircraftRegistration: "B-HKC",
          },
          {
            id: "s2",
            reservationContractId: "r1",
            flightDate: "2099-12-30",
            aircraftRegistration: "B-HPA",
          },
          {
            id: "s3",
            reservationContractId: "r2",
            flightDate: future,
            aircraftRegistration: "B-HXZ",
          },
        ]);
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

    renderPage();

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
