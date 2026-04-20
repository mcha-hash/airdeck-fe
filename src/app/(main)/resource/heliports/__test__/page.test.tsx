import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import HeliportsPage from "@/app/(main)/resource/heliports/page";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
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
      <HeliportsPage />
    </QueryClientProvider>
  );
}

describe("HeliportsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 카드 렌더, heliports 경로 호출", async () => {
    getMock.mockResolvedValue([
      {
        id: "h1",
        heliportCode: "RKSS",
        heliportName: "Gimpo",
        region: "Seoul",
        status: "ACTIVE",
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("RKSS")).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/heliports",
      expect.objectContaining({
        query: expect.any(Object),
      })
    );
  });

  test("에러 상태 노출", async () => {
    getMock.mockRejectedValue(new Error("boom"));
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("heliport-error")).toBeInTheDocument();
    });
  });
});
