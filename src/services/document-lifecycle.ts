/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

// Phase C-1: file-metadata 리소스 폐기 → documents 단일 리소스로 통합.
// LifecycleResource 타입은 하위 호환 유지를 위해 export 하되 "documents" 고정.

export type Document = components["schemas"]["DocumentResponse"];
export type ArchiveSummary = components["schemas"]["ArchiveSummaryResponse"];

// 하위 호환: 호출처가 "documents" 를 전달하던 인수를 그대로 수용.
// file-metadata 분기 제거 — documents 단일.
export type LifecycleResource = "documents";

// TrashSummary: Swagger 에 별도 스키마 없음 — documents trash/summary 응답 inline 정의.
export type TrashSummary = {
  count?: number;
  totalBytes?: number;
  retentionDays?: number;
  nextPurgeAt?: string;
};

const BASE = "/api/v1/documents";

export const lifecycleKeys = {
  all: ["document-lifecycle"] as const,
  trashList: (_resource: LifecycleResource) =>
    [...lifecycleKeys.all, "documents", "trash", "list"] as const,
  trashSummary: (_resource: LifecycleResource) =>
    [...lifecycleKeys.all, "documents", "trash", "summary"] as const,
  archiveList: (_resource: LifecycleResource) =>
    [...lifecycleKeys.all, "documents", "archive", "list"] as const,
  archiveSummary: (_resource: LifecycleResource) =>
    [...lifecycleKeys.all, "documents", "archive", "summary"] as const,
};

// ─── Trash ───────────────────────────────────────────────────────────────────

async function fetchTrashList(): Promise<Document[]> {
  return apiClient.get<Document[]>(`${BASE}/trash`);
}

async function fetchTrashSummary(): Promise<TrashSummary> {
  return apiClient.get<TrashSummary>(`${BASE}/trash/summary`);
}

async function restoreItem(id: string): Promise<void> {
  await apiClient.put<void>(`${BASE}/trash/${id}/restore`, {});
}

async function archiveItem(id: string): Promise<void> {
  await apiClient.put<void>(`${BASE}/trash/${id}/archive`, {});
}

async function purgeNow(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/trash/${id}`);
}

async function restoreBatch(ids: string[]): Promise<void> {
  await apiClient.post<void>(`${BASE}/trash/restore-batch`, ids);
}

async function purgeBatch(ids: string[]): Promise<void> {
  await apiClient.post<void>(`${BASE}/trash/purge-batch`, ids);
}

async function emptyTrash(): Promise<void> {
  await apiClient.post<void>(`${BASE}/trash/empty`, {});
}

// ─── Archive ─────────────────────────────────────────────────────────────────

async function fetchArchiveList(): Promise<Document[]> {
  return apiClient.get<Document[]>(`${BASE}/archive`);
}

async function fetchArchiveSummary(): Promise<ArchiveSummary> {
  return apiClient.get<ArchiveSummary>(`${BASE}/archive/summary`);
}

async function unarchiveItem(id: string): Promise<void> {
  await apiClient.put<void>(`${BASE}/archive/${id}/unarchive`, {});
}

// ─── Hooks ───────────────────────────────────────────────────────────────────

// _resource 파라미터는 하위 호환용. 내부는 항상 documents endpoint 사용.

export function useTrashList(_resource: LifecycleResource, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.trashList("documents"),
    queryFn: fetchTrashList,
    enabled,
  });
}

export function useTrashSummary(_resource: LifecycleResource, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.trashSummary("documents"),
    queryFn: fetchTrashSummary,
    enabled,
  });
}

export function useArchiveList(_resource: LifecycleResource, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.archiveList("documents"),
    queryFn: fetchArchiveList,
    enabled,
  });
}

export function useArchiveSummary(
  _resource: LifecycleResource,
  enabled = true
) {
  return useQuery({
    queryKey: lifecycleKeys.archiveSummary("documents"),
    queryFn: fetchArchiveSummary,
    enabled,
  });
}

function useLifecycleMutation<TArgs>(fn: (args: TArgs) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: lifecycleKeys.trashList("documents") });
      qc.invalidateQueries({
        queryKey: lifecycleKeys.trashSummary("documents"),
      });
      qc.invalidateQueries({
        queryKey: lifecycleKeys.archiveList("documents"),
      });
      qc.invalidateQueries({
        queryKey: lifecycleKeys.archiveSummary("documents"),
      });
    },
  });
}

export function useRestoreItem(_resource: LifecycleResource) {
  return useLifecycleMutation<string>((id) => restoreItem(id));
}

export function useArchiveItem(_resource: LifecycleResource) {
  return useLifecycleMutation<string>((id) => archiveItem(id));
}

export function usePurgeNow(_resource: LifecycleResource) {
  return useLifecycleMutation<string>((id) => purgeNow(id));
}

export function useRestoreBatch(_resource: LifecycleResource) {
  return useLifecycleMutation<string[]>((ids) => restoreBatch(ids));
}

export function usePurgeBatch(_resource: LifecycleResource) {
  return useLifecycleMutation<string[]>((ids) => purgeBatch(ids));
}

export function useEmptyTrash(_resource: LifecycleResource) {
  return useLifecycleMutation<void>(() => emptyTrash());
}

export function useUnarchiveItem(_resource: LifecycleResource) {
  return useLifecycleMutation<string>((id) => unarchiveItem(id));
}
