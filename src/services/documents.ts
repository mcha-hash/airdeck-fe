import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, request } from "@/lib/api/client";
import type { components } from "@/types/api";

export type Document = components["schemas"]["DocumentResponse"];

// 운항 문서 타입 — `/api/v1/documents/{type}/...` path 의 type 부분.
// PK 별 분류 (sync-api 2026-05-27 BE v0.61.2 — logbook PK 가 employeeNo → registrationNo 로 전환):
//   - date key:            daily-flight-log
//   - registrationNo key:  logbook (기단/항공기 단위 — 종전 pilot 단위에서 변경)
//   - employeeNo key:      flight-experience-retention, flight-experience-certificate, flight-career-certificate
//   - scheduleId key:      나머지 전부
// DocumentResponse 는 employeeNo (FCC/FEC/FER 전용) 와 registrationNo (LOGBOOK 전용) 별도 필드.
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

// crew(직원) 단위 도큐먼트 — BE upload query key="employeeNo".
const EMPLOYEE_NO_TYPES: ReadonlySet<DocumentType> = new Set([
  "flight-experience-retention",
  "flight-experience-certificate",
  "flight-career-certificate",
]);

// aircraft(기단) 단위 도큐먼트 — BE upload query key="registrationNo".
const REGISTRATION_NO_TYPES: ReadonlySet<DocumentType> = new Set(["logbook"]);

export function getDocumentKeyField(
  type: DocumentType
): "date" | "employeeNo" | "registrationNo" | "scheduleId" {
  if (type === "daily-flight-log") return "date";
  if (REGISTRATION_NO_TYPES.has(type)) return "registrationNo";
  if (EMPLOYEE_NO_TYPES.has(type)) return "employeeNo";
  return "scheduleId";
}

export function isEmployeeNoDocument(type: DocumentType): boolean {
  return EMPLOYEE_NO_TYPES.has(type);
}

export function isRegistrationNoDocument(type: DocumentType): boolean {
  return REGISTRATION_NO_TYPES.has(type);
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
 * 문서 파일 업로드.
 * - multipart body: file 만
 * - PK 는 query parameter 로 전달 — BE 가 @RequestParam 으로 받음 (file-metadata 패턴과 동일).
 *   key field 명 (getDocumentKeyField 가 type 별로 매핑):
 *     - "date":            daily-flight-log
 *     - "registrationNo":  logbook (기단/항공기 단위, BE v0.61.2 부터)
 *     - "employeeNo":      flight-career-certificate / flight-experience-certificate / flight-experience-retention
 *     - "scheduleId":      나머지 전부 (fpl / wb / briefing-sheet / passenger-manifest / takeoff-landing-permit)
 * BE 가 swagger 주석상 "multipart body (scheduleId + file)" 라고 표기하지만 실제 controller 는
 * @RequestParam 으로 query 에서 읽음 — form field 로 보내면 400 "필수 파라미터 누락" 응답.
 */
export async function uploadDocument(
  type: DocumentType,
  key: string,
  file: File
): Promise<Document> {
  const form = new FormData();
  form.append("file", file);
  const keyName = getDocumentKeyField(type);
  return request<Document>(`${BASE}/${type}`, {
    method: "POST",
    body: form,
    query: { [keyName]: key },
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

// ─── passenger-manifest 전용 ────────────────────────────────────────────────
// BE 시그니처 특수: scheduleId + passengerId + manifestType 3개 query 필수.
// 일반 uploadDocument 헬퍼가 단일 PK 만 지원하므로 별도 함수 + hook 제공.
// docs/upload_2 (swagger): "Upload — multipart (scheduleId + passengerId + manifestType + file)".

export type PassengerManifestType = "LONG_TERM_CHARTER" | "REGULAR";

export async function uploadPassengerManifest(args: {
  scheduleId: string;
  passengerId: string;
  manifestType: PassengerManifestType;
  file: File;
}): Promise<Document> {
  const form = new FormData();
  form.append("file", args.file);
  return request<Document>(`${BASE}/passenger-manifest`, {
    method: "POST",
    body: form,
    query: {
      scheduleId: args.scheduleId,
      passengerId: args.passengerId,
      manifestType: args.manifestType,
    },
  });
}

export function useUploadPassengerManifest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: uploadPassengerManifest,
    onSuccess: (_, vars) => {
      qc.invalidateQueries({
        queryKey: documentsKeys.list("passenger-manifest", vars.scheduleId),
      });
      qc.invalidateQueries({
        queryKey: documentsKeys.globalList("passenger-manifest"),
      });
    },
  });
}
