import { screen, waitFor } from "@testing-library/react";
import { format } from "date-fns";
import { renderWithProviders } from "@/__test-utils__/render";
import FleetSchedulePage from "@/app/(main)/fleet-schedule/page";

// 타임라인은 기본적으로 "현재 윈도우 안에 스케줄이 있는" 기체만 표시(showOnlyWithSchedules=true).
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

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/fleet-schedule",
}));

describe("FleetSchedulePage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("기체가 비어있으면 empty 메시지", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/aircrafts") return Promise.resolve([]);
      if (url === "/api/v1/operational-schedules") return Promise.resolve([]);
      return Promise.resolve([]);
    });
    renderWithProviders(<FleetSchedulePage />);
    await waitFor(() => {
      expect(screen.getByTestId("fleet-timeline-empty")).toBeInTheDocument();
    });
  });

  test("aircraft/schedules 를 각각 로드하고 타임라인 렌더", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/aircrafts") {
        return Promise.resolve([
          {
            registrationNo: "HL9999",
            id: "HL9999",
            aircraftType: "H225",
            aircraftModel: "EC225",
            status: "AVAILABLE",
          },
        ]);
      }
      if (url === "/api/v1/operational-schedules") {
        return Promise.resolve([
          {
            id: "s1",
            flightDate: TODAY,
            aircraftId: "HL9999",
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

    renderWithProviders(<FleetSchedulePage />);
    expect(await screen.findByText("HL9999")).toBeInTheDocument();
    expect(screen.getByTestId("fleet-schedule-timeline")).toBeInTheDocument();
  });
});
