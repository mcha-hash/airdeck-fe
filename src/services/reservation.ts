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
export type ReservationSchedule = components["schemas"]["ScheduleResponse"];
export type ReservationScheduleRequest =
  components["schemas"]["ScheduleCreateRequest"];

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
  schedules: (reservationId: string) =>
    [...reservationKeys.detail(reservationId), "schedules"] as const,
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

export async function fetchReservationSchedules(
  reservationId: string
): Promise<ReservationSchedule[]> {
  return apiClient.get<ReservationSchedule[]>(
    `${BASE}/${reservationId}/schedules`
  );
}

export async function addReservationSchedule(
  reservationId: string,
  body: ReservationScheduleRequest
): Promise<ReservationSchedule> {
  return apiClient.post<ReservationSchedule>(
    `${BASE}/${reservationId}/schedules`,
    body
  );
}

export async function updateReservationSchedule(
  reservationId: string,
  scheduleId: string,
  body: ReservationScheduleRequest
): Promise<ReservationSchedule> {
  return apiClient.put<ReservationSchedule>(
    `${BASE}/${reservationId}/schedules/${scheduleId}`,
    body
  );
}

export async function deleteReservationSchedule(
  reservationId: string,
  scheduleId: string
): Promise<void> {
  await apiClient.delete<void>(
    `${BASE}/${reservationId}/schedules/${scheduleId}`
  );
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

export function useReservationSchedules(
  reservationId: string | null | undefined
) {
  return useQuery<ReservationSchedule[]>({
    queryKey: reservationKeys.schedules(reservationId ?? ""),
    queryFn: () => fetchReservationSchedules(reservationId as string),
    enabled: Boolean(reservationId),
  });
}

export function useAddReservationSchedule(reservationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReservationScheduleRequest) =>
      addReservationSchedule(reservationId, body),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: reservationKeys.schedules(reservationId),
      });
      qc.invalidateQueries({
        queryKey: reservationKeys.detail(reservationId),
      });
    },
  });
}

export function useUpdateReservationSchedule(reservationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      scheduleId,
      body,
    }: {
      scheduleId: string;
      body: ReservationScheduleRequest;
    }) => updateReservationSchedule(reservationId, scheduleId, body),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: reservationKeys.schedules(reservationId),
      });
      qc.invalidateQueries({
        queryKey: reservationKeys.detail(reservationId),
      });
    },
  });
}

export function useDeleteReservationSchedule(reservationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (scheduleId: string) =>
      deleteReservationSchedule(reservationId, scheduleId),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: reservationKeys.schedules(reservationId),
      });
      qc.invalidateQueries({
        queryKey: reservationKeys.detail(reservationId),
      });
    },
  });
}
