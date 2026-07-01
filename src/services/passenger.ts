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

// BE §11 customer-passenger 스키마 복원 완료 (sync 2026-04-29):
// PassengerResponse 가 customer registry 전체 필드로 복원됨.
// PassengerRequest 에 companyId 포함 확인.
export type Passenger = components["schemas"]["PassengerResponse"];
export type PassengerRequest = components["schemas"]["PassengerRequest"];

export interface PassengerListParams {
  keyword?: string;
  companyId?: string;
  status?: string;
}

const BASE = "/api/v1/customer-passengers";

export const passengerKeys = {
  all: ["passenger"] as const,
  lists: () => [...passengerKeys.all, "list"] as const,
  list: (params: PassengerListParams) =>
    [...passengerKeys.lists(), params] as const,
  details: () => [...passengerKeys.all, "detail"] as const,
  detail: (id: string) => [...passengerKeys.details(), id] as const,
  photo: (id: string) => [...passengerKeys.detail(id), "photo"] as const,
};

export async function fetchPassengerList(
  params: PassengerListParams
): Promise<Passenger[]> {
  return apiClient.get<Passenger[]>(BASE, { query: { ...params } });
}

export async function fetchPassengerDetail(id: string): Promise<Passenger> {
  return apiClient.get<Passenger>(`${BASE}/${id}`);
}

export async function createPassenger(
  body: PassengerRequest
): Promise<Passenger> {
  return apiClient.post<Passenger>(BASE, body);
}

export async function updatePassenger(
  id: string,
  body: PassengerRequest
): Promise<Passenger> {
  return apiClient.put<Passenger>(`${BASE}/${id}`, body);
}

export async function deletePassenger(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export function usePassengerList(params: PassengerListParams) {
  return useQuery<Passenger[]>({
    queryKey: passengerKeys.list(params),
    queryFn: () => fetchPassengerList(params),
    placeholderData: (prev) => prev,
    staleTime: 10 * 60_000, // 10분 — 준정적 마스터 데이터
    gcTime: 30 * 60_000,
  });
}

export function usePassengerDetail(id: string | null | undefined) {
  return useQuery<Passenger>({
    queryKey: passengerKeys.detail(id ?? ""),
    queryFn: () => fetchPassengerDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreatePassenger() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PassengerRequest) => createPassenger(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: passengerKeys.lists() });
    },
  });
}

export function useUpdatePassenger() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PassengerRequest }) =>
      updatePassenger(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: passengerKeys.lists() });
      qc.invalidateQueries({ queryKey: passengerKeys.detail(v.id) });
    },
  });
}

export function useDeletePassenger() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePassenger(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: passengerKeys.lists() });
    },
  });
}

// 사진: 404 (미등록) 은 정상 케이스로 간주, retry 비활성화.
export function usePassengerPhoto(id: string | null | undefined) {
  return useQuery<Blob | null>({
    queryKey: passengerKeys.photo(id ?? ""),
    queryFn: () => fetchPhotoBlob(BASE, id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUploadPassengerPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      uploadPhoto(BASE, id, file),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: passengerKeys.photo(v.id) });
      qc.invalidateQueries({ queryKey: passengerKeys.lists() });
    },
  });
}

export function useDeletePassengerPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePhoto(BASE, id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: passengerKeys.photo(id) });
      qc.invalidateQueries({ queryKey: passengerKeys.lists() });
    },
  });
}
