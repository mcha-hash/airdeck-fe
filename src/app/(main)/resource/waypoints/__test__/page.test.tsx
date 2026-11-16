import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { ThemeProvider } from "@/components/layout/theme-provider";
import WaypointsPage from "@/app/(main)/resource/waypoints/page";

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

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/resource/waypoints",
}));

describe("WaypointsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 웨이포인트를 렌더하고 /waypoints 를 호출", async () => {
    getMock.mockResolvedValue([
      { waypointCode: "WP-001", waypointName: "AGUDA", latitude: 37.5, longitude: 127.0 },
    ]);

    renderWithProviders(<WaypointsPage />);

    await waitFor(() => {
      expect(screen.getAllByText("WP-001").length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/waypoints",
      expect.objectContaining({ query: expect.any(Object) })
    );
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getMock.mockResolvedValue([]);
    renderWithProviders(<WaypointsPage />);

    await waitFor(() => {
      expect(screen.getByText("No waypoints found")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 재시도 버튼이 노출된다", async () => {
    getMock.mockRejectedValue(new Error("server down"));
    renderWithProviders(<WaypointsPage />);

    await waitFor(() => {
      expect(screen.getByText("Retry")).toBeInTheDocument();
    });
  });

  test("필수 필드를 비운 채 저장하면 필드 단위 에러가 표시된다", async () => {
    getMock.mockResolvedValue([]);
    renderWithProviders(
      <ThemeProvider>
        <WaypointsPage />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No waypoints found")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Create New Waypoint/i })
    );

    const saveButton = await screen.findByRole("button", {
      name: /Save Waypoint/i,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      const codeInput = screen.getByLabelText(/Waypoint Code/i);
      expect(codeInput).toHaveAttribute("aria-invalid", "true");
      expect(codeInput.className).toContain("border-destructive");
    });
    const nameInput = screen.getByLabelText(/Waypoint Name/i);
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(postMock).not.toHaveBeenCalled();
  });
});
