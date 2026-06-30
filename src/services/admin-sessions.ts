import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type AdminSession = components["schemas"]["AdminSessionResponse"];

const BASE = "/api/v1/admin/sessions";

export const adminSessionKeys = {
  all: ["admin-sessions"] as const,
  list: () => [...adminSessionKeys.all, "list"] as const,
};

export async function fetchActiveSessions(): Promise<AdminSession[]> {
  const raw = await apiClient.get<unknown>(BASE);
  return Array.isArray(raw) ? (raw as AdminSession[]) : [];
}

export function useActiveSessions() {
  return useQuery<AdminSession[]>({
    queryKey: adminSessionKeys.list(),
    queryFn: fetchActiveSessions,
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

// 강제 로그아웃 — DELETE /admin/sessions/{sessionId} (ADMIN, 204).
// Keycloak user-session 을 로그아웃. 본인 세션(current=true)도 종료 가능(재로그인 필요).
export async function forceLogoutSession(sessionId: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${sessionId}`);
}

export function useForceLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => forceLogoutSession(sessionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminSessionKeys.list() });
    },
  });
}
