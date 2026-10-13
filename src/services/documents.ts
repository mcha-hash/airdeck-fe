import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, request } from "@/lib/api/client";
import { getBaseUrl } from "@/lib/api/base-url";
import { safeUploadFilename } from "@/lib/pdf-utils";
import type { components } from "@/types/api";

export type Document = components["schemas"]["DocumentResponse"];

// 운항 문서 타입 — `/api/v1/documents/{type}/...` path 의 type 부분.
// PK 별 분류 (sync-api 2026-07-30 — 기단 문서 4종 + 헬리포트 문서 1종 추가로 17종):
//   - date key:            daily-flight-log
//   - registrationNo key:  logbook, airworthiness-certificate, operating-limitations,
//                          noise-certificate, registration-certificate, radio-station-license (기단/항공기 단위)
//   - employeeNo key:      flight-experience-retention, flight-experience-certificate, flight-career-certificate
//   - heliportCode key:    off-airport-landing-permit (장외 이착륙장 단위)
//   - ofpId key:           ofp
//   - scheduleId key:      나머지 전부
// DocumentResponse 는 employeeNo / registrationNo / heliportCode / ofpId / docDate 를 별도 필드로 갖는다.
export type DocumentType =
  | "fpl"
  | "wb"
  | "briefing-sheet"
  | "daily-flight-log"
  | "logbook"
  | "airworthiness-certificate"
  | "operating-limitations"
  | "noise-certificate"
  | "registration-certificate"
  | "radio-station-license"
  | "off-airport-landing-permit"
  | "passenger-manifest"
  | "takeoff-landing-permit"
  | "flight-experience-certificate"
  | "flight-career-certificate"
  | "flight-experience-retention"
  | "ofp";

// crew(직원) 단위 도큐먼트 — BE upload query key="employeeNo".
const EMPLOYEE_NO_TYPES: ReadonlySet<DocumentType> = new Set([
  "flight-experience-retention",
  "flight-experience-certificate",
  "flight-career-certificate",
]);

// aircraft(기단) 단위 도큐먼트 — BE upload query key="registrationNo".
const REGISTRATION_NO_TYPES: ReadonlySet<DocumentType> = new Set([
  "logbook",
  "airworthiness-certificate",
  "operating-limitations",
  "noise-certificate",
  "registration-certificate",
  "radio-station-license",
]);

// heliport(장외 이착륙장) 단위 도큐먼트 — BE upload query key="heliportCode".
const HELIPORT_CODE_TYPES: ReadonlySet<DocumentType> = new Set([
  "off-airport-landing-permit",
]);

export function getDocumentKeyField(
  type: DocumentType
): "date" | "employeeNo" | "registrationNo" | "heliportCode" | "scheduleId" | "ofpId" {
  if (type === "ofp") return "ofpId";
  if (type === "daily-flight-log") return "date";
  if (REGISTRATION_NO_TYPES.has(type)) return "registrationNo";
  if (EMPLOYEE_NO_TYPES.has(type)) return "employeeNo";
  if (HELIPORT_CODE_TYPES.has(type)) return "heliportCode";
  return "scheduleId";
}

export function isEmployeeNoDocument(type: DocumentType): boolean {
  return EMPLOYEE_NO_TYPES.has(type);
}

export function isRegistrationNoDocument(type: DocumentType): boolean {
  return REGISTRATION_NO_TYPES.has(type);
}

export function isHeliportCodeDocument(type: DocumentType): boolean {
  return HELIPORT_CODE_TYPES.has(type);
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
 * 최신(또는 지정 revision) 파일 Blob. 미작성(404)·조회 실패는 null —
 * 브리핑 PDF 에 OFP·W&B 를 덧붙이는 등 "있으면 쓰는" 용도라 정상 케이스로 다룬다.
 */
export async function fetchDocumentFileBlob(
  type: DocumentType,
  key: string,
  version?: number
): Promise<Blob | null> {
  try {
    return await apiClient.getBlob(`${BASE}/${type}/${key}/file`, {
      query: version !== undefined ? { version } : undefined,
      skipErrorToast: true,
    });
  } catch {
    return null;
  }
}

/**
 * 파일 다운로드 URL — `<a href={url} download>` 또는 `window.open(url)` 사용.
 */
export function getDocumentFileUrl(
  type: DocumentType,
  key: string,
  version?: number
): string {
  const v = version !== undefined ? `?version=${version}` : "";
  return `${getBaseUrl()}${BASE}/${type}/${key}/file${v}`;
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
 *     - "registrationNo":  logbook / airworthiness-certificate / operating-limitations /
 *                          noise-certificate / registration-certificate / radio-station-license (기단/항공기 단위)
 *     - "employeeNo":      flight-career-certificate / flight-experience-certificate / flight-experience-retention
 *     - "heliportCode":    off-airport-landing-permit (장외 이착륙장 단위)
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
  // BE 가 파일명 문자를 검증한다(한글·공백 등이면 400). 호출부가 이미 정규화했으면 no-op.
  const safeName = safeUploadFilename(file.name, `${type}_${key}`);
  form.append(
    "file",
    safeName === file.name
      ? file
      : new File([file], safeName, { type: file.type })
  );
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

// ─── 삭제 ────────────────────────────────────────────────────────────────────

/**
 * 문서 삭제.
 * - version 미지정 → 해당 PK 의 모든 version soft delete (BE 가 trash 행으로 이동)
 * - version 지정   → 그 version 만 단건 삭제
 *
 * passenger-manifest 도 같은 path 형태 (`/{scheduleId}`) 라 동작은 하지만,
 * passenger-manifest 는 (scheduleId + passengerId) 복합 PK 라 단건 delete 가 의미 없음 →
 * 호출부에서 type 분기 필요. 일반 7종 (logbook/airworthiness-certificate/fpl/wb/briefing-sheet/
 * daily-flight-log/takeoff-landing-permit/career/experience/retention) 은 이 함수로 충분.
 */
export async function deleteDocument(
  type: DocumentType,
  key: string,
  version?: number,
): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${type}/${key}`, {
    query: version !== undefined ? { version } : undefined,
  });
}

export function useDeleteDocument(type: DocumentType) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, version }: { key: string; version?: number }) =>
      deleteDocument(type, key, version),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: documentsKeys.list(type, vars.key) });
      qc.invalidateQueries({ queryKey: documentsKeys.globalList(type) });
      qc.invalidateQueries({
        queryKey: documentsKeys.single(type, vars.key, vars.version),
      });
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
