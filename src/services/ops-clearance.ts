import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type OpsClearance = components["schemas"]["OpsClearanceResponse"];
export type OpsClearanceRequest = components["schemas"]["OpsClearanceRequest"];

export interface OpsClearanceListParams {
  keyword?: string;
}

const BASE = "/api/v1/ops-clearances";

export const opsClearanceKeys = {
  all: ["ops-clearance"] as const,
  lists: () => [...opsClearanceKeys.all, "list"] as const,
  list: (params: OpsClearanceListParams) => [...opsClearanceKeys.lists(), params] as const,
  details: () => [...opsClearanceKeys.all, "detail"] as const,
  detail: (clearanceNo: string) => [...opsClearanceKeys.details(), clearanceNo] as const,
  bySchedule: (scheduleId: string) => [...opsClearanceKeys.all, "by-schedule", scheduleId] as const,
};

export async function fetchOpsClearanceList(
  params: OpsClearanceListParams
): Promise<OpsClearance[]> {
  return apiClient.get<OpsClearance[]>(BASE, { query: { ...params } });
}

export async function fetchOpsClearanceDetail(clearanceNo: string): Promise<OpsClearance> {
  return apiClient.get<OpsClearance>(`${BASE}/${clearanceNo}`);
}

export async function fetchOpsClearancesBySchedule(scheduleId: string): Promise<OpsClearance[]> {
  return apiClient.get<OpsClearance[]>(`${BASE}/by-schedule/${scheduleId}`);
}

export async function createOpsClearance(body: OpsClearanceRequest): Promise<OpsClearance> {
  return apiClient.post<OpsClearance>(BASE, body);
}

export async function updateOpsClearance(
  clearanceNo: string,
  body: OpsClearanceRequest
): Promise<OpsClearance> {
  return apiClient.put<OpsClearance>(`${BASE}/${clearanceNo}`, body);
}

export async function deleteOpsClearance(clearanceNo: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${clearanceNo}`);
}

export function useOpsClearanceList(params: OpsClearanceListParams) {
  return useQuery<OpsClearance[]>({
    queryKey: opsClearanceKeys.list(params),
    queryFn: () => fetchOpsClearanceList(params),
    placeholderData: (prev) => prev,
  });
}

export function useOpsClearanceDetail(clearanceNo: string | null | undefined) {
  return useQuery<OpsClearance>({
    queryKey: opsClearanceKeys.detail(clearanceNo ?? ""),
    queryFn: () => fetchOpsClearanceDetail(clearanceNo as string),
    enabled: Boolean(clearanceNo),
  });
}

export function useOpsClearancesBySchedule(scheduleId: string | null | undefined) {
  return useQuery<OpsClearance[]>({
    queryKey: opsClearanceKeys.bySchedule(scheduleId ?? ""),
    queryFn: () => fetchOpsClearancesBySchedule(scheduleId as string),
    enabled: Boolean(scheduleId),
  });
}

export function useCreateOpsClearance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: OpsClearanceRequest) => createOpsClearance(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: opsClearanceKeys.lists() });
    },
  });
}

export function useUpdateOpsClearance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clearanceNo, body }: { clearanceNo: string; body: OpsClearanceRequest }) =>
      updateOpsClearance(clearanceNo, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: opsClearanceKeys.lists() });
      qc.invalidateQueries({ queryKey: opsClearanceKeys.detail(variables.clearanceNo) });
    },
  });
}

export function useDeleteOpsClearance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clearanceNo: string) => deleteOpsClearance(clearanceNo),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: opsClearanceKeys.lists() });
    },
  });
}
