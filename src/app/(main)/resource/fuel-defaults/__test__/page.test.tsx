import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import FuelDefaultsPage from "@/app/(main)/resource/fuel-defaults/page";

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
  usePathname: () => "/resource/fuel-defaults",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("FuelDefaultsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 연료 기본값을 렌더하고 /route-segment-defaults 를 호출", async () => {
    mockGetByUrl({
      "/api/v1/route-segment-defaults": [
        {
          id: "rsd1",
          departureHeliportCode: "GMP",
          arrivalHeliportCode: "PUS",
          defaultFuelKg: 500,
        },
      ],
      "/api/v1/heliports": [],
    });

    renderWithProviders(<FuelDefaultsPage />);

    await waitFor(() => {
      expect(screen.getAllByText(/GMP/).length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/route-segment-defaults");
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    mockGetByUrl({});
    renderWithProviders(<FuelDefaultsPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Create New Fuel Default/i })).toBeInTheDocument();
    });
  });

  test("에러 상태에서 재시도 버튼이 노출된다", async () => {
    getMock.mockRejectedValue(new Error("server down"));
    renderWithProviders(<FuelDefaultsPage />);

    await waitFor(() => {
      expect(screen.getByText("Retry")).toBeInTheDocument();
    });
  });

  test("필수 필드(출발/도착 헬리포트)를 비운 채 저장하면 필드 단위 에러가 표시된다", async () => {
    mockGetByUrl({});
    renderWithProviders(<FuelDefaultsPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: /Create New Fuel Default/i })
    );

    const saveButton = await screen.findByRole("button", { name: /^Save$/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByTestId("fuel-default-departure-combo")).toHaveClass(
        "border-destructive"
      );
    });
    expect(screen.getByTestId("fuel-default-arrival-combo")).toHaveClass(
      "border-destructive"
    );
    expect(postMock).not.toHaveBeenCalled();
  });
});
