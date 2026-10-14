import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { scheduleKeys } from "./schedule";
import {
  documentsKeys,
  fetchDocumentGlobalList,
  type Document,
} from "./documents";
import type { components } from "@/types/api";

export type Ofp = components["schemas"]["OfpResponse"];
export type OfpRequestBody = components["schemas"]["OfpRequest"];
export type OfpPdfRequestBody = components["schemas"]["OfpPdfRequest"];
export type OfpPdfPreview = components["schemas"]["OfpPdfPreviewResponse"];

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

// PDF 제작 — header+legs+results(FE 계산완료본) 전송 → BE 가 재계산 없이 렌더 후
// 최신 temp 보관 + 미리보기 링크 메타({ previewUrl, sizeBytes }) 반환. 저장 아님.
export async function createOfpPdfPreview(
  ofpId: string,
  body: OfpPdfRequestBody,
): Promise<OfpPdfPreview> {
  return apiClient.post<OfpPdfPreview>(`${BASE}/${ofpId}/pdf`, body);
}

// previewUrl(절대 URL + 일회용 token, permitAll) → PDF blob.
// host 불일치 회피를 위해 path+token 만 추출해 apiClient(NEXT_PUBLIC_API_BASE_URL) 로 재요청.
export async function fetchOfpPdfPreviewBlob(previewUrl: string): Promise<Blob> {
  const u = new URL(previewUrl, "http://_");
  const token = u.searchParams.get("token") ?? undefined;
  return apiClient.getBlob(u.pathname, {
    query: token ? { token } : undefined,
    skipErrorToast: true,
  });
}

// 확정 — previewUrl 을 보내 최신 미리보기 temp 를 document_file 에 저장 (version 서버 채번).
export async function confirmOfpPdf(
  ofpId: string,
  previewUrl: string,
): Promise<Document> {
  return apiClient.post<Document>(`${BASE}/${ofpId}/pdf/confirm`, {
    previewUrl,
  });
}

// 반려 — 최신 temp 폐기 + 반려 사유 기록 (confirm 과 나란한 /pdf/reject, 문서 미저장).
export async function rejectOfp(ofpId: string, reason: string): Promise<Ofp> {
  return apiClient.post<Ofp>(`${BASE}/${ofpId}/pdf/reject`, { reason });
}

/** 이전 OFP 불러오기 목록 상한 — 최근 OFP 이 건수만큼만 조회한다 (건마다 GET 1회). */
export const RECENT_OFP_LIMIT = 20;

// 최근 OFP — OFP 목록 API 가 없어 확정 저장 문서 목록에서 ofpId 를 최신순으로 뽑아 단건 조회한다.
// 조회 실패한 건(삭제된 OFP 등)은 토스트 없이 건너뛴다.
export async function fetchRecentOfps(excludeId?: string): Promise<Ofp[]> {
  const docs = await fetchDocumentGlobalList("ofp");
  const ids = [
    ...new Set(
      [...docs]
        .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
        .map((d) => d.ofpId)
        .filter((id): id is string => !!id && id !== excludeId),
    ),
  ].slice(0, RECENT_OFP_LIMIT);
  const ofps = await Promise.all(
    ids.map((id) =>
      apiClient
        .get<Ofp>(`${BASE}/${id}`, { skipErrorToast: true })
        .catch(() => null),
    ),
  );
  return ofps.filter((o): o is Ofp => o !== null);
}

export function useRecentOfps(excludeId: string | undefined) {
  return useQuery<Ofp[]>({
    queryKey: [...ofpKeys.all, "recent", excludeId ?? ""] as const,
    queryFn: () => fetchRecentOfps(excludeId),
  });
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
    mutationFn: ({ ofpId, previewUrl }: { ofpId: string; previewUrl: string }) =>
      confirmOfpPdf(ofpId, previewUrl),
    onSuccess: (_doc, { ofpId }) => {
      // 저장 문서(type=ofp, key=ofpId) 단건/이력/전사 목록 + OFP 상세 갱신.
      qc.invalidateQueries({ queryKey: documentsKeys.single("ofp", ofpId) });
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
