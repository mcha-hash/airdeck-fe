import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CrewSchedulePage from "@/app/(main)/crew-schedule/page";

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

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CrewSchedulePage />
    </QueryClientProvider>
  );
}

describe("CrewSchedulePage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("crew 가 비어있으면 empty 메시지", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/crew-members") return Promise.resolve({ content: [] });
      if (url === "/api/v1/schedules") return Promise.resolve([]);
      return Promise.resolve([]);
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("crew-timeline-empty")).toBeInTheDocument();
    });
  });

  test("crew/schedules 를 각각 로드하고 타임라인 렌더", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/crew-members") {
        return Promise.resolve({
          kpi: {},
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
      }
      if (url === "/api/v1/schedules") {
        return Promise.resolve([
          {
            id: "s1",
            flightDate: "2026-04-20",
            crew: [{ crewId: "EMP001", role: "PIC" }],
            etd: { hour: 9, minute: 0 },
            eta: { hour: 10, minute: 0 },
            departureHeliportId: "GMP",
            arrivalHeliportId: "PUS",
            status: "confirmed",
          },
        ]);
      }
      return Promise.resolve([]);
    });

    renderPage();
    expect(await screen.findByText("Kim")).toBeInTheDocument();
    expect(screen.getByTestId("crew-schedule-timeline")).toBeInTheDocument();
  });
});
