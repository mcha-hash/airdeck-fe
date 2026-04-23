import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type SystemEventLog = components["schemas"]["SystemEventLog"];

const BASE = "/api/v1/system-event-logs";

export const eventLogKeys = {
  all: ["event-log"] as const,
  lists: () => [...eventLogKeys.all, "list"] as const,
  list: () => [...eventLogKeys.lists()] as const,
  details: () => [...eventLogKeys.all, "detail"] as const,
  detail: (id: string) => [...eventLogKeys.details(), id] as const,
};

export async function fetchEventLogList(): Promise<SystemEventLog[]> {
  return apiClient.get<SystemEventLog[]>(BASE);
}

export async function fetchEventLogDetail(id: string): Promise<SystemEventLog> {
  return apiClient.get<SystemEventLog>(`${BASE}/${id}`);
}

export function useEventLogList() {
  return useQuery<SystemEventLog[]>({
    queryKey: eventLogKeys.list(),
    queryFn: fetchEventLogList,
    placeholderData: (prev) => prev,
  });
}

export function useEventLogDetail(id: string | null | undefined) {
  return useQuery<SystemEventLog>({
    queryKey: eventLogKeys.detail(id ?? ""),
    queryFn: () => fetchEventLogDetail(id as string),
    enabled: Boolean(id),
  });
}
