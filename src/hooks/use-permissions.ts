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
  | "setting";

export type AccessLevel = "none" | "read" | "write";

// Role 이름은 BE 최종 확정 시 이 상수만 교체. 매트릭스에 매치되는 역할이 하나도
// 없으면 write-all 로 fallback 하여 권한 모델 도입 이전 UX 를 깨지 않는다.
export const PERMISSION_MATRIX: Record<
  string,
  Record<AppModule, AccessLevel>
> = {
  ADMINISTRATOR: {
    dashboard: "write",
    reservation: "write",
    schedule: "write",
    crewSchedule: "write",
    documentation: "write",
    resource: "write",
    setting: "write",
  },
  DISPATCHER: {
    dashboard: "write",
    reservation: "read",
    schedule: "write",
    crewSchedule: "write",
    documentation: "write",
    resource: "read",
    setting: "none",
  },
  PILOT: {
    dashboard: "read",
    reservation: "none",
    schedule: "read",
    crewSchedule: "read",
    documentation: "write",
    resource: "none",
    setting: "none",
  },
  SALES_REP: {
    dashboard: "read",
    reservation: "write",
    schedule: "read",
    crewSchedule: "read",
    documentation: "read",
    resource: "read",
    setting: "none",
  },
  VIEWER: {
    dashboard: "read",
    reservation: "read",
    schedule: "read",
    crewSchedule: "read",
    documentation: "read",
    resource: "read",
    setting: "none",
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
        // 매트릭스 미매치 역할만 보유 → 권한 모델 비적용 상태로 간주하고 write-all
        return "write";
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

// LNB 등 경로 기반 매핑
export function resolveModuleFromHref(href: string): AppModule | null {
  if (href.startsWith("/dashboard")) return "dashboard";
  if (href.startsWith("/charter-reservation")) return "reservation";
  if (href.startsWith("/schedule")) return "schedule";
  if (href.startsWith("/crew-schedule")) return "crewSchedule";
  if (href.startsWith("/documentation")) return "documentation";
  if (href.startsWith("/resource")) return "resource";
  if (href.startsWith("/setting")) return "setting";
  return null;
}
