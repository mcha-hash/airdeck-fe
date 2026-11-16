import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import SessionsPage from "@/app/(main)/setting/sessions/page";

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
  usePathname: () => "/setting/sessions",
}));

describe("SessionsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("세션 목록이 로드되면 렌더하고 /admin/sessions 를 호출", async () => {
    getMock.mockResolvedValue([
      {
        sessionId: "sess1",
        userId: "kjh6911",
        fullName: "Junghoon Kim",
        employeeNo: "E001",
        ipAddress: "127.0.0.1",
        current: true,
      },
    ]);

    renderWithProviders(<SessionsPage />);

    await waitFor(() => {
      expect(screen.getAllByText("Junghoon Kim").length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith("/api/v1/admin/sessions");
  });

  test("빈 목록이면 empty 상태 문구 표시", async () => {
    getMock.mockResolvedValue([]);

    renderWithProviders(<SessionsPage />);

    await waitFor(() => {
      expect(screen.getByText("No active sessions.")).toBeInTheDocument();
    });
  });

  test("에러 응답이면 에러 상태와 재시도 버튼을 표시한다", async () => {
    getMock.mockRejectedValue(new Error("server down"));

    renderWithProviders(<SessionsPage />);

    await waitFor(() => {
      expect(screen.getByText("Failed to load sessions.")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Retry|다시 시도/i })
    ).toBeInTheDocument();
  });
});
