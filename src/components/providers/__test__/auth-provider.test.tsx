// AuthProvider 단위 테스트 — auth service mock 기반
import { render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/components/providers/auth-provider";

// next/navigation mock
const replaceMock = jest.fn();
let currentPathname = "/dashboard";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => currentPathname,
}));

// @/services/auth mock
const getAccessTokenMock = jest.fn<string | null, []>();
const fetchMeMock = jest.fn();
const logoutMock = jest.fn();

jest.mock("@/services/auth", () => ({
  getAccessToken: () => getAccessTokenMock(),
  fetchMe: (...args: unknown[]) => fetchMeMock(...args),
  logout: (...args: unknown[]) => logoutMock(...args),
}));

// auth-provider 내부에서 token-storage 도 직접 쓰지 않으므로 별도 mock 불필요

function Consumer() {
  const { user, isAuthenticated } = useAuth();
  return (
    <div>
      <span data-testid="fullname">{user?.fullName ?? "none"}</span>
      <span data-testid="loginid">{user?.loginId ?? "none"}</span>
      <span data-testid="status">{isAuthenticated ? "yes" : "no"}</span>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    getAccessTokenMock.mockReset();
    fetchMeMock.mockReset();
    logoutMock.mockReset();
    currentPathname = "/dashboard";
  });

  test("토큰 있고 /auth/me 성공 → user 컨텍스트 노출", async () => {
    getAccessTokenMock.mockReturnValue("valid-token");
    fetchMeMock.mockResolvedValue({
      keycloakUserId: "uid1",
      loginId: "junghoon",
      fullName: "정훈",
      roles: ["ADMIN"],
    });

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("fullname")).toHaveTextContent("정훈");
    });
    expect(screen.getByTestId("loginid")).toHaveTextContent("junghoon");
    expect(screen.getByTestId("status")).toHaveTextContent("yes");
  });

  test("토큰 없음 → /login 으로 replace 호출", async () => {
    getAccessTokenMock.mockReturnValue(null);

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });
    expect(fetchMeMock).not.toHaveBeenCalled();
  });

  test("/login 페이지에서 토큰 없어도 replace 호출 안 함", async () => {
    currentPathname = "/login";
    getAccessTokenMock.mockReturnValue(null);

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    // isReady 가 true 가 될 때까지 대기
    await waitFor(() => {
      // AuthProvider 가 isReady=true 로 렌더 완료되면 children 가 나타남
      expect(screen.queryByTestId("status")).not.toBeNull();
    });
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
