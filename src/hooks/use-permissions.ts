"use client";

import { useCallback, useMemo } from "react";
import { useAuth } from "@/components/providers/auth-provider";

export type AppModule =
  | "dashboard"
  | "reservation"
  | "schedule"
  | "crewSchedule"
  | "documentation"
  | "resource"
  | "setting" // 사용자·역할·시스템 설정 — ADMIN 전용
  | "userSettings" // 개인 설정(테마·언어·내 프로필) — 전 역할 허용
  | "logs" // 이벤트/트랜잭션 로그 — ADMIN 전용
  | "sessions" // 접속 세션 모니터링 — ADMIN 전용
  | "management"; // 문서 관리(휴지통·아카이브) — ADMIN 전용

export type AccessLevel = "none" | "read" | "write";

// BE 확정 역할 체계: ADMIN / OPERATOR / VIEWER (auth /me 의 roles 문자열 기준).
// - ADMIN: 전 모듈 write (관리·로그·설정 포함)
// - OPERATOR: 운영(예약·운항·승무원·문서) + 리소스 write. 설정·로그·관리는 none.
// - VIEWER: 전역 read. 설정·로그·관리는 none.
// 개인 설정(userSettings)은 모든 역할이 write (본인 환경 관리).
export const PERMISSION_MATRIX: Record<
  string,
  Record<AppModule, AccessLevel>
> = {
  ADMIN: {
    dashboard: "write",
    reservation: "write",
    schedule: "write",
    crewSchedule: "write",
    documentation: "write",
    resource: "write",
    setting: "write",
    userSettings: "write",
    logs: "write",
    sessions: "read",
    management: "write",
  },
  OPERATOR: {
    dashboard: "write",
    reservation: "write",
    schedule: "write",
    crewSchedule: "write",
    documentation: "write",
    resource: "write",
    setting: "none",
    userSettings: "write",
    logs: "none",
    sessions: "none",
    management: "none",
  },
  VIEWER: {
    dashboard: "read",
    reservation: "read",
    schedule: "read",
    crewSchedule: "read",
    documentation: "read",
    resource: "read",
    setting: "none",
    userSettings: "write",
    logs: "none",
    sessions: "none",
    management: "none",
  },
};

const ACCESS_RANK: Record<AccessLevel, number> = {
  none: 0,
  read: 1,
  write: 2,
};

function normalizeRole(role: string): string {
  return role.toUpperCase().replace(/[\s-]+/g, "_");
}

function highestLevel(a: AccessLevel, b: AccessLevel): AccessLevel {
  return ACCESS_RANK[a] >= ACCESS_RANK[b] ? a : b;
}

export interface PermissionsApi {
  roles: string[];
  canAccess: (module: AppModule) => AccessLevel;
  canRead: (module: AppModule) => boolean;
  canWrite: (module: AppModule) => boolean;
}

export function usePermissions(): PermissionsApi {
  const { user } = useAuth();
  const roles = useMemo(() => user?.roles ?? [], [user?.roles]);

  const canAccess = useCallback(
    (mod: AppModule): AccessLevel => {
      const matched = roles
        .map((r) => PERMISSION_MATRIX[normalizeRole(r)])
        .filter((m): m is Record<AppModule, AccessLevel> => Boolean(m));
      if (matched.length === 0) {
        // 매트릭스 미매치 역할만 보유 → 최소 권한(VIEWER) 기준으로 fallback.
        // (과거 write-all fallback 은 미등록 역할을 슈퍼유저로 만들어 권한 경계를 무력화했음)
        return PERMISSION_MATRIX.VIEWER[mod];
      }
      return matched.reduce<AccessLevel>(
        (acc, m) => highestLevel(acc, m[mod]),
        "none"
      );
    },
    [roles]
  );

  const canRead = useCallback(
    (m: AppModule) => canAccess(m) !== "none",
    [canAccess]
  );
  const canWrite = useCallback(
    (m: AppModule) => canAccess(m) === "write",
    [canAccess]
  );

  return useMemo<PermissionsApi>(
    () => ({ roles, canAccess, canRead, canWrite }),
    [roles, canAccess, canRead, canWrite]
  );
}

// LNB 등 경로 기반 매핑. 더 구체적인 경로를 먼저 판정한다(관리·개인설정·로그 우선).
export function resolveModuleFromHref(href: string): AppModule | null {
  if (href.startsWith("/dashboard")) return "dashboard";
  if (href.startsWith("/charter-reservation")) return "reservation";
  if (href.startsWith("/schedule")) return "schedule";
  if (href.startsWith("/fleet-schedule")) return "schedule";
  if (href.startsWith("/crew-schedule")) return "crewSchedule";
  if (href.startsWith("/notam")) return "schedule";
  // WNI 기상은 ADMIN 에게만 보인다(사용자 지시) — ADMIN 전용 모듈인 setting 에 묶는다.
  if (href.startsWith("/wni-weather")) return "setting";
  if (href.startsWith("/documentation/management")) return "management";
  if (href.startsWith("/documentation")) return "documentation";
  if (href.startsWith("/resource")) return "resource";
  if (href.startsWith("/event-logs")) return "logs";
  if (href.startsWith("/transaction-logs")) return "logs";
  if (href.startsWith("/setting/user-settings")) return "userSettings";
  if (href.startsWith("/setting/sessions")) return "sessions";
  if (href.startsWith("/setting")) return "setting";
  return null;
}
