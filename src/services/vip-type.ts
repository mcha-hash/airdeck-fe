import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type VipTypeResponse = components["schemas"]["VipTypeResponse"];
export type VipTypeRequest = components["schemas"]["VipTypeRequest"];

const BASE = "/api/v1/vip-types";

export const vipTypeKeys = {
  all: ["vip-type"] as const,
  lists: () => [...vipTypeKeys.all, "list"] as const,
  list: () => [...vipTypeKeys.lists()] as const,
  details: () => [...vipTypeKeys.all, "detail"] as const,
  detail: (code: string) => [...vipTypeKeys.details(), code] as const,
};

export async function fetchVipTypeList(): Promise<VipTypeResponse[]> {
  return apiClient.get<VipTypeResponse[]>(BASE);
}

export async function fetchVipTypeDetail(code: string): Promise<VipTypeResponse> {
  return apiClient.get<VipTypeResponse>(`${BASE}/${code}`);
}

export async function createVipType(body: VipTypeRequest): Promise<VipTypeResponse> {
  return apiClient.post<VipTypeResponse>(BASE, body);
}

export async function updateVipType(
  code: string,
  body: VipTypeRequest
): Promise<VipTypeResponse> {
  return apiClient.put<VipTypeResponse>(`${BASE}/${code}`, body);
}

export async function deleteVipType(code: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${code}`);
}

export function useVipTypeList() {
  return useQuery<VipTypeResponse[]>({
    queryKey: vipTypeKeys.list(),
    queryFn: fetchVipTypeList,
    placeholderData: (prev) => prev,
    staleTime: 10 * 60_000, // 10분 — 준정적 마스터 데이터
    gcTime: 30 * 60_000,
  });
}

export function useVipTypeDetail(code: string | null | undefined) {
  return useQuery<VipTypeResponse>({
    queryKey: vipTypeKeys.detail(code ?? ""),
    queryFn: () => fetchVipTypeDetail(code as string),
    enabled: Boolean(code),
  });
}

export function useCreateVipType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: VipTypeRequest) => createVipType(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: vipTypeKeys.lists() });
    },
  });
}

export function useUpdateVipType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: VipTypeRequest }) =>
      updateVipType(code, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: vipTypeKeys.lists() });
      qc.invalidateQueries({ queryKey: vipTypeKeys.detail(variables.code) });
    },
  });
}

export function useDeleteVipType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => deleteVipType(code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: vipTypeKeys.lists() });
    },
  });
}
