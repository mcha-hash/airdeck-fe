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
  test("ADMIN 은 모든 모듈에 write (설정·로그·관리 포함)", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["ADMIN"]),
    });
    expect(result.current.canWrite("setting")).toBe(true);
    expect(result.current.canWrite("logs")).toBe(true);
    expect(result.current.canWrite("management")).toBe(true);
    expect(result.current.canWrite("resource")).toBe(true);
  });

  test("OPERATOR 는 운영 write / 리소스 read / 설정·로그·관리 none", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["OPERATOR"]),
    });
    expect(result.current.canAccess("reservation")).toBe("write");
    expect(result.current.canAccess("schedule")).toBe("write");
    expect(result.current.canAccess("documentation")).toBe("write");
    expect(result.current.canAccess("resource")).toBe("read");
    expect(result.current.canRead("setting")).toBe(false);
    expect(result.current.canRead("logs")).toBe(false);
    expect(result.current.canRead("management")).toBe(false);
    // 개인 설정은 허용
    expect(result.current.canWrite("userSettings")).toBe(true);
  });

  test("VIEWER 는 전역 read / 쓰기 불가 / 설정·로그·관리 none", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["VIEWER"]),
    });
    expect(result.current.canRead("dashboard")).toBe(true);
    expect(result.current.canRead("reservation")).toBe(true);
    expect(result.current.canWrite("reservation")).toBe(false);
    expect(result.current.canRead("setting")).toBe(false);
    expect(result.current.canRead("logs")).toBe(false);
    expect(result.current.canRead("management")).toBe(false);
    // 개인 설정은 허용
    expect(result.current.canWrite("userSettings")).toBe(true);
  });

  test("복수 Role 에서 write > read > none 우선 (VIEWER + OPERATOR)", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["VIEWER", "OPERATOR"]),
    });
    // VIEWER: schedule=read, OPERATOR: schedule=write → write 우선
    expect(result.current.canAccess("schedule")).toBe("write");
    // 둘 다 setting=none
    expect(result.current.canRead("setting")).toBe(false);
  });

  test("Role 이름 정규화 (공백·하이픈·대소문자)", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["operator"]),
    });
    expect(result.current.canAccess("schedule")).toBe("write");
  });

  test("매트릭스 미매치 역할만 보유 시 VIEWER 최소권한 fallback", () => {
    const { result } = renderHook(() => usePermissions(), {
      wrapper: wrapperWithRoles(["unknown-custom-role"]),
    });
    // 미등록 역할은 슈퍼유저가 아니라 VIEWER 기준
    expect(result.current.canRead("dashboard")).toBe(true);
    expect(result.current.canWrite("setting")).toBe(false);
    expect(result.current.canRead("setting")).toBe(false);
    expect(result.current.canWrite("reservation")).toBe(false);
  });
});

describe("resolveModuleFromHref", () => {
  test("주요 경로 매핑", () => {
    expect(resolveModuleFromHref("/dashboard")).toBe("dashboard");
    expect(resolveModuleFromHref("/charter-reservation")).toBe("reservation");
    expect(resolveModuleFromHref("/schedule")).toBe("schedule");
    expect(resolveModuleFromHref("/fleet-schedule")).toBe("schedule");
    expect(resolveModuleFromHref("/crew-schedule")).toBe("crewSchedule");
    expect(resolveModuleFromHref("/documentation/daily-flight-log")).toBe(
      "documentation"
    );
    expect(resolveModuleFromHref("/resource/fleet")).toBe("resource");
    expect(resolveModuleFromHref("/setting/users")).toBe("setting");
  });

  test("관리·개인설정·로그는 별도 모듈로 우선 판정", () => {
    expect(resolveModuleFromHref("/documentation/management")).toBe(
      "management"
    );
    expect(resolveModuleFromHref("/setting/user-settings")).toBe(
      "userSettings"
    );
    expect(resolveModuleFromHref("/event-logs")).toBe("logs");
    expect(resolveModuleFromHref("/transaction-logs")).toBe("logs");
  });

  test("매치 없으면 null", () => {
    expect(resolveModuleFromHref("/other")).toBeNull();
  });
});
