import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";
import { scheduleKeys } from "./schedule";

// BE 가 LocalTime 을 객체 스키마로 뽑아 버려서 `string` 으로 강제 변환 (schedule.ts 와 동일 처리).
export type Flightplan = Omit<
  components["schemas"]["FlightplanResponse"],
  "departureTime"
> & { departureTime?: string };
export type FlightplanRequest = Omit<
  components["schemas"]["FlightplanRequest"],
  "departureTime"
> & { departureTime?: string };

const BASE = "/api/v1/flightplans";

export const fplKeys = {
  all: ["flightplan"] as const,
  list: () => [...fplKeys.all, "list"] as const,
  detail: (scheduleId: string) =>
    [...fplKeys.all, "detail", scheduleId] as const,
};

/**
 * FPL 단건 조회 — GET /api/v1/flightplans/{scheduleId}[?version=N].
 *
 * FPL 의 PK 는 scheduleId (docs/12-fpl-icao-doc4444.md, docs/fpl-icao-doc4444.schema.json).
 * 따라서 path 의 {id} 자리에 scheduleId 를 그대로 전달한다.
 * 404 (FPL 미생성) 은 정상 케이스 — skipErrorToast 로 자동 토스트 억제, 호출자가 빈 폼 처리.
 * version 을 전달하면 해당 버전 단건을 조회; 생략 시 최신.
 */
export async function fetchFlightplan(
  scheduleId: string,
  version?: number
): Promise<Flightplan> {
  return apiClient.get<Flightplan>(`${BASE}/${scheduleId}`, {
    query: version !== undefined ? { version } : undefined,
    skipErrorToast: true,
  });
}

/**
 * FPL 생성 — POST /api/v1/flightplans?scheduleId=...
 */
async function createFlightplan(
  scheduleId: string,
  body: FlightplanRequest
): Promise<Flightplan> {
  return apiClient.post<Flightplan>(BASE, body, { query: { scheduleId } });
}

/**
 * FPL 수정 — PUT /api/v1/flightplans/{id}
 */
async function updateFlightplan(
  id: string,
  body: FlightplanRequest
): Promise<Flightplan> {
  return apiClient.put<Flightplan>(`${BASE}/${id}`, body);
}

/**
 * id 없으면 POST(생성), 있으면 PUT(수정).
 */
export async function upsertFlightplan(
  scheduleId: string,
  body: FlightplanRequest,
  existingId?: string
): Promise<Flightplan> {
  if (existingId) {
    return updateFlightplan(existingId, body);
  }
  return createFlightplan(scheduleId, body);
}

/**
 * FPL 버전 이력 조회 — GET /api/v1/flightplans/{scheduleId}/versions.
 * 데이터 row 의 모든 revision 반환 (BE 최신순). PDF 첨부와는 별개.
 */
export async function fetchFlightplanVersions(
  scheduleId: string
): Promise<Flightplan[]> {
  return apiClient.get<Flightplan[]>(`${BASE}/${scheduleId}/versions`);
}

export function useFlightplanVersions(scheduleId: string | null | undefined) {
  return useQuery<Flightplan[]>({
    queryKey: [...fplKeys.detail(scheduleId ?? ""), "versions"] as const,
    queryFn: () => fetchFlightplanVersions(scheduleId as string),
    enabled: Boolean(scheduleId),
  });
}

/**
 * FPL 전체 목록 조회 — GET /api/v1/flightplans.
 */
export async function fetchFlightplanList(): Promise<Flightplan[]> {
  return apiClient.get<Flightplan[]>(BASE);
}

export function useFlightplanList() {
  return useQuery<Flightplan[]>({
    queryKey: fplKeys.list(),
    queryFn: fetchFlightplanList,
  });
}

export function useFlightplan(
  scheduleId: string | null | undefined,
  version?: number
) {
  return useQuery<Flightplan>({
    queryKey:
      version !== undefined
        ? ([...fplKeys.detail(scheduleId ?? ""), "version", version] as const)
        : fplKeys.detail(scheduleId ?? ""),
    queryFn: () => fetchFlightplan(scheduleId as string, version),
    enabled: Boolean(scheduleId),
    retry: false,
  });
}

export function useUpsertFlightplan(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      body,
      existingId,
    }: {
      body: FlightplanRequest;
      existingId?: string;
    }) => upsertFlightplan(scheduleId, body, existingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: fplKeys.detail(scheduleId) });
      // fplKeys.all — list 캐시까지 함께 갱신 (목록 즉시 반영).
      qc.invalidateQueries({ queryKey: fplKeys.all });
      // schedule 전 view(list/detail/timeline/calendar) 일괄 invalidate —
      // fplId 가 새로 생기면 schedule-card 의 FPL 배지가 즉시 반영되어야 함.
      // scheduleKeys.all 은 prefix 이므로 detail/lists/timeline/calendar 모두 포함.
      qc.invalidateQueries({ queryKey: scheduleKeys.all });
    },
  });
}
