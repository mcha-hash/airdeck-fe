import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SchedulePage from "@/app/(main)/schedule/page";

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

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/schedule",
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SchedulePage />
    </QueryClientProvider>
  );
}

describe("SchedulePage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 schedule 카드를 렌더하고 /schedules 호출", async () => {
    getMock.mockResolvedValue([
      {
        id: "s1",
        scheduleNo: "SCH-001",
        aircraftId: "HL9201",
        departureHeliportId: "GMP",
        arrivalHeliportId: "PUS",
        flightDate: "2026-04-20",
        etd: "09:30:00",
        eta: "10:45:00",
        status: "confirmed",
        passengerCount: 4,
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("HL9201")).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/operational-schedules",
      expect.objectContaining({ query: expect.any(Object) })
    );
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getMock.mockResolvedValue([]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("schedule-list-empty")).toBeInTheDocument();
    });
  });

  test("에러 상태 표시", async () => {
    getMock.mockRejectedValue(new Error("server down"));
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("schedule-list-error")).toBeInTheDocument();
    });
  });
});
