import {
  useMutation,
  useQueries,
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
import {
  fromApiCrewCurrency,
  type CrewCurrencyResponse as CrewCurrencyView,
} from "@/lib/crew-currency";

export type Crew = components["schemas"]["CrewMemberResponse"];
export type CrewCurrency = components["schemas"]["CrewCurrencyResponse"];
export type CrewRequest = components["schemas"]["CrewMemberRequest"];
export type FlightHours = components["schemas"]["FlightHoursResponse"];
export type DutyLimit = components["schemas"]["DutyLimitResponse"];
export type CrewDutyTime = components["schemas"]["CrewDutyTimeResponse"];
export type CrewTimeValue = components["schemas"]["CrewTimeValueResponse"];

export interface CrewListParams {
  keyword?: string;
  status?: string;
  crewRole?: string;
}

export interface AvailabilityParams {
  date: string;
  startTime?: string;
  endTime?: string;
}

const BASE = "/api/v1/crew-members";

export const crewKeys = {
  all: ["crew"] as const,
  lists: () => [...crewKeys.all, "list"] as const,
  list: (params: CrewListParams) => [...crewKeys.lists(), params] as const,
  details: () => [...crewKeys.all, "detail"] as const,
  detail: (id: string) => [...crewKeys.details(), id] as const,
  flightHours: (id: string, period?: string) =>
    [...crewKeys.detail(id), "flight-hours", period ?? "all"] as const,
  dutyLimits: (id: string) => [...crewKeys.detail(id), "duty-limits"] as const,
  currency: (id: string) => [...crewKeys.detail(id), "currency"] as const,
  dutyTime: (id: string) => [...crewKeys.detail(id), "duty-time"] as const,
  airborneFlightTime: (id: string) =>
    [...crewKeys.detail(id), "airborne-flight-time"] as const,
  availability: (id: string, params: AvailabilityParams) =>
    [...crewKeys.detail(id), "availability", params] as const,
  photo: (id: string) => [...crewKeys.detail(id), "photo"] as const,
};

export async function fetchCrewList(
  params: CrewListParams
): Promise<Crew[]> {
  const raw = await apiClient.get<{ content?: Crew[] } | Crew[]>(BASE, {
    query: { ...params },
  });
  if (Array.isArray(raw)) return raw;
  return raw?.content ?? [];
}

export async function fetchCrewDetail(id: string): Promise<Crew> {
  return apiClient.get<Crew>(`${BASE}/${id}`);
}

export async function createCrew(body: CrewRequest): Promise<Crew> {
  return apiClient.post<Crew>(BASE, body);
}

export async function updateCrew(
  id: string,
  body: CrewRequest
): Promise<Crew> {
  return apiClient.put<Crew>(`${BASE}/${id}`, body);
}

export async function deleteCrew(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export async function deactivateCrew(
  id: string,
  reason?: string
): Promise<Crew> {
  return apiClient.patch<Crew>(
    `${BASE}/${id}/deactivate`,
    undefined,
    { query: reason ? { reason } : undefined }
  );
}

export async function activateCrew(
  id: string,
  reason?: string
): Promise<Crew> {
  return apiClient.patch<Crew>(
    `${BASE}/${id}/activate`,
    undefined,
    { query: reason ? { reason } : undefined }
  );
}

export async function fetchFlightHours(
  id: string,
  period?: string
): Promise<FlightHours> {
  return apiClient.get<FlightHours>(`${BASE}/${id}/flight-hours`, {
    query: period ? { period } : undefined,
  });
}

// 근무/승무 시간 법정 한도 검증 (FOM 2.8.1). BE 가 referenceDate 기준 롤링 시간창으로
// 카테고리×시간창별 누적·한도·초과를 산출해 반환. 한도값이 BE 권위 — FE 하드코딩 불필요.
export async function fetchDutyLimits(id: string): Promise<DutyLimit> {
  return apiClient.get<DutyLimit>(`${BASE}/${id}/duty-limits`);
}

// 승무/비행근무/근무를 한 번에 반환하는 통합 집계는 `duty-time-summary` 다.
// `duty-time` 은 근무시간 단일값(CrewTimeValueResponse)만 반환한다 — 혼동 주의.
export async function fetchCrewDutyTime(id: string): Promise<CrewDutyTime> {
  return apiClient.get<CrewDutyTime>(`${BASE}/${id}/duty-time-summary`);
}

// 법정 자격유지(Currency/Recency) 3요건 판정 — BE 가 야간·계기(일출/일몰·IFR 실적)를
// 산출해 반환. 응답은 요건별 met(current)·카운트·lastFlightDate (만료일 currentUntil 은 미제공).
export async function fetchCrewCurrency(id: string): Promise<CrewCurrency> {
  return apiClient.get<CrewCurrency>(`${BASE}/${id}/currency`);
}

export async function fetchAirborneFlightTime(
  id: string
): Promise<CrewTimeValue> {
  return apiClient.get<CrewTimeValue>(`${BASE}/${id}/airborne-flight-time`);
}

export async function fetchAvailability(
  id: string,
  params: AvailabilityParams
): Promise<Record<string, unknown>> {
  return apiClient.get<Record<string, unknown>>(`${BASE}/${id}/availability`, {
    query: { ...params },
  });
}

export function useCrewList(params: CrewListParams) {
  return useQuery<Crew[]>({
    queryKey: crewKeys.list(params),
    queryFn: () => fetchCrewList(params),
    placeholderData: (prev) => prev,
    staleTime: 10 * 60_000, // 10분 — 준정적 마스터 데이터
    gcTime: 30 * 60_000,
  });
}

export function useCrewDetail(id: string | null | undefined) {
  return useQuery<Crew>({
    queryKey: crewKeys.detail(id ?? ""),
    queryFn: () => fetchCrewDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CrewRequest) => createCrew(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
    },
  });
}

export function useUpdateCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CrewRequest }) =>
      updateCrew(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
      qc.invalidateQueries({ queryKey: crewKeys.detail(v.id) });
    },
  });
}

