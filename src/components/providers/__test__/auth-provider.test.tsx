// AuthProvider 단위 테스트 — HttpOnly Cookie 기반 (fetchMe 호출 1번으로 세션 판정)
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
const fetchMeMock = jest.fn();
const logoutMock = jest.fn();

jest.mock("@/services/auth", () => ({
  fetchMe: (...args: unknown[]) => fetchMeMock(...args),
  logout: (...args: unknown[]) => logoutMock(...args),
}));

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
    fetchMeMock.mockReset();
    logoutMock.mockReset();
    currentPathname = "/dashboard";
  });

  test("/auth/me 성공 → user 컨텍스트 노출", async () => {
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

  test("/auth/me 401(세션 없음) → /login 으로 replace", async () => {
    fetchMeMock.mockRejectedValue(new Error("401"));

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });
  });

  test("/login 경로에서는 fetchMe 호출 자체를 스킵한다 (불필요한 401 노이즈 제거)", async () => {
    currentPathname = "/login";

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.queryByTestId("status")).not.toBeNull();
    });
    expect(fetchMeMock).not.toHaveBeenCalled();
    expect(replaceMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("status")).toHaveTextContent("no");
  });
});
