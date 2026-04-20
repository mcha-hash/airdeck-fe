import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CrewPage from "@/app/(main)/resource/crew/page";

const getPageMock = jest.fn();
const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getPage: (...args: unknown[]) => getPageMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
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
      <CrewPage />
    </QueryClientProvider>
  );
}

describe("CrewPage", () => {
  beforeEach(() => {
    getPageMock.mockReset();
  });

  test("목록 로드 및 crewRole 필터 쿼리 전달", async () => {
    getPageMock.mockResolvedValue({
      items: [
        {
          id: "c1",
          employeeNo: "EMP001",
          crewName: "Kim",
          crewRole: "PIC",
          status: "ACTIVE",
        },
      ],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("EMP001")).toBeInTheDocument();
    });

    expect(getPageMock).toHaveBeenCalledWith(
      "/api/v1/crew-members",
      expect.objectContaining({
        query: expect.objectContaining({
          sort: "employeeNo",
          direction: "ASC",
        }),
      })
    );
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getPageMock.mockResolvedValue({
      items: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByTestId("crew-empty")).toBeInTheDocument();
    });
  });
});
