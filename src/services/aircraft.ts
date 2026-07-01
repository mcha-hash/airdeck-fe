import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import {
  deletePhoto,
  fetchPhotoBlob,
  uploadPhoto,
} from "@/lib/api/photo";
import type { components } from "@/types/api";

export type Aircraft = components["schemas"]["AircraftResponse"];
export type AircraftRequest = components["schemas"]["AircraftRequest"];

export interface AircraftListParams {
  keyword?: string;
}

/**
 * 운영 선택 UI(스케줄·전세·문서 작성, Fleet 타임라인)에서 노출할 기체만 남긴다.
 * RETIRED(퇴역) 기체는 제외하되, keepId(이미 배정된 기체의 registrationNo)는
 * status 와 무관하게 유지해 기존 스케줄 편집 시 선택값이 사라지지 않게 한다.
 * resource/fleet 관리 화면은 전체를 봐야 하므로 이 헬퍼를 쓰지 않는다.
 */
export function excludeRetiredAircraft<
  T extends { status?: string; registrationNo?: string },
>(list: T[], keepId?: string): T[] {
  return list.filter(
    (a) =>
      (a.status ?? "").toUpperCase() !== "RETIRED" ||
      (!!keepId && a.registrationNo === keepId)
  );
}

const BASE = "/api/v1/aircrafts";

export const aircraftKeys = {
  all: ["aircraft"] as const,
  lists: () => [...aircraftKeys.all, "list"] as const,
  list: (params: AircraftListParams) => [...aircraftKeys.lists(), params] as const,
  details: () => [...aircraftKeys.all, "detail"] as const,
  detail: (id: string) => [...aircraftKeys.details(), id] as const,
  photo: (id: string) => [...aircraftKeys.detail(id), "photo"] as const,
};

export async function fetchAircraftList(
  params: AircraftListParams
): Promise<Aircraft[]> {
  return apiClient.get<Aircraft[]>(BASE, { query: { ...params } });
}

export async function fetchAircraftDetail(id: string): Promise<Aircraft> {
  return apiClient.get<Aircraft>(`${BASE}/${id}`);
}

export async function createAircraft(body: AircraftRequest): Promise<Aircraft> {
  return apiClient.post<Aircraft>(BASE, body);
}

export async function updateAircraft(
  id: string,
  body: AircraftRequest
): Promise<Aircraft> {
  return apiClient.put<Aircraft>(`${BASE}/${id}`, body);
}

export async function deleteAircraft(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export function useAircraftList(params: AircraftListParams) {
  return useQuery<Aircraft[]>({
    queryKey: aircraftKeys.list(params),
    queryFn: () => fetchAircraftList(params),
    placeholderData: (prev) => prev,
    staleTime: 10 * 60_000, // 10분 — 준정적 마스터 데이터
    gcTime: 30 * 60_000,
  });
}

export function useAircraftDetail(id: string | null | undefined) {
  return useQuery<Aircraft>({
    queryKey: aircraftKeys.detail(id ?? ""),
    queryFn: () => fetchAircraftDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateAircraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AircraftRequest) => createAircraft(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aircraftKeys.lists() });
    },
  });
}

export function useUpdateAircraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: AircraftRequest }) =>
      updateAircraft(id, body),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: aircraftKeys.lists() });
      qc.invalidateQueries({ queryKey: aircraftKeys.detail(variables.id) });
    },
  });
}

export function useDeleteAircraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAircraft(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aircraftKeys.lists() });
    },
  });
}

// 사진: 404 (미등록) 은 정상 케이스로 간주, retry 비활성화.
export function useAircraftPhoto(id: string | null | undefined) {
  return useQuery<Blob | null>({
    queryKey: aircraftKeys.photo(id ?? ""),
    queryFn: () => fetchPhotoBlob(BASE, id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUploadAircraftPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      uploadPhoto(BASE, id, file),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: aircraftKeys.photo(v.id) });
      qc.invalidateQueries({ queryKey: aircraftKeys.lists() });
    },
  });
}

export function useDeleteAircraftPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePhoto(BASE, id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: aircraftKeys.photo(id) });
      qc.invalidateQueries({ queryKey: aircraftKeys.lists() });
    },
  });
}
