import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CrewPage from "@/app/(main)/resource/crew/page";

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
      <CrewPage />
    </QueryClientProvider>
  );
}

describe("CrewPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("목록 로드 및 crew-members 호출", async () => {
    getMock.mockResolvedValue({
      kpi: { activeCount: 1, totalCount: 1, totalFlightHoursSum: 0 },
      content: [
        {
          id: "c1",
          employeeNo: "EMP001",
          crewName: "Kim",
          crewRole: "PIC",
          status: "ACTIVE",
        },
      ],
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("EMP001")).toBeInTheDocument();
    });

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/crew-members",
      expect.objectContaining({
        query: expect.any(Object),
      })
    );
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getMock.mockResolvedValue({
      kpi: { activeCount: 0, totalCount: 0, totalFlightHoursSum: 0 },
      content: [],
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("crew-empty")).toBeInTheDocument();
    });
  });
});
