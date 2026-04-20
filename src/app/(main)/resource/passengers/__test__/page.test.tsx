import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PassengersPage from "@/app/(main)/resource/passengers/page";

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
      <PassengersPage />
    </QueryClientProvider>
  );
}

describe("PassengersPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("목록 로드 golden path", async () => {
    getMock.mockResolvedValue([
      { id: "p1", passengerName: "Kim", phone: "010-1234-5678" },
    ]);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("Kim")).toBeInTheDocument();
    });
  });
});
