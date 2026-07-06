import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { scheduleKeys } from "./schedule";
import type { components } from "@/types/api";

export type Ofp = components["schemas"]["OfpResponse"];
export type OfpRequestBody = components["schemas"]["OfpRequest"];

const BASE = "/api/v1/ofps";

export const ofpKeys = {
  all: ["ofp"] as const,
  details: () => [...ofpKeys.all, "detail"] as const,
  detail: (id: string) => [...ofpKeys.details(), id] as const,
};

export async function fetchOfp(id: string): Promise<Ofp> {
  return apiClient.get<Ofp>(`${BASE}/${id}`);
}

export async function createOfp(body: OfpRequestBody): Promise<Ofp> {
  return apiClient.post<Ofp>(BASE, body);
}

export async function updateOfp(
  id: string,
  body: OfpRequestBody
): Promise<Ofp> {
  return apiClient.put<Ofp>(`${BASE}/${id}`, body);
}

export async function deleteOfp(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

// dry-run 검증 — 저장하지 않고 code/valid/message 만 반환.
export async function validateOfp(body: OfpRequestBody): Promise<Ofp> {
  return apiClient.post<Ofp>(`${BASE}/validate`, body);
}

export function useOfp(id: string | null | undefined) {
  return useQuery<Ofp>({
    queryKey: ofpKeys.detail(id ?? ""),
    queryFn: () => fetchOfp(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateOfp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: OfpRequestBody) => createOfp(body),
    onSuccess: (data) => {
      if (data.id) qc.invalidateQueries({ queryKey: ofpKeys.detail(data.id) });
      // trip_id/leg_sequence 채번이 멤버 스케줄에 파생 반영 — 리스트/상세/타임라인 갱신.
      qc.invalidateQueries({ queryKey: scheduleKeys.all });
    },
  });
}

export function useUpdateOfp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: OfpRequestBody }) =>
      updateOfp(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: ofpKeys.detail(v.id) });
      // 재편성(빠진 멤버 해제) 도 스케줄 파생 필드에 반영.
      qc.invalidateQueries({ queryKey: scheduleKeys.all });
    },
  });
}

export function useDeleteOfp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteOfp(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ofpKeys.detail(id) });
      // 연결편 해제 — 멤버 스케줄의 trip_id/leg_sequence 소거 반영.
      qc.invalidateQueries({ queryKey: scheduleKeys.all });
    },
  });
}

export function useValidateOfp() {
  return useMutation({
    mutationFn: (body: OfpRequestBody) => validateOfp(body),
  });
}
