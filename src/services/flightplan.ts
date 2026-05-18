import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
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
 * upsertFlightplan 의 409 fallback 경로에선 skipErrorToast 로 첫 시도 토스트 억제.
 */
async function createFlightplan(
  scheduleId: string,
  body: FlightplanRequest,
  init?: { skipErrorToast?: boolean }
): Promise<Flightplan> {
  return apiClient.post<Flightplan>(BASE, body, {
    query: { scheduleId },
    ...init,
  });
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
 *
 * POST 시 409 (BE 엔 이미 FPL 존재) 가 발생하는 회귀가 있음 —
 * GET /flightplans/{scheduleId}/versions 가 빈 배열 반환하지만 실제 DB 엔 row 있는
 * BE 응답 불일치 또는 invalidate refetch 캐시 race window 가 원인.
 * FPL 의 PK 가 scheduleId 라는 BE 정책 가정 하에 (line 817 schedule-fpl-tab 코멘트)
 * 409 시 PUT /flightplans/{scheduleId} 로 자동 fallback — 사용자 입장에선 한 번에 저장 성공.
 */
export async function upsertFlightplan(
  scheduleId: string,
  body: FlightplanRequest,
  existingId?: string
): Promise<Flightplan> {
  if (existingId) {
    return updateFlightplan(existingId, body);
  }
  try {
    // 첫 POST 는 toast 억제 — 409 fallback 경로에서 빨간 토스트 깜박임 방지.
    return await createFlightplan(scheduleId, body, { skipErrorToast: true });
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      // BE 엔 이미 있음 → PUT 으로 재시도. PK=scheduleId 가정.
      return updateFlightplan(scheduleId, body);
    }
    throw err;
  }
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
    onSuccess: (data) => {
      // BE 응답 row 가 valid version (>0) 인 경우에만 versions 캐시에 prepend —
      // BE 가 PUT 응답에 version 을 정확히 echo 하지 않거나 0 으로 반환하는 케이스가 있어
      // invalid 응답을 캐시에 푸시하면 latestVersion 이 오염됨. 그런 경우는 invalidate 만으로
      // versions endpoint refetch 결과를 정본으로 사용.
      if (data && typeof data.version === "number" && data.version > 0) {
        qc.setQueryData<Flightplan[]>(
          [...fplKeys.detail(scheduleId), "versions"] as const,
          (prev) => {
            const existing = prev ?? [];
            const filtered = existing.filter(
              (r) => r.version !== data.version
            );
            return [data, ...filtered];
          }
        );
      }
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
