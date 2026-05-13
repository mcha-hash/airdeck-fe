import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type DailyFlightLog = components["schemas"]["DailyFlightLogResponse"];
export type DailyFlightLogRequest =
  components["schemas"]["DailyFlightLogRequest"];

const BASE = "/api/v1/daily-flight-logs";

export const dailyFlightLogKeys = {
  all: ["daily-flight-log"] as const,
  lists: () => [...dailyFlightLogKeys.all, "list"] as const,
  list: (params: DailyFlightLogListParams) =>
    [...dailyFlightLogKeys.lists(), params] as const,
  details: () => [...dailyFlightLogKeys.all, "detail"] as const,
  detail: (id: string) => [...dailyFlightLogKeys.details(), id] as const,
};

export interface DailyFlightLogListParams {
  startDate?: string;
  endDate?: string;
}

export async function fetchDailyFlightLogList(
  params: DailyFlightLogListParams
): Promise<DailyFlightLog[]> {
  return apiClient.get<DailyFlightLog[]>(BASE, {
    query: {
      from: params.startDate,
      to: params.endDate,
    },
  });
}

export async function fetchDailyFlightLog(id: string): Promise<DailyFlightLog> {
  return apiClient.get<DailyFlightLog>(`${BASE}/${id}`);
}

export async function createDailyFlightLog(
  body: DailyFlightLogRequest
): Promise<DailyFlightLog> {
  return apiClient.post<DailyFlightLog>(BASE, body);
}

export async function updateDailyFlightLog(
  id: string,
  body: DailyFlightLogRequest
): Promise<DailyFlightLog> {
  return apiClient.put<DailyFlightLog>(`${BASE}/${id}`, body);
}

export async function deleteDailyFlightLog(id: string): Promise<void> {
  return apiClient.delete<void>(`${BASE}/${id}`);
}

export function useDailyFlightLogList(params: DailyFlightLogListParams = {}) {
  return useQuery<DailyFlightLog[]>({
    queryKey: dailyFlightLogKeys.list(params),
    queryFn: () => fetchDailyFlightLogList(params),
  });
}

export function useDailyFlightLog(id: string | null | undefined) {
  return useQuery<DailyFlightLog>({
    queryKey: dailyFlightLogKeys.detail(id ?? ""),
    queryFn: () => fetchDailyFlightLog(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateDailyFlightLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DailyFlightLogRequest) => createDailyFlightLog(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.lists() });
    },
  });
}

export function useUpdateDailyFlightLog(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DailyFlightLogRequest) => updateDailyFlightLog(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.lists() });
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.detail(id) });
    },
  });
}

export function useDeleteDailyFlightLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDailyFlightLog(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.lists() });
    },
  });
}
