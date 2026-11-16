import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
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

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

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

    renderWithProviders(<UsersPage />);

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

    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getByText("No users found")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 Failed to load users 메시지가 표시된다", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/roles") return Promise.resolve([]);
      return Promise.reject(new Error("Network Error"));
    });

    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getByText("Failed to load users")).toBeInTheDocument();
    });
  });

  test("New User 클릭 시 user=null 상세 폼이 크래시 없이 렌더된다", async () => {
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/roles") return Promise.resolve([]);
      return Promise.resolve([]);
    });

    renderWithProviders(<UsersPage />);

    await waitFor(() => {
      expect(screen.getByText("No users found")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "New User" }));

    // user=null 경로에서 상세 폼(신규) 렌더 — userId/id 등 null 역참조 없이 표시
    await waitFor(() => {
      expect(
        screen.getByText("Create a new system user account")
      ).toBeInTheDocument();
    });
  });
});
