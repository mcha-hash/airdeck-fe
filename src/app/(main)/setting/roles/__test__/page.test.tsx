import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import RolesPage from "@/app/(main)/setting/roles/page";
// RolesPage 는 RequirePermission(module="setting") 가드로 감싸여 있으나,
// renderWithProviders 가 기본 ADMIN AuthContext 를 제공하므로 가드를 통과한다.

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

    renderWithProviders(<RolesPage />);

    await waitFor(() => {
      expect(screen.getByText("Administrator")).toBeInTheDocument();
    });
    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  test("빈 목록 상태에서 No roles defined 메시지가 표시된다", async () => {
    getMock.mockResolvedValue([]);

    renderWithProviders(<RolesPage />);

    await waitFor(() => {
      expect(screen.getByText("No roles defined")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 Failed to load roles 메시지가 표시된다", async () => {
    getMock.mockRejectedValue(new Error("Network Error"));

    renderWithProviders(<RolesPage />);

    await waitFor(() => {
      expect(screen.getByText("Failed to load roles")).toBeInTheDocument();
    });
  });
});
