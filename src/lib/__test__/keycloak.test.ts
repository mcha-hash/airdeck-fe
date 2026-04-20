import { ensureFreshToken, resetKeycloakForTest, getToken, getKeycloak } from "@/lib/keycloak";

const updateTokenMock = jest.fn();
const loginMock = jest.fn();

jest.mock("keycloak-js", () =>
  jest.fn().mockImplementation(() => ({
    authenticated: true,
    token: "current-token",
    updateToken: (...args: unknown[]) => updateTokenMock(...args),
    login: (...args: unknown[]) => loginMock(...args),
    init: jest.fn().mockResolvedValue(true),
  }))
);

describe("keycloak helpers", () => {
  const originalWindow = global.window;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_KEYCLOAK_URL: "http://kc.test",
      NEXT_PUBLIC_KEYCLOAK_REALM: "test-realm",
      NEXT_PUBLIC_KEYCLOAK_CLIENT_ID: "test-client",
    };
    resetKeycloakForTest();
    updateTokenMock.mockReset();
    loginMock.mockReset();
  });

  afterAll(() => {
    global.window = originalWindow;
    process.env = originalEnv;
  });

  test("ensureFreshToken: 만료 임박 시 updateToken(minValidity) 호출", async () => {
    updateTokenMock.mockResolvedValue(true);
    getKeycloak();

    const token = await ensureFreshToken(30);

    expect(updateTokenMock).toHaveBeenCalledWith(30);
    expect(token).toBe("current-token");
  });

  test("ensureFreshToken: updateToken 실패 시 login() 호출", async () => {
    updateTokenMock.mockRejectedValue(new Error("refresh failed"));
    loginMock.mockResolvedValue(undefined);
    getKeycloak();

    const token = await ensureFreshToken(30);

    expect(loginMock).toHaveBeenCalledTimes(1);
    expect(token).toBeUndefined();
  });

  test("getToken: 싱글턴 인스턴스의 token 반환", () => {
    getKeycloak();
    expect(getToken()).toBe("current-token");
  });
});
