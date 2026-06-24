import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

// 노선/구간별 연료 기본값 마스터 — 출발+도착 헬리포트 코드로 defaultFuelKg 를 관리.
// PK 는 surrogate UUID(id). 자연키(출발+도착)는 lookup 전용.
export type RouteSegmentDefaultResponse =
  components["schemas"]["RouteSegmentDefaultResponse"];
export type RouteSegmentDefaultRequest =
  components["schemas"]["RouteSegmentDefaultRequest"];

const BASE = "/api/v1/route-segment-defaults";

export const routeSegmentDefaultKeys = {
  all: ["route-segment-default"] as const,
  lists: () => [...routeSegmentDefaultKeys.all, "list"] as const,
  list: () => [...routeSegmentDefaultKeys.lists()] as const,
  details: () => [...routeSegmentDefaultKeys.all, "detail"] as const,
  detail: (id: string) => [...routeSegmentDefaultKeys.details(), id] as const,
  lookups: () => [...routeSegmentDefaultKeys.all, "lookup"] as const,
  lookup: (departure: string, arrival: string) =>
    [...routeSegmentDefaultKeys.lookups(), departure, arrival] as const,
};

export async function fetchRouteSegmentDefaultList(): Promise<
  RouteSegmentDefaultResponse[]
> {
  return apiClient.get<RouteSegmentDefaultResponse[]>(BASE);
}

export async function fetchRouteSegmentDefaultDetail(
  id: string,
): Promise<RouteSegmentDefaultResponse> {
  return apiClient.get<RouteSegmentDefaultResponse>(`${BASE}/${id}`);
}

export async function createRouteSegmentDefault(
  body: RouteSegmentDefaultRequest,
): Promise<RouteSegmentDefaultResponse> {
  return apiClient.post<RouteSegmentDefaultResponse>(BASE, body);
}

export async function updateRouteSegmentDefault(
  id: string,
  body: RouteSegmentDefaultRequest,
): Promise<RouteSegmentDefaultResponse> {
  return apiClient.put<RouteSegmentDefaultResponse>(`${BASE}/${id}`, body);
}

export async function deleteRouteSegmentDefault(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

// 출발→도착 구간 기본값 조회. 매칭 없으면 BE 가 404/null 반환 가능 → graceful 처리.
// 미등록 구간은 정상 흐름이므로 skipErrorToast 로 전역 에러 토스트를 억제한다.
export async function lookupRouteSegmentDefault(
  departure: string,
  arrival: string,
): Promise<RouteSegmentDefaultResponse> {
  return apiClient.get<RouteSegmentDefaultResponse>(
    `${BASE}/lookup?departure=${encodeURIComponent(
      departure,
    )}&arrival=${encodeURIComponent(arrival)}`,
    { skipErrorToast: true },
  );
}

export function useRouteSegmentDefaultList() {
  return useQuery<RouteSegmentDefaultResponse[]>({
    queryKey: routeSegmentDefaultKeys.list(),
    queryFn: fetchRouteSegmentDefaultList,
    placeholderData: (prev) => prev,
  });
}

export function useRouteSegmentDefaultDetail(id: string | null | undefined) {
  return useQuery<RouteSegmentDefaultResponse>({
    queryKey: routeSegmentDefaultKeys.detail(id ?? ""),
    queryFn: () => fetchRouteSegmentDefaultDetail(id as string),
    enabled: Boolean(id),
  });
}

// 출발·도착이 모두 채워졌을 때만 enabled. retry 0 — 미등록 구간(404)에서 재시도 불필요.
export function useRouteSegmentDefaultLookup(
  departure: string | null | undefined,
  arrival: string | null | undefined,
) {
  const dep = (departure ?? "").trim();
  const arr = (arrival ?? "").trim();
  return useQuery<RouteSegmentDefaultResponse>({
    queryKey: routeSegmentDefaultKeys.lookup(dep, arr),
    queryFn: () => lookupRouteSegmentDefault(dep, arr),
    enabled: dep.length > 0 && arr.length > 0,
    retry: false,
  });
}

export function useCreateRouteSegmentDefault() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RouteSegmentDefaultRequest) =>
      createRouteSegmentDefault(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: routeSegmentDefaultKeys.lists() });
      qc.invalidateQueries({ queryKey: routeSegmentDefaultKeys.lookups() });
    },
  });
}

export function useUpdateRouteSegmentDefault() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: RouteSegmentDefaultRequest;
    }) => updateRouteSegmentDefault(id, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: routeSegmentDefaultKeys.lists() });
      qc.invalidateQueries({
        queryKey: routeSegmentDefaultKeys.detail(variables.id),
      });
      qc.invalidateQueries({ queryKey: routeSegmentDefaultKeys.lookups() });
    },
  });
}

export function useDeleteRouteSegmentDefault() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteRouteSegmentDefault(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: routeSegmentDefaultKeys.lists() });
      qc.invalidateQueries({ queryKey: routeSegmentDefaultKeys.lookups() });
    },
  });
}
