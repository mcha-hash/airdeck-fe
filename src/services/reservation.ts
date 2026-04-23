import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type Reservation = components["schemas"]["ReservationResponse"];
export type ReservationDetail = components["schemas"]["ReservationDetailResponse"];
export type ReservationCreateRequest =
  components["schemas"]["ReservationCreateRequest"];
export type ReservationUpdateRequest =
  components["schemas"]["ReservationUpdateRequest"];

export interface ReservationListParams {
  status?: string;
  companyId?: string;
  startDate?: string;
  endDate?: string;
}

const BASE = "/api/v1/reservation-contracts";

export const reservationKeys = {
  all: ["reservation"] as const,
  lists: () => [...reservationKeys.all, "list"] as const,
  list: (params: ReservationListParams) =>
    [...reservationKeys.lists(), params] as const,
  details: () => [...reservationKeys.all, "detail"] as const,
  detail: (id: string) => [...reservationKeys.details(), id] as const,
};

export async function fetchReservationList(
  params: ReservationListParams
): Promise<Reservation[]> {
  return apiClient.get<Reservation[]>(BASE, { query: { ...params } });
}

export async function fetchReservationDetail(
  id: string
): Promise<ReservationDetail> {
  return apiClient.get<ReservationDetail>(`${BASE}/${id}`);
}

export async function createReservation(
  body: ReservationCreateRequest
): Promise<Reservation> {
  return apiClient.post<Reservation>(BASE, body);
}

export async function updateReservation(
  id: string,
  body: ReservationUpdateRequest
): Promise<Reservation> {
  return apiClient.put<Reservation>(`${BASE}/${id}`, body);
}

export async function deleteReservation(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export async function confirmReservation(id: string): Promise<void> {
  await apiClient.post<void>(`${BASE}/${id}/confirm`);
}

export function useReservationList(params: ReservationListParams) {
  return useQuery<Reservation[]>({
    queryKey: reservationKeys.list(params),
    queryFn: () => fetchReservationList(params),
    placeholderData: (prev) => prev,
  });
}

export function useReservationDetail(id: string | null | undefined) {
  return useQuery<ReservationDetail>({
    queryKey: reservationKeys.detail(id ?? ""),
    queryFn: () => fetchReservationDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReservationCreateRequest) => createReservation(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reservationKeys.lists() });
    },
  });
}

export function useUpdateReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: ReservationUpdateRequest;
    }) => updateReservation(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      qc.invalidateQueries({ queryKey: reservationKeys.detail(v.id) });
    },
  });
}

export function useDeleteReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteReservation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: reservationKeys.lists() });
    },
  });
}

export function useConfirmReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => confirmReservation(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      qc.invalidateQueries({ queryKey: reservationKeys.detail(id) });
    },
  });
}
