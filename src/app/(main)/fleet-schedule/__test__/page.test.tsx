import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import FleetSchedulePage from "@/app/(main)/fleet-schedule/page";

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

jest.mock("next/navigation", () => ({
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
      if (url === "/api/v1/schedules") return Promise.resolve([]);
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
      if (url === "/api/v1/schedules") {
        return Promise.resolve([
          {
            id: "s1",
            flightDate: "2026-04-20",
            aircraftId: "HL9999",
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

    renderWithProviders(<FleetSchedulePage />);
    expect(await screen.findByText("HL9999")).toBeInTheDocument();
    expect(screen.getByTestId("fleet-schedule-timeline")).toBeInTheDocument();
  });
});
