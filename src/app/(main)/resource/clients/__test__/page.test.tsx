import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ClientsPage from "@/app/(main)/resource/clients/page";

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
      <ClientsPage />
    </QueryClientProvider>
  );
}

describe("ClientsPage", () => {
  beforeEach(() => {
    getPageMock.mockReset();
  });

  test("목록 로드 golden path", async () => {
    getPageMock.mockResolvedValue({
      items: [
        {
          id: "co1",
          companyName: "Acme",
          ceoName: "홍길동",
          status: "ACTIVE",
        },
      ],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("Acme")).toBeInTheDocument();
    });
  });
});
