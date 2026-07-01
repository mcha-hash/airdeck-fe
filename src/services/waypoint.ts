import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type Waypoint = components["schemas"]["WaypointResponse"];
export type WaypointRequest = components["schemas"]["WaypointRequest"];

export interface WaypointListParams {
  keyword?: string;
}

const BASE = "/api/v1/waypoints";

export const waypointKeys = {
  all: ["waypoint"] as const,
  lists: () => [...waypointKeys.all, "list"] as const,
  list: (params: WaypointListParams) => [...waypointKeys.lists(), params] as const,
  details: () => [...waypointKeys.all, "detail"] as const,
  detail: (code: string) => [...waypointKeys.details(), code] as const,
};

export async function fetchWaypointList(
  params: WaypointListParams
): Promise<Waypoint[]> {
  return apiClient.get<Waypoint[]>(BASE, { query: { ...params } });
}

export async function fetchWaypointDetail(code: string): Promise<Waypoint> {
  return apiClient.get<Waypoint>(`${BASE}/${code}`);
}

export async function createWaypoint(body: WaypointRequest): Promise<Waypoint> {
  return apiClient.post<Waypoint>(BASE, body);
}

export async function updateWaypoint(
  code: string,
  body: WaypointRequest
): Promise<Waypoint> {
  return apiClient.put<Waypoint>(`${BASE}/${code}`, body);
}

export async function deleteWaypoint(code: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${code}`);
}

export function useWaypointList(params: WaypointListParams) {
  return useQuery<Waypoint[]>({
    queryKey: waypointKeys.list(params),
    queryFn: () => fetchWaypointList(params),
    placeholderData: (prev) => prev,
    staleTime: 10 * 60_000, // 10분 — 준정적 마스터 데이터
    gcTime: 30 * 60_000,
  });
}

export function useWaypointDetail(code: string | null | undefined) {
  return useQuery<Waypoint>({
    queryKey: waypointKeys.detail(code ?? ""),
    queryFn: () => fetchWaypointDetail(code as string),
    enabled: Boolean(code),
  });
}

export function useCreateWaypoint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: WaypointRequest) => createWaypoint(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: waypointKeys.lists() });
    },
  });
}

export function useUpdateWaypoint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: WaypointRequest }) =>
      updateWaypoint(code, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: waypointKeys.lists() });
      qc.invalidateQueries({ queryKey: waypointKeys.detail(variables.code) });
    },
  });
}

export function useDeleteWaypoint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => deleteWaypoint(code),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: waypointKeys.lists() });
    },
  });
}
