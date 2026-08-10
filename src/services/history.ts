import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";
import type { LocalTime } from "@/services/schedule";

// schedule.ts 와 같은 사유 — openapi-typescript 가 자바 LocalTime 을
// `{ hour, minute, ... }` 객체 스키마로 뽑아 버려, 서비스 경계에서 문자열로 통일한다.
export type FlightHistory = Omit<
  components["schemas"]["FlightHistoryResponse"],
  "etd" | "eta" | "atd" | "ata"
> & {
  etd?: LocalTime;
  eta?: LocalTime;
  atd?: LocalTime;
  ata?: LocalTime;
};

export interface FlightHistoryParams {
  startDate?: string;
  endDate?: string;
  /** 등록번호(registrationNo). BE 가 서버측에서 필터한다. */
  aircraftId?: string;
}

export const historyKeys = {
  all: ["history"] as const,
  flights: () => [...historyKeys.all, "flights"] as const,
  flightList: (params: FlightHistoryParams) =>
    [...historyKeys.flights(), params] as const,
};

const BASE = "/api/v1/history";

/** 운항이력 조회. BE 가 기간 최대 90일을 강제하며, 초과 시 400. */
export async function fetchFlightHistory(
  params: FlightHistoryParams
): Promise<FlightHistory[]> {
  return apiClient.get<FlightHistory[]>(`${BASE}/flights`, {
    query: { ...params },
  });
}

export function useFlightHistory(
  params: FlightHistoryParams,
  options?: { enabled?: boolean }
) {
  return useQuery<FlightHistory[]>({
    queryKey: historyKeys.flightList(params),
    queryFn: () => fetchFlightHistory(params),
    placeholderData: (prev) => prev,
    enabled: options?.enabled ?? true,
  });
}
