import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";
import { scheduleKeys } from "./schedule";

export type WeightBalance = components["schemas"]["WeightBalanceResponse"];
export type WeightBalanceCreateRequest =
  components["schemas"]["WeightBalanceCreateRequest"];
export type WeightBalanceUpdateRequest =
  components["schemas"]["WeightBalanceUpdateRequest"];

// BE 재설계: /api/v1/weight-balances 로 endpoint 이전 (scheduleId 기반)
const BASE = "/api/v1/weight-balances";

export const wbKeys = {
  all: ["weight-balance"] as const,
  detail: (scheduleId: string) =>
    [...wbKeys.all, "detail", scheduleId] as const,
  versions: (scheduleId: string) =>
    [...wbKeys.all, "versions", scheduleId] as const,
};

export async function fetchWeightBalance(
  scheduleId: string
): Promise<WeightBalance> {
  // 404 (W&B 미생성) 은 정상 케이스 — 빈 폼 표시. apiClient 자동 에러 토스트 억제.
  return apiClient.get<WeightBalance>(`${BASE}/${scheduleId}`, {
    skipErrorToast: true,
  });
}

export async function createWeightBalance(
  scheduleId: string,
  body: WeightBalanceCreateRequest
): Promise<WeightBalance> {
  // POST /api/v1/weight-balances?scheduleId=...
  return apiClient.post<WeightBalance>(BASE, body, { query: { scheduleId } });
}

export async function updateWeightBalance(
  scheduleId: string,
  body: WeightBalanceUpdateRequest
): Promise<WeightBalance> {
  // PUT /api/v1/weight-balances/{scheduleId}
  return apiClient.put<WeightBalance>(`${BASE}/${scheduleId}`, body);
}

export function useWeightBalance(scheduleId: string | null | undefined) {
  return useQuery<WeightBalance>({
    queryKey: wbKeys.detail(scheduleId ?? ""),
    queryFn: () => fetchWeightBalance(scheduleId as string),
    enabled: Boolean(scheduleId),
    // 404 (W&B 미생성) 는 정상 케이스. retry off.
    retry: false,
  });
}

export function useCreateWeightBalance(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: WeightBalanceCreateRequest) =>
      createWeightBalance(scheduleId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: wbKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: wbKeys.versions(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
    },
  });
}

export function useUpdateWeightBalance(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: WeightBalanceUpdateRequest) =>
      updateWeightBalance(scheduleId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: wbKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: wbKeys.versions(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
    },
  });
}

// W&B 버전 이력 조회 — GET /api/v1/weight-balances/{scheduleId}/versions
export async function fetchWeightBalanceVersions(
  scheduleId: string
): Promise<WeightBalance[]> {
  return apiClient.get<WeightBalance[]>(`${BASE}/${scheduleId}/versions`);
}

export function useWeightBalanceVersions(
  scheduleId: string | null | undefined
) {
  return useQuery<WeightBalance[]>({
    queryKey: wbKeys.versions(scheduleId ?? ""),
    queryFn: () => fetchWeightBalanceVersions(scheduleId as string),
    enabled: Boolean(scheduleId),
  });
}
