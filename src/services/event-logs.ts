import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  const raw = await apiClient.get<unknown>(BASE);
  // BE 가 Spring Page 래퍼(`{ content: [...] }`)로 보낼 가능성 방어.
  if (Array.isArray(raw)) return raw as SystemEventLog[];
  if (
    raw &&
    typeof raw === "object" &&
    Array.isArray((raw as { content?: unknown }).content)
  ) {
    return (raw as { content: SystemEventLog[] }).content;
  }
  return [];
}

export async function fetchEventLogDetail(id: string): Promise<SystemEventLog> {
  return apiClient.get<SystemEventLog>(`${BASE}/${id}`);
}

export function useEventLogList() {
  return useQuery<SystemEventLog[]>({
    queryKey: eventLogKeys.list(),
    queryFn: fetchEventLogList,
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

export function useEventLogDetail(id: string | null | undefined) {
  return useQuery<SystemEventLog>({
    queryKey: eventLogKeys.detail(id ?? ""),
    queryFn: () => fetchEventLogDetail(id as string),
    enabled: Boolean(id),
  });
}

export async function patchEventLogRead(
  id: string,
  isRead: boolean
): Promise<SystemEventLog> {
  return apiClient.patch<SystemEventLog>(`${BASE}/${id}`, { isRead });
}

export function useMarkEventLogRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) =>
      patchEventLogRead(id, isRead),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: eventLogKeys.lists() });
      qc.invalidateQueries({ queryKey: eventLogKeys.detail(v.id) });
    },
  });
}

// BE 에 일괄 API 가 없어 개별 PATCH 를 병렬 실행.
export function useMarkAllEventLogsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await Promise.all(ids.map((id) => patchEventLogRead(id, true)));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: eventLogKeys.lists() });
      qc.invalidateQueries({ queryKey: eventLogKeys.details() });
    },
  });
}
