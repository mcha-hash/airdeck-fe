import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";
import { documentsKeys, type DocumentType } from "./documents";
import { scheduleKeys } from "./schedule";

// Phase C-1 마이그레이션: /api/v1/file-metadata 폐기 → /api/v1/documents 통합.
// 호출처(schedule-fpl-tab) 의 import 를 최소 변경하기 위해 hook 시그니처는 유지.
// 내부 구현은 documents endpoint 로 교체.

export type FileMetadata = components["schemas"]["DocumentResponse"];

// entityType → DocumentType 매핑 (documentsKeys 인자 타입 일치)
function toDocType(entityType: string): DocumentType {
  switch (entityType.toUpperCase()) {
    case "FPL":
      return "fpl";
    case "WB":
      return "wb";
    case "BRIEFING":
    case "BRIEFING_SHEET":
      return "briefing-sheet";
    case "DAILY_FLIGHT_LOG":
      return "daily-flight-log";
    default:
      // 알 수 없는 타입은 fpl 로 fallback (타입 안전성 유지)
      return "fpl";
  }
}

const DOCS_BASE = "/api/v1/documents";

export const fileMetadataKeys = {
  all: ["file-metadata"] as const,
  byEntity: (entityType: string, entityId: string) =>
    [...fileMetadataKeys.all, "by-entity", entityType, entityId] as const,
};

/**
 * 특정 entity (FPL / WB 등) 의 첨부 파일 목록 조회.
 * documents/{type}/{key}/list 로 리다이렉트.
 */
export async function fetchFileMetadataByEntity(
  entityType: string,
  entityId: string
): Promise<FileMetadata[]> {
  const type = toDocType(entityType);
  return apiClient.get<FileMetadata[]>(`${DOCS_BASE}/${type}/${entityId}/list`);
}

/**
 * 파일 업로드 — multipart/form-data.
 * POST /api/v1/documents/{type}?scheduleId=...
 */
export async function uploadFileMetadata(args: {
  entityType: string;
  entityId: string;
  file: File;
}): Promise<FileMetadata> {
  const type = toDocType(args.entityType);
  const form = new FormData();
  form.append("file", args.file);
  return apiClient.post<FileMetadata>(`${DOCS_BASE}/${type}`, form, {
    query: { scheduleId: args.entityId },
  });
}

/**
 * 파일 삭제 — DELETE /api/v1/documents/fpl/{scheduleId} (전체 revision soft delete).
 * id 는 scheduleId 로 처리 (documents 삭제 endpoint 는 scheduleId 기반).
 */
export async function deleteFileMetadata(
  scheduleId: string,
  entityType = "FPL"
): Promise<void> {
  const type = toDocType(entityType);
  await apiClient.delete<void>(`${DOCS_BASE}/${type}/${scheduleId}`);
}

/**
 * 파일 다운로드 URL — documents/{type}/{key}/file.
 * id 파라미터는 scheduleId 로 처리.
 */
export function getFileDownloadUrl(
  scheduleId: string,
  entityType = "FPL"
): string {
  const type = toDocType(entityType);
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  return `${base.replace(/\/$/, "")}${DOCS_BASE}/${type}/${scheduleId}/file`;
}

// ─── Hooks ───────────────────────────────────────────────────────────────────

export function useFileMetadataByEntity(
  entityType: string,
  entityId: string | null | undefined
) {
  return useQuery<FileMetadata[]>({
    queryKey: fileMetadataKeys.byEntity(entityType, entityId ?? ""),
    queryFn: () => fetchFileMetadataByEntity(entityType, entityId as string),
    enabled: Boolean(entityId),
  });
}

export function useUploadFileMetadata(entityType: string, entityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) =>
      uploadFileMetadata({ entityType, entityId, file }),
    onSuccess: () => {
      // 1) schedule-fpl-tab 의 첨부 목록 (entityType+entityId 단위)
      qc.invalidateQueries({
        queryKey: fileMetadataKeys.byEntity(entityType, entityId),
      });
      // 2) Documentation > FPL list 패널이 보는 전사 list 와 개별 revision list
      //    — Phase C-1 통합 후 같은 documents 테이블에 저장되므로 같이 갱신.
      const docType = toDocType(entityType);
      qc.invalidateQueries({ queryKey: documentsKeys.globalList(docType) });
      qc.invalidateQueries({ queryKey: documentsKeys.list(docType, entityId) });
      // 3) schedule list/detail 의 FPL 배지(fplId) 도 새 업로드 반영
      qc.invalidateQueries({ queryKey: scheduleKeys.all });
    },
  });
}

export function useDeleteFileMetadata(entityType: string, entityId: string) {
  const qc = useQueryClient();
  return useMutation({
    // id 는 개별 문서 id 가 아닌 scheduleId 기준 전체 삭제.
    // schedule-fpl-tab 은 f.id (DocumentResponse.id = scheduleId 범위 내 단건 uuid) 를 전달하나
    // documents delete endpoint 가 scheduleId 기준이므로 entityId 로 고정.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    mutationFn: (_id: string) => deleteFileMetadata(entityId, entityType),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: fileMetadataKeys.byEntity(entityType, entityId),
      });
    },
  });
}
