import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import HeliportClearancesPage from "@/app/(main)/resource/heliport-clearances/page";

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
  usePathname: () => "/resource/heliport-clearances",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("HeliportClearancesPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 허가 목록을 렌더하고 /heliport-clearances 를 호출", async () => {
    mockGetByUrl({
      "/api/v1/heliport-clearances": [
        {
          id: "c1",
          heliportId: "RKPC",
          clearanceNo: "HC-2026-0001",
          validTo: "2099-01-01",
        },
      ],
      "/api/v1/heliports": [{ heliportCode: "RKPC", heliportName: "제주" }],
    });

    renderWithProviders(<HeliportClearancesPage />);

    await waitFor(() => {
      expect(screen.getAllByText("HC-2026-0001").length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/heliport-clearances");
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    mockGetByUrl({});
    renderWithProviders(<HeliportClearancesPage />);

    await waitFor(() => {
      expect(screen.getByText("No clearances found")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 재시도 버튼이 노출된다", async () => {
    getMock.mockRejectedValue(new Error("server down"));
    renderWithProviders(<HeliportClearancesPage />);

    await waitFor(() => {
      expect(screen.getByText("Retry")).toBeInTheDocument();
    });
  });
});