export function useDeleteCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCrew(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
    },
  });
}

export function useFlightHours(
  id: string | null | undefined,
  period?: string
) {
  return useQuery<FlightHours>({
    queryKey: crewKeys.flightHours(id ?? "", period),
    queryFn: () => fetchFlightHours(id as string, period),
    enabled: Boolean(id),
  });
}

/**
 * 이번 주 / 이번 달 / 연 누적 비행시간을 각 윈도우로 명시 호출해 합쳐서 반환.
 * BE 가 단일 호출에서 모든 윈도우를 일관되게 채우지 못하는 케이스를 우회하기 위함.
 * 각 응답에서 해당 윈도우의 필드만 채택한다.
 */
export function useFlightHoursWindowed(id: string | null | undefined) {
  const weekly = useFlightHours(id, "WEEK");
  const monthly = useFlightHours(id, "MONTH");
  const yearly = useFlightHours(id, "YEAR");
  return {
    weeklyHours: weekly.data?.weeklyHours,
    monthlyHours: monthly.data?.monthlyHours,
    totalHours: yearly.data?.totalHours,
    isLoading: weekly.isLoading || monthly.isLoading || yearly.isLoading,
    isFetching: weekly.isFetching || monthly.isFetching || yearly.isFetching,
    isError: weekly.isError || monthly.isError || yearly.isError,
  };
}

// 단일 승무원 근무/승무 한도 (FOM 2.8.1). 상세 패널용.
export function useDutyLimits(id: string | null | undefined) {
  return useQuery<DutyLimit>({
    queryKey: crewKeys.dutyLimits(id ?? ""),
    queryFn: () => fetchDutyLimits(id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

// 자격유지 조회 — BE 응답을 FE 표시 계약(CrewCurrencyView)으로 select 매핑.
export function useCrewCurrency(id: string | null | undefined) {
  return useQuery<CrewCurrency, Error, CrewCurrencyView>({
    queryKey: crewKeys.currency(id ?? ""),
    queryFn: () => fetchCrewCurrency(id as string),
    select: fromApiCrewCurrency,
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

// 승무원 시간 집계 — 승무/비행근무/근무 (전체 누적, startDate/endDate 미전달).
export function useCrewDutyTime(id: string | null | undefined) {
  return useQuery<CrewDutyTime>({
    queryKey: crewKeys.dutyTime(id ?? ""),
    queryFn: () => fetchCrewDutyTime(id as string),
    enabled: Boolean(id),
  });
}

// 공중비행시간 집계 (ATA−ATD, 전체 누적).
export function useAirborneFlightTime(id: string | null | undefined) {
  return useQuery<CrewTimeValue>({
    queryKey: crewKeys.airborneFlightTime(id ?? ""),
    queryFn: () => fetchAirborneFlightTime(id as string),
    enabled: Boolean(id),
  });
}

/**
 * 대시보드 집계용 — 전 승무원 한도를 fan-out 조회.
 * BE 에 일괄 summary 엔드포인트가 없어 employeeNo 별로 N콜 (staleTime 캐시로 재방문 비용 완화).
 * 추후 BE 가 /crew-members/duty-limits-summary 를 제공하면 단일 호출로 교체 가능.
 */
export function useCrewDutyLimitsSummary(
  ids: string[],
  enabled = true,
) {
  const queries = useQueries({
    queries: ids.map((id) => ({
      queryKey: crewKeys.dutyLimits(id),
      queryFn: () => fetchDutyLimits(id),
      enabled: enabled && Boolean(id),
      staleTime: 5 * 60_000,
    })),
  });
  return {
    data: queries
      .map((q) => q.data)
      .filter((d): d is DutyLimit => Boolean(d)),
    isLoading: queries.some((q) => q.isLoading),
    isError: queries.some((q) => q.isError),
  };
}

export function useDeactivateCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      deactivateCrew(id, reason),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
      qc.invalidateQueries({ queryKey: crewKeys.detail(v.id) });
    },
  });
}

export function useActivateCrew() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      activateCrew(id, reason),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
      qc.invalidateQueries({ queryKey: crewKeys.detail(v.id) });
    },
  });
}

// 사진: 404 (미등록) 은 정상 케이스로 간주, retry 비활성화.
export function useCrewPhoto(id: string | null | undefined) {
  return useQuery<Blob | null>({
    queryKey: crewKeys.photo(id ?? ""),
    queryFn: () => fetchPhotoBlob(BASE, id as string),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUploadCrewPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      uploadPhoto(BASE, id, file),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: crewKeys.photo(v.id) });
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
    },
  });
}

export function useDeleteCrewPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePhoto(BASE, id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: crewKeys.photo(id) });
      qc.invalidateQueries({ queryKey: crewKeys.lists() });
    },
  });
}
