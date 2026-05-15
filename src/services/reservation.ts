import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

export type Reservation = components["schemas"]["ReservationResponse"];
// BE 가 ReservationDetailResponse 를 ReservationResponse 로 통합 (sync 2026-04-28).
// 기존 호출부 호환을 위해 alias 만 유지.
export type ReservationDetail = Reservation;
// BE ReservationCreateRequest + ReservationUpdateRequest → 단일 ReservationRequest (sync 2026-04-29).
export type ReservationRequest = components["schemas"]["ReservationRequest"];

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
  body: ReservationRequest
): Promise<Reservation> {
  return apiClient.post<Reservation>(BASE, body);
}

export async function updateReservation(
  id: string,
  body: ReservationRequest
): Promise<Reservation> {
  return apiClient.put<Reservation>(`${BASE}/${id}`, body);
}

export async function deleteReservation(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

// BE sync 2026-05-15 (2차): 상태별 전용 endpoint 5종 신설.
// 기존 /confirm·/complete·/cancel 은 deprecated (BE swagger 명시).
// `/status/confirmed` 가 진짜 CONFIRMED 로 전환 (이전 /confirm 의 EXECUTING 혼동 해결).
// CANCELED 만 ?reason 쿼리 파라미터로 사유 전달 가능 (BE 가 memo 누적).
export type ReservationStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "EXECUTING"
  | "COMPLETED"
  | "CANCELED";

const RESERVATION_STATUS_PATH: Record<ReservationStatus, string> = {
  DRAFT: "draft",
  CONFIRMED: "confirmed",
  EXECUTING: "executing",
  COMPLETED: "completed",
  CANCELED: "canceled",
};

export async function setReservationStatus(
  id: string,
  target: ReservationStatus,
  reason?: string,
): Promise<Reservation> {
  const path = RESERVATION_STATUS_PATH[target];
  return apiClient.post<Reservation>(
    `${BASE}/${id}/status/${path}`,
    undefined,
    target === "CANCELED" && reason ? { query: { reason } } : undefined,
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
    mutationFn: (body: ReservationRequest) => createReservation(body),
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
      body: ReservationRequest;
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

export function useSetReservationStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      target,
      reason,
    }: {
      id: string;
      target: ReservationStatus;
      reason?: string;
    }) => setReservationStatus(id, target, reason),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      qc.invalidateQueries({ queryKey: reservationKeys.detail(v.id) });
    },
  });
}
