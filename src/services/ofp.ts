import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { scheduleKeys } from "./schedule";
import { documentsKeys, type Document } from "./documents";
import type { components } from "@/types/api";

export type Ofp = components["schemas"]["OfpResponse"];
export type OfpRequestBody = components["schemas"]["OfpRequest"];
export type OfpPdfRequestBody = components["schemas"]["OfpPdfRequest"];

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

// PDF 미리보기 — header+legs+results(FE 계산완료본) 전송 → BE 가 재계산 없이 렌더 후
// 최신 temp 보관 + PDF bytes 반환. 저장 아님. 확정(confirmOfpPdf) 전 필수 선행 호출.
export async function previewOfpPdf(
  ofpId: string,
  body: OfpPdfRequestBody,
): Promise<Blob> {
  return apiClient.postBlob(`${BASE}/${ofpId}/pdf`, body);
}

// 확정 — 최신 temp PDF 를 document_file 에 저장 (body 없음, version++ append-only).
// previewOfpPdf 로 temp 가 먼저 만들어져 있어야 함 (없으면 400).
export async function confirmOfpPdf(ofpId: string): Promise<Document> {
  return apiClient.post<Document>(`${BASE}/${ofpId}/pdf/confirm`);
}

// 반려 — 최신 temp 폐기 + 반려 사유 기록 (confirm 대칭, 문서 미저장).
export async function rejectOfp(ofpId: string, reason: string): Promise<Ofp> {
  return apiClient.post<Ofp>(`${BASE}/${ofpId}/reject`, { reason });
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

export function useConfirmOfpPdf() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ofpId: string) => confirmOfpPdf(ofpId),
    onSuccess: (_doc, ofpId) => {
      // 저장 문서(type=ofp, key=ofpId) 이력/전사 목록 + OFP 상세 갱신.
      qc.invalidateQueries({ queryKey: documentsKeys.list("ofp", ofpId) });
      qc.invalidateQueries({ queryKey: documentsKeys.globalList("ofp") });
      qc.invalidateQueries({ queryKey: ofpKeys.detail(ofpId) });
    },
  });
}

export function useRejectOfp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ofpId, reason }: { ofpId: string; reason: string }) =>
      rejectOfp(ofpId, reason),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: ofpKeys.detail(v.ofpId) });
    },
  });
}
