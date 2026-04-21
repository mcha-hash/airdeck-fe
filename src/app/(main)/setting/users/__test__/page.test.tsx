import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import UsersPage from "@/app/(main)/setting/users/page";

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

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <UsersPage />
    </QueryClientProvider>
  );
}

describe("UsersPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 사용자 카드를 렌더한다", async () => {
    // users + roles 두 GET 호출을 모두 처리
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/roles") return Promise.resolve([]);
      return Promise.resolve([
        {
          id: "u1",
          username: "jdoe",
          fullName: "John Doe",
          email: "jdoe@example.com",
          organization: "Operations",
          enabled: true,
          roles: ["admin"],
        },
      ]);
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("John Doe")).toBeInTheDocument();
    });
    expect(screen.getByText("jdoe@example.com")).toBeInTheDocument();
  });

  test("빈 목록 상태에서 No users found 메시지가 표시된다", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/roles") return Promise.resolve([]);
      return Promise.resolve([]);
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("No users found")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 Failed to load users 메시지가 표시된다", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/roles") return Promise.resolve([]);
      return Promise.reject(new Error("Network Error"));
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Failed to load users")).toBeInTheDocument();
    });
  });
});
