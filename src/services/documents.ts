import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, request } from "@/lib/api/client";
import type { components } from "@/types/api";

export type Document = components["schemas"]["DocumentResponse"];

// 운항 문서 타입 — `/api/v1/documents/{type}/...` path 의 type 부분.
// PK 별 분류:
//   - date key:        daily-flight-log
//   - employeeNo key:  flight-experience-retention
//   - scheduleId key:  나머지 전부
export type DocumentType =
  | "fpl"
  | "wb"
  | "briefing-sheet"
  | "daily-flight-log"
  | "logbook"
  | "passenger-manifest"
  | "takeoff-landing-permit"
  | "flight-experience-certificate"
  | "flight-career-certificate"
  | "flight-experience-retention";

// upload form key 결정 — date / employeeNo / scheduleId 분기
const EMPLOYEE_NO_TYPES: ReadonlySet<DocumentType> = new Set([
  "flight-experience-retention",
]);

export function getDocumentKeyField(
  type: DocumentType
): "date" | "employeeNo" | "scheduleId" {
  if (type === "daily-flight-log") return "date";
  if (EMPLOYEE_NO_TYPES.has(type)) return "employeeNo";
  return "scheduleId";
}

export function isEmployeeNoDocument(type: DocumentType): boolean {
  return EMPLOYEE_NO_TYPES.has(type);
}

const BASE = "/api/v1/documents";

export const documentsKeys = {
  all: ["documents"] as const,
  list: (type: DocumentType, key: string) =>
    [...documentsKeys.all, type, "list", key] as const,
  single: (type: DocumentType, key: string, version?: number) =>
    [...documentsKeys.all, type, "single", key, version ?? "latest"] as const,
  globalList: (type: DocumentType) =>
    [...documentsKeys.all, type, "global-list"] as const,
};

// ─── scheduleId / date 별 단건·이력 ───────────────────────────────────────────

/**
 * 단건 조회 — default 는 최신 revision. ?version=N 으로 특정 revision.
 * W&B (1:N) 외에는 사실상 단건. FPL/Briefing 도 endpoint 는 동일 패턴.
 */
export async function fetchDocumentSingle(
  type: DocumentType,
  key: string,
  version?: number
): Promise<Document> {
  return apiClient.get<Document>(`${BASE}/${type}/${key}`, {
    query: version !== undefined ? { version } : undefined,
    // 미작성 단건은 404 → 정상 케이스로 처리.
    skipErrorToast: true,
  });
}

/**
 * 이력 list — scheduleId(또는 date) 의 모든 revision (revision DESC).
 * W&B 의 1:N 이력 표시 등에 사용.
 */
export async function fetchDocumentList(
  type: DocumentType,
  key: string
): Promise<Document[]> {
  return apiClient.get<Document[]>(`${BASE}/${type}/${key}/list`);
}

/**
 * 전사 list — 모든 schedule/date 의 문서 (관리·감사 화면용).
 */
export async function fetchDocumentGlobalList(
  type: DocumentType
): Promise<Document[]> {
  return apiClient.get<Document[]>(`${BASE}/${type}/list`);
}

/**
 * 파일 다운로드 URL — `<a href={url} download>` 또는 `window.open(url)` 사용.
 */
export function getDocumentFileUrl(
  type: DocumentType,
  key: string,
  version?: number
): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  const root = base.replace(/\/$/, "");
  const v = version !== undefined ? `?version=${version}` : "";
  return `${root}${BASE}/${type}/${key}/file${v}`;
}

// ─── Hooks ───────────────────────────────────────────────────────────────────

export function useDocumentSingle(
  type: DocumentType,
  key: string | null | undefined,
  version?: number
) {
  return useQuery<Document>({
    queryKey: documentsKeys.single(type, key ?? "", version),
    queryFn: () => fetchDocumentSingle(type, key as string, version),
    enabled: Boolean(key),
    retry: false,
  });
}

export function useDocumentList(
  type: DocumentType,
  key: string | null | undefined
) {
  return useQuery<Document[]>({
    queryKey: documentsKeys.list(type, key ?? ""),
    queryFn: () => fetchDocumentList(type, key as string),
    enabled: Boolean(key),
  });
}

export function useDocumentGlobalList(type: DocumentType) {
  return useQuery<Document[]>({
    queryKey: documentsKeys.globalList(type),
    queryFn: () => fetchDocumentGlobalList(type),
  });
}

// ─── 업로드 ──────────────────────────────────────────────────────────────────

/**
 * 문서 파일 업로드 (multipart/form-data).
 * - daily-flight-log: form key = "date"
 * - flight-experience-retention: form key = "employeeNo"
 * - 나머지: form key = "scheduleId"
 * apiClient.post 가 FormData 를 그대로 전달하면 Content-Type 헤더를 자동 제외하여
 * 브라우저가 boundary 를 자동 생성하도록 위임한다 (client.ts L127 FormData 분기 참고).
 */
export async function uploadDocument(
  type: DocumentType,
  key: string,
  file: File
): Promise<Document> {
  const form = new FormData();
  const keyName = getDocumentKeyField(type);
  form.append(keyName, key);
  form.append("file", file);
  // apiClient.post 는 FormData 를 그대로 fetch body 로 전달 (client.ts L127)
  return request<Document>(`${BASE}/${type}`, {
    method: "POST",
    body: form,
  });
}

export function useUploadDocument(type: DocumentType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, file }: { key: string; file: File }) =>
      uploadDocument(type, key, file),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: documentsKeys.list(type, vars.key) });
      qc.invalidateQueries({ queryKey: documentsKeys.globalList(type) });
    },
  });
}
