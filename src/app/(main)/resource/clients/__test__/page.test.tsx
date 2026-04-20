import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ClientsPage from "@/app/(main)/resource/clients/page";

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
      <ClientsPage />
    </QueryClientProvider>
  );
}

describe("ClientsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("목록 로드 golden path", async () => {
    getMock.mockResolvedValue([
      {
        id: "co1",
        companyName: "Acme",
        ceoName: "홍길동",
        status: "ACTIVE",
      },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("Acme")).toBeInTheDocument();
    });
  });
});
