import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import HeliportsPage from "@/app/(main)/resource/heliports/page";

const getPageMock = jest.fn();
const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getPage: (...args: unknown[]) => getPageMock(...args),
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
    getPageMock.mockReset();
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 카드 렌더, 정렬 쿼리 전달", async () => {
    getPageMock.mockResolvedValue({
      items: [
        {
          id: "h1",
          heliportCode: "RKSS",
          heliportName: "Gimpo",
          region: "Seoul",
          status: "ACTIVE",
        },
      ],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("RKSS")).toBeInTheDocument();
    });
    expect(getPageMock).toHaveBeenCalledWith(
      "/api/v1/heliports",
      expect.objectContaining({
        query: expect.objectContaining({
          sort: "heliportCode",
          direction: "ASC",
        }),
      })
    );
  });

  test("에러 상태 노출", async () => {
    getPageMock.mockRejectedValue(new Error("boom"));
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("heliport-error")).toBeInTheDocument();
    });
  });
});
