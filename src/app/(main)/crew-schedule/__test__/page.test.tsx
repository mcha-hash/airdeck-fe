import { screen, waitFor } from "@testing-library/react";
import { format } from "date-fns";
import { renderWithProviders } from "@/__test-utils__/render";
import CrewSchedulePage from "@/app/(main)/crew-schedule/page";

// 타임라인은 기본적으로 "현재 윈도우 안에 배정이 있는" 크루만 표시(showOnlyWithFlights=true).
// 목업 스케줄을 오늘 날짜로 두어 윈도우 안에 들어오게 한다.
const TODAY = format(new Date(), "yyyy-MM-dd");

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

describe("CrewSchedulePage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("crew 가 비어있으면 empty 메시지", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/crew-members") return Promise.resolve({ content: [] });
      if (url === "/api/v1/operational-schedules") return Promise.resolve([]);
      return Promise.resolve([]);
    });
    renderWithProviders(<CrewSchedulePage />);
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
      if (url === "/api/v1/operational-schedules") {
        return Promise.resolve([
          {
            id: "s1",
            flightDate: TODAY,
            crew: [{ crewId: "EMP001", role: "PIC" }],
            etd: "09:00:00",
            eta: "10:00:00",
            departureHeliportId: "GMP",
            arrivalHeliportId: "PUS",
            status: "confirmed",
          },
        ]);
      }
      return Promise.resolve([]);
    });

    renderWithProviders(<CrewSchedulePage />);
    expect(await screen.findByText("Kim")).toBeInTheDocument();
    expect(screen.getByTestId("crew-schedule-timeline")).toBeInTheDocument();
  });
});
