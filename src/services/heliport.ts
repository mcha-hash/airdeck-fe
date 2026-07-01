import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type Heliport = components["schemas"]["HeliportResponse"];
export type HeliportRequest = components["schemas"]["HeliportRequest"];
export type Clearance = components["schemas"]["ClearanceResponse"];
export type ClearanceRequest = components["schemas"]["ClearanceRequest"];

export interface HeliportListParams {
  keyword?: string;
  status?: string;
}

const BASE = "/api/v1/heliports";

export const heliportKeys = {
  all: ["heliport"] as const,
  lists: () => [...heliportKeys.all, "list"] as const,
  list: (params: HeliportListParams) => [...heliportKeys.lists(), params] as const,
  search: (keyword: string) => [...heliportKeys.all, "search", keyword] as const,
  details: () => [...heliportKeys.all, "detail"] as const,
  detail: (id: string) => [...heliportKeys.details(), id] as const,
  clearances: (heliportId: string) =>
    [...heliportKeys.detail(heliportId), "clearances"] as const,
  allClearances: () => [...heliportKeys.all, "clearances", "all"] as const,
};

export async function fetchHeliportList(
  params: HeliportListParams
): Promise<Heliport[]> {
  return apiClient.get<Heliport[]>(BASE, { query: { ...params } });
}

export async function fetchHeliportDetail(id: string): Promise<Heliport> {
  return apiClient.get<Heliport>(`${BASE}/${id}`);
}

export async function searchHeliports(keyword: string): Promise<Heliport[]> {
  return apiClient.get<Heliport[]>(`${BASE}/search`, { query: { keyword } });
}

export async function createHeliport(body: HeliportRequest): Promise<Heliport> {
  return apiClient.post<Heliport>(BASE, body);
}

export async function updateHeliport(
  id: string,
  body: HeliportRequest
): Promise<Heliport> {
  return apiClient.put<Heliport>(`${BASE}/${id}`, body);
}

export async function deleteHeliport(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export async function fetchClearances(heliportId: string): Promise<Clearance[]> {
  return apiClient.get<Clearance[]>(`${BASE}/${heliportId}/clearances`);
}

export async function fetchAllClearances(): Promise<Clearance[]> {
  return apiClient.get<Clearance[]>("/api/v1/heliport-clearances");
}

export async function addClearance(
  heliportId: string,
  body: ClearanceRequest
): Promise<Clearance> {
  return apiClient.post<Clearance>(`${BASE}/${heliportId}/clearances`, body);
}

export async function updateClearance(
  heliportId: string,
  clearanceId: string,
  body: ClearanceRequest
): Promise<Clearance> {
  return apiClient.put<Clearance>(
    `${BASE}/${heliportId}/clearances/${clearanceId}`,
    body
  );
}

export async function deleteClearance(
  heliportId: string,
  clearanceId: string
): Promise<void> {
  await apiClient.delete<void>(
    `${BASE}/${heliportId}/clearances/${clearanceId}`
  );
}

export function useHeliportList(params: HeliportListParams) {
  return useQuery<Heliport[]>({
    queryKey: heliportKeys.list(params),
    queryFn: () => fetchHeliportList(params),
    placeholderData: (prev) => prev,
    staleTime: 10 * 60_000, // 10분 — 준정적 마스터 데이터
    gcTime: 30 * 60_000,
  });
}

export function useHeliportDetail(id: string | null | undefined) {
  return useQuery<Heliport>({
    queryKey: heliportKeys.detail(id ?? ""),
    queryFn: () => fetchHeliportDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useHeliportSearch(keyword: string, minLength = 1) {
  return useQuery<Heliport[]>({
    queryKey: heliportKeys.search(keyword),
    queryFn: () => searchHeliports(keyword),
    enabled: keyword.length >= minLength,
    staleTime: 30_000,
  });
}

export function useCreateHeliport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: HeliportRequest) => createHeliport(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: heliportKeys.lists() });
    },
  });
}

export function useUpdateHeliport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: HeliportRequest }) =>
      updateHeliport(id, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: heliportKeys.lists() });
      qc.invalidateQueries({ queryKey: heliportKeys.detail(variables.id) });
    },
  });
}

export function useDeleteHeliport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteHeliport(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: heliportKeys.lists() });
    },
  });
}

export function useAllClearances() {
  return useQuery<Clearance[]>({
    queryKey: heliportKeys.allClearances(),
    queryFn: fetchAllClearances,
    placeholderData: (prev) => prev,
  });
}

export function useClearances(heliportId: string | null | undefined) {
  return useQuery<Clearance[]>({
    queryKey: heliportKeys.clearances(heliportId ?? ""),
    queryFn: () => fetchClearances(heliportId as string),
    enabled: Boolean(heliportId),
  });
}

export function useAddClearance(heliportId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ClearanceRequest) => addClearance(heliportId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: heliportKeys.clearances(heliportId) });
      // BE 가 허가 변경 시 헬기장 status(Type B) 즉시 재계산 → 헬기장 재조회.
      qc.invalidateQueries({ queryKey: heliportKeys.lists() });
      qc.invalidateQueries({ queryKey: heliportKeys.detail(heliportId) });
    },
  });
}

export function useUpdateClearance(heliportId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clearanceId,
      body,
    }: {
      clearanceId: string;
      body: ClearanceRequest;
    }) => updateClearance(heliportId, clearanceId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: heliportKeys.clearances(heliportId) });
      // BE 가 허가 변경 시 헬기장 status(Type B) 즉시 재계산 → 헬기장 재조회.
      qc.invalidateQueries({ queryKey: heliportKeys.lists() });
      qc.invalidateQueries({ queryKey: heliportKeys.detail(heliportId) });
    },
  });
}

export function useDeleteClearance(heliportId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clearanceId: string) =>
      deleteClearance(heliportId, clearanceId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: heliportKeys.clearances(heliportId) });
      // BE 가 허가 변경 시 헬기장 status(Type B) 즉시 재계산 → 헬기장 재조회.
      qc.invalidateQueries({ queryKey: heliportKeys.lists() });
      qc.invalidateQueries({ queryKey: heliportKeys.detail(heliportId) });
    },
  });
}
