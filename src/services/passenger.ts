import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { UnwrappedPage } from "@/lib/api/types";
import type { components } from "@/types/api";

export type Passenger = components["schemas"]["PassengerResponse"];
export type PassengerRequest = components["schemas"]["PassengerRequest"];

export interface PassengerListParams {
  keyword?: string;
  companyId?: string;
  status?: string;
  page?: number;
  size?: number;
  sort?: string;
  direction?: "ASC" | "DESC";
}

const BASE = "/api/v1/passengers";

export const passengerKeys = {
  all: ["passenger"] as const,
  lists: () => [...passengerKeys.all, "list"] as const,
  list: (params: PassengerListParams) =>
    [...passengerKeys.lists(), params] as const,
  details: () => [...passengerKeys.all, "detail"] as const,
  detail: (id: string) => [...passengerKeys.details(), id] as const,
};

export async function fetchPassengerList(
  params: PassengerListParams
): Promise<UnwrappedPage<Passenger>> {
  return apiClient.getPage<Passenger>(BASE, { query: { ...params } });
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
  return useQuery<UnwrappedPage<Passenger>>({
    queryKey: passengerKeys.list(params),
    queryFn: () => fetchPassengerList(params),
    placeholderData: (prev) => prev,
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
