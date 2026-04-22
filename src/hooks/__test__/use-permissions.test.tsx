import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { AuthContext, type AuthUser } from "@/components/providers/auth-provider";
import { usePermissions, resolveModuleFromHref } from "../use-permissions";

function wrapperWithRoles(roles: string[]) {
  const user: AuthUser = { loginId: "test", fullName: "Test", roles };
  const value = {
    user,
    isReady: true,
    isAuthenticated: true,
    logout: async () => {},
  };
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
  };
}

describe("usePermissions", () => {
  test("Administrator 는 모든 모듈에 write", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["Administrator"]),
    });
    expect(result.current.canWrite("setting")).toBe(true);
    expect(result.current.canWrite("resource")).toBe(true);
    expect(result.current.canRead("dashboard")).toBe(true);
  });

  test("Dispatcher 는 Reservation read / Schedule write / Setting none", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["Dispatcher"]),
    });
    expect(result.current.canAccess("reservation")).toBe("read");
    expect(result.current.canAccess("schedule")).toBe("write");
    expect(result.current.canAccess("setting")).toBe("none");
    expect(result.current.canRead("setting")).toBe(false);
  });

  test("Pilot 은 Reservation none / Schedule read / Documentation write", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["Pilot"]),
    });
    expect(result.current.canAccess("reservation")).toBe("none");
    expect(result.current.canAccess("schedule")).toBe("read");
    expect(result.current.canAccess("documentation")).toBe("write");
    expect(result.current.canRead("reservation")).toBe(false);
  });

  test("Viewer 는 Setting 외 모두 read", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["Viewer"]),
    });
    expect(result.current.canRead("setting")).toBe(false);
    expect(result.current.canRead("dashboard")).toBe(true);
    expect(result.current.canWrite("reservation")).toBe(false);
  });

  test("복수 Role 에서 write > read > none 우선", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["Pilot", "Sales Rep"]),
    });
    // Pilot: reservation=none, Sales Rep: reservation=write → write 우선
    expect(result.current.canAccess("reservation")).toBe("write");
  });

  test("Role 이름 정규화 (공백·하이픈·대소문자)", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["sales-rep"]),
    });
    expect(result.current.canAccess("reservation")).toBe("write");
  });

  test("매트릭스 미매치 역할만 보유 시 write-all fallback", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["unknown-custom-role"]),
    });
    expect(result.current.canWrite("setting")).toBe(true);
    expect(result.current.canWrite("reservation")).toBe(true);
  });
});

describe("resolveModuleFromHref", () => {
  test("주요 경로 매핑", () => {
    expect(resolveModuleFromHref("/dashboard")).toBe("dashboard");
    expect(resolveModuleFromHref("/charter-reservation")).toBe("reservation");
    expect(resolveModuleFromHref("/schedule")).toBe("schedule");
    expect(resolveModuleFromHref("/crew-schedule")).toBe("crewSchedule");
    expect(resolveModuleFromHref("/documentation/daily-flight-log")).toBe(
      "documentation"
    );
    expect(resolveModuleFromHref("/resource/fleet")).toBe("resource");
    expect(resolveModuleFromHref("/setting/users")).toBe("setting");
  });

  test("매치 없으면 null", () => {
    expect(resolveModuleFromHref("/other")).toBeNull();
  });
});
