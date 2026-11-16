import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import OpsClearancesPage from "@/app/(main)/resource/ops-clearances/page";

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
  usePathname: () => "/resource/ops-clearances",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("OpsClearancesPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 운항 허가를 렌더하고 /ops-clearances 를 호출", async () => {
    mockGetByUrl({
      "/api/v1/ops-clearances": [
        { clearanceNo: "OC-2026-0001", status: "APPROVED" },
      ],
      "operational-schedules": [],
    });

    renderWithProviders(<OpsClearancesPage />);

    await waitFor(() => {
      expect(screen.getAllByText("OC-2026-0001").length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/ops-clearances",
      expect.objectContaining({ query: expect.any(Object) })
    );
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    mockGetByUrl({});
    renderWithProviders(<OpsClearancesPage />);

    await waitFor(() => {
      expect(screen.getByText("No ops clearances found")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 재시도 버튼이 노출된다", async () => {
    getMock.mockRejectedValue(new Error("server down"));
    renderWithProviders(<OpsClearancesPage />);

    await waitFor(() => {
      expect(screen.getByText("Retry")).toBeInTheDocument();
    });
  });

  test("필수 필드를 비운 채 저장하면 필드 단위 에러가 표시된다", async () => {
    mockGetByUrl({});
    renderWithProviders(<OpsClearancesPage />);

    await waitFor(() => {
      expect(screen.getByText("No ops clearances found")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Create New Clearance/i })
    );

    const saveButton = await screen.findByRole("button", {
      name: /Save Clearance/i,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      const clearanceNoInput = screen.getByLabelText(/Clearance No/i);
      expect(clearanceNoInput).toHaveAttribute("aria-invalid", "true");
      expect(clearanceNoInput.className).toContain("border-destructive");
    });
    expect(postMock).not.toHaveBeenCalled();
  });
});
