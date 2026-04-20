import { render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/components/providers/auth-provider";

const initKeycloakMock = jest.fn();
const loginMock = jest.fn();
const getTokenMock = jest.fn();

jest.mock("@/lib/keycloak", () => ({
  initKeycloak: (...args: unknown[]) => initKeycloakMock(...args),
  login: (...args: unknown[]) => loginMock(...args),
  logout: jest.fn(),
  getKeycloak: jest.fn(),
  getToken: (...args: unknown[]) => getTokenMock(...args),
}));

const apiGetMock = jest.fn();
const apiPostMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => apiGetMock(...args),
    post: (...args: unknown[]) => apiPostMock(...args),
  },
}));

function Consumer() {
  const { user, isAuthenticated } = useAuth();
  return (
    <div>
      <span data-testid="username">{user?.username ?? "none"}</span>
      <span data-testid="status">{isAuthenticated ? "yes" : "no"}</span>
    </div>
  );
}

describe("AuthProvider", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    initKeycloakMock.mockReset();
    loginMock.mockReset();
    getTokenMock.mockReset();
    apiGetMock.mockReset();
    apiPostMock.mockReset();
    // 이 테스트는 Keycloak init 경로를 검증하므로 우회 플래그 해제
    process.env = { ...originalEnv, NEXT_PUBLIC_AUTH_DISABLED: "false" };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("인증 성공 시 /api/v1/auth/me 결과를 컨텍스트로 노출", async () => {
    initKeycloakMock.mockResolvedValue(true);
    getTokenMock.mockReturnValue("tkn");
    apiGetMock.mockResolvedValue({
      id: "u1",
      username: "junghoon",
      roles: ["ADMIN"],
    });

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("junghoon");
    });
    expect(screen.getByTestId("status")).toHaveTextContent("yes");
    expect(apiGetMock).toHaveBeenCalledWith("/api/v1/auth/me");
  });

  test("미인증 시 keycloak.login 으로 리다이렉트", async () => {
    initKeycloakMock.mockResolvedValue(false);
    loginMock.mockResolvedValue(undefined);

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledTimes(1);
    });
    expect(apiGetMock).not.toHaveBeenCalled();
  });
});
