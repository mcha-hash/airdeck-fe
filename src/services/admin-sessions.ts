import { useQuery } from "@tanstack/react-query";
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
