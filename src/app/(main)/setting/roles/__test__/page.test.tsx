import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import RolesPage from "@/app/(main)/setting/roles/page";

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
      <RolesPage />
    </QueryClientProvider>
  );
}

describe("RolesPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 role 카드를 렌더한다", async () => {
    getMock.mockResolvedValue([
      {
        id: "r1",
        name: "admin",
        displayName: "Administrator",
        description: "Full access",
        permissionLevel: 10,
        builtIn: true,
      },
    ]);

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Administrator")).toBeInTheDocument();
    });
    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  test("빈 목록 상태에서 No roles defined 메시지가 표시된다", async () => {
    getMock.mockResolvedValue([]);

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("No roles defined")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 Failed to load roles 메시지가 표시된다", async () => {
    getMock.mockRejectedValue(new Error("Network Error"));

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Failed to load roles")).toBeInTheDocument();
    });
  });
});
