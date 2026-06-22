import { screen, waitFor, fireEvent } from "@testing-library/react";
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

  test("New Role 클릭 시 role=null 상세 폼이 크래시 없이 렌더된다", async () => {
    getMock.mockResolvedValue([]);

    renderWithProviders(<RolesPage />);

    await waitFor(() => {
      expect(screen.getByText("No roles defined")).toBeInTheDocument();
    });

    // 빈 목록의 "Define New Role" 또는 헤더 "New Role" 진입점으로 생성 폼 오픈
    fireEvent.click(screen.getByRole("button", { name: "New Role" }));

    // role=null 경로에서 상세 폼(신규) 렌더 — userId 등 null 역참조 없이 표시
    await waitFor(() => {
      expect(
        screen.getByText("Define a new system role")
      ).toBeInTheDocument();
    });
  });
});
