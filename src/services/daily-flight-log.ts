import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type DailyFlightLog = components["schemas"]["DailyFlightLogResponse"];
export type DailyFlightLogRequest =
  components["schemas"]["DailyFlightLogRequest"];

const BASE = "/api/v1/daily-flight-logs";

// standby_crew 는 BE 의 JSONB 컬럼이라 평문을 그대로 보내면 invalid JSON 으로 거부된다
// (DataIntegrityViolation → "데이터 무결성 위반" 토스트). FE 는 자유 텍스트(여러 명 줄바꿈)를
// JSON 문자열로 직렬화해 저장하고, 읽을 때 역직렬화한다. JSON string 방식이라 BE 컬럼이
// JSONB 든 일반 String 이든 양립하며, 과거 평문 데이터도 parse 측에서 하위호환 처리한다.
export function serializeStandbyCrew(
  text?: string | null
): string | undefined {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return undefined;
  return JSON.stringify(trimmed);
}

export function parseStandbyCrew(raw?: string | null): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") return parsed;
    // 혹시 BE 가 배열로 저장한 경우(JSON 배열 직렬화)도 줄바꿈으로 복원.
    if (Array.isArray(parsed)) return parsed.filter(Boolean).join("\n");
    return raw;
  } catch {
    return raw; // legacy 평문 — 하위호환
  }
}

export const dailyFlightLogKeys = {
  all: ["daily-flight-log"] as const,
  lists: () => [...dailyFlightLogKeys.all, "list"] as const,
  list: (params: DailyFlightLogListParams) =>
    [...dailyFlightLogKeys.lists(), params] as const,
  details: () => [...dailyFlightLogKeys.all, "detail"] as const,
  detail: (id: string) => [...dailyFlightLogKeys.details(), id] as const,
};

export interface DailyFlightLogListParams {
  startDate?: string;
  endDate?: string;
}

export async function fetchDailyFlightLogList(
  params: DailyFlightLogListParams
): Promise<DailyFlightLog[]> {
  return apiClient.get<DailyFlightLog[]>(BASE, {
    query: {
      from: params.startDate,
      to: params.endDate,
    },
  });
}

export async function fetchDailyFlightLog(id: string): Promise<DailyFlightLog> {
  return apiClient.get<DailyFlightLog>(`${BASE}/${id}`);
}

export async function createDailyFlightLog(
  body: DailyFlightLogRequest
): Promise<DailyFlightLog> {
  return apiClient.post<DailyFlightLog>(BASE, body);
}

export async function updateDailyFlightLog(
  id: string,
  body: DailyFlightLogRequest
): Promise<DailyFlightLog> {
  return apiClient.put<DailyFlightLog>(`${BASE}/${id}`, body);
}

export async function deleteDailyFlightLog(id: string): Promise<void> {
  return apiClient.delete<void>(`${BASE}/${id}`);
}

export function useDailyFlightLogList(params: DailyFlightLogListParams = {}) {
  return useQuery<DailyFlightLog[]>({
    queryKey: dailyFlightLogKeys.list(params),
    queryFn: () => fetchDailyFlightLogList(params),
    // 생성/저장 invalidate 후 refetch 동안 직전 데이터를 유지 — 오버레이 닫기
    // 애니메이션 중 좌측 리스트가 비었다 다시 차며 깜빡이는 현상 억제.
    placeholderData: keepPreviousData,
  });
}

export function useDailyFlightLog(id: string | null | undefined) {
  return useQuery<DailyFlightLog>({
    queryKey: dailyFlightLogKeys.detail(id ?? ""),
    queryFn: () => fetchDailyFlightLog(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateDailyFlightLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DailyFlightLogRequest) => createDailyFlightLog(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.lists() });
    },
  });
}

export function useUpdateDailyFlightLog(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DailyFlightLogRequest) => updateDailyFlightLog(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.lists() });
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.detail(id) });
    },
  });
}

export function useDeleteDailyFlightLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDailyFlightLog(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dailyFlightLogKeys.lists() });
    },
  });
}
