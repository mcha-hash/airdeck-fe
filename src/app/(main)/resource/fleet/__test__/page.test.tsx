import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import FleetPage from "@/app/(main)/resource/fleet/page";

const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();
const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/resource/fleet",
}));

describe("FleetPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 카드를 렌더한다", async () => {
    getMock.mockResolvedValue([
      {
        id: "a1",
        registrationNo: "HL-9201",
        aircraftModel: "AW139",
        aircraftType: "AW139",
        status: "AVAILABLE",
      },
    ]);

    renderWithProviders(<FleetPage />);

    await waitFor(() => {
      // 반응형 이중 렌더(모바일 카드 + 데스크톱 테이블)로 jsdom 에선 중복 매치 → 첫 매치만 확인
      expect(screen.getAllByText("HL-9201")[0]).toBeInTheDocument();
    });
    expect(screen.getAllByText("AW139").length).toBeGreaterThan(0);
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/aircrafts",
      expect.objectContaining({
        query: expect.any(Object),
      })
    );
  });

  test("에러 상태에서 재시도 버튼이 노출된다", async () => {
    getMock.mockRejectedValue(new Error("boom"));

    renderWithProviders(<FleetPage />);

    await waitFor(() => {
      expect(screen.getByTestId("fleet-error")).toBeInTheDocument();
    });
    expect(screen.getByText("Retry")).toBeInTheDocument();
  });

  test("생성 mutation 후 목록 쿼리가 refetch 된다", async () => {
    getMock.mockResolvedValueOnce([]);
    renderWithProviders(<FleetPage />);

    await waitFor(() => {
      expect(screen.getByTestId("fleet-empty")).toBeInTheDocument();
    });

    const newButtons = screen.getAllByRole("button", { name: /New Aircraft/i });
    fireEvent.click(newButtons[0]);

    const input = await screen.findByLabelText(/Registration No/i);
    fireEvent.change(input, { target: { value: "HL-9999" } });

    postMock.mockResolvedValue({
      id: "new",
      registrationNo: "HL-9999",
      status: "AVAILABLE",
    });
    getMock.mockResolvedValueOnce([
      {
        id: "new",
        registrationNo: "HL-9999",
        status: "AVAILABLE",
      },
    ]);

    fireEvent.click(screen.getByRole("button", { name: /Save Aircraft/i }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith("/api/v1/aircrafts", {
        registrationNo: "HL-9999",
        status: "AVAILABLE",
      });
    });

    await waitFor(() => {
      expect(getMock).toHaveBeenCalledTimes(2);
    });
  });
});
