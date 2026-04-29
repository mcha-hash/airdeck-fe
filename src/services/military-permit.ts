import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type MilitaryPermit = components["schemas"]["MilitaryPermitResponse"];
export type MilitaryPermitRequest = components["schemas"]["MilitaryPermitRequest"];

export interface MilitaryPermitListParams {
  keyword?: string;
}

const BASE = "/api/v1/military-permits";

export const militaryPermitKeys = {
  all: ["military-permit"] as const,
  lists: () => [...militaryPermitKeys.all, "list"] as const,
  list: (params: MilitaryPermitListParams) => [...militaryPermitKeys.lists(), params] as const,
  details: () => [...militaryPermitKeys.all, "detail"] as const,
  detail: (permitNo: string) => [...militaryPermitKeys.details(), permitNo] as const,
};

export async function fetchMilitaryPermitList(
  params: MilitaryPermitListParams
): Promise<MilitaryPermit[]> {
  return apiClient.get<MilitaryPermit[]>(BASE, { query: { ...params } });
}

export async function fetchMilitaryPermitDetail(permitNo: string): Promise<MilitaryPermit> {
  return apiClient.get<MilitaryPermit>(`${BASE}/${permitNo}`);
}

export async function createMilitaryPermit(body: MilitaryPermitRequest): Promise<MilitaryPermit> {
  return apiClient.post<MilitaryPermit>(BASE, body);
}

export async function updateMilitaryPermit(
  permitNo: string,
  body: MilitaryPermitRequest
): Promise<MilitaryPermit> {
  return apiClient.put<MilitaryPermit>(`${BASE}/${permitNo}`, body);
}

export async function deleteMilitaryPermit(permitNo: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${permitNo}`);
}

export function useMilitaryPermitList(params: MilitaryPermitListParams) {
  return useQuery<MilitaryPermit[]>({
    queryKey: militaryPermitKeys.list(params),
    queryFn: () => fetchMilitaryPermitList(params),
    placeholderData: (prev) => prev,
  });
}

export function useMilitaryPermitDetail(permitNo: string | null | undefined) {
  return useQuery<MilitaryPermit>({
    queryKey: militaryPermitKeys.detail(permitNo ?? ""),
    queryFn: () => fetchMilitaryPermitDetail(permitNo as string),
    enabled: Boolean(permitNo),
  });
}

export function useCreateMilitaryPermit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MilitaryPermitRequest) => createMilitaryPermit(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: militaryPermitKeys.lists() });
    },
  });
}

export function useUpdateMilitaryPermit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ permitNo, body }: { permitNo: string; body: MilitaryPermitRequest }) =>
      updateMilitaryPermit(permitNo, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: militaryPermitKeys.lists() });
      qc.invalidateQueries({ queryKey: militaryPermitKeys.detail(variables.permitNo) });
    },
  });
}

export function useDeleteMilitaryPermit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (permitNo: string) => deleteMilitaryPermit(permitNo),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: militaryPermitKeys.lists() });
    },
  });
}
