import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type { components } from "@/types/api";

// BE 는 자바 LocalTime 을 ISO `"HH:mm:ss"` 문자열로 직렬화하는데,
// openapi-typescript 는 이를 `{ hour, minute, second, nano }` 객체 스키마로 뽑아 버렸다.
// 서비스 경계에서 string 으로 통일해 호출부가 그대로 문자열을 주고받게 한다.
export type LocalTime = string;

// BE PK 비즈니스 키 전환 이후, ScheduleResponse 의 *Id 필드는 자연키(코드/등록번호)
// 를 그대로 담는다. 별도 enrichment 필드(Code/Name/Registration) 는 BE 가 내려보내지
// 않으므로 화면에서는 *Id 를 직접 표기 코드로 사용한다.
// crew/passengers 는 BE 가 ScheduleResponse 에 직접 내려주므로 별도 fetch 불필요.
export type Schedule = Omit<
  components["schemas"]["ScheduleResponse"],
  "etd" | "eta" | "atd" | "ata"
> & {
  etd?: LocalTime;
  eta?: LocalTime;
  atd?: LocalTime;
  ata?: LocalTime;
};
export type ScheduleDetail = Omit<
  components["schemas"]["ScheduleDetailResponse"],
  "etd" | "eta" | "atd" | "ata"
> & {
  etd?: LocalTime;
  eta?: LocalTime;
  atd?: LocalTime;
  ata?: LocalTime;
};
export type ScheduleCreateRequest = Omit<
  components["schemas"]["ScheduleCreateRequest"],
  "etd" | "eta"
> & { etd?: LocalTime; eta?: LocalTime };
export type ScheduleUpdateRequest = Omit<
  components["schemas"]["ScheduleUpdateRequest"],
  "etd" | "eta"
> & { etd?: LocalTime; eta?: LocalTime };
export type StatusChangeRequest =
  components["schemas"]["StatusChangeRequest"];
export type ActualTimesRequest = Omit<
  components["schemas"]["ActualTimesRequest"],
  "atd" | "ata"
> & { atd?: LocalTime; ata?: LocalTime };
export type TimelineResponse = Omit<
  components["schemas"]["TimelineResponse"],
  "etd" | "eta" | "atd" | "ata"
> & {
  etd?: LocalTime;
  eta?: LocalTime;
  atd?: LocalTime;
  ata?: LocalTime;
};
export type CalendarResponse = components["schemas"]["CalendarResponse"];
export type ScheduleCrew = components["schemas"]["CrewResponse"] & {
  crewName?: string;
  employeeNo?: string;
};
export type CrewAssignRequest = components["schemas"]["CrewAssignRequest"];
export type SchedulePassenger = components["schemas"]["PassengerResponse"];
export type PassengerAddRequest =
  components["schemas"]["PassengerAddRequest"];

export interface ScheduleListParams {
  startDate?: string;
  endDate?: string;
  status?: string;
  aircraftId?: string;
  reservationContractId?: string;
  page?: number;
  size?: number;
}

export interface TimelineParams {
  startDate?: string;
  endDate?: string;
}

export interface CalendarParams {
  year: number;
  month: number;
}

const BASE = "/api/v1/operational-schedules";

export const scheduleKeys = {
  all: ["schedule"] as const,
  lists: () => [...scheduleKeys.all, "list"] as const,
  list: (params: ScheduleListParams) =>
    [...scheduleKeys.lists(), params] as const,
  details: () => [...scheduleKeys.all, "detail"] as const,
  detail: (id: string) => [...scheduleKeys.details(), id] as const,
  timeline: (params: TimelineParams) =>
    [...scheduleKeys.all, "timeline", params] as const,
  calendar: (params: CalendarParams) =>
    [...scheduleKeys.all, "calendar", params] as const,
  crews: (scheduleId: string) =>
    [...scheduleKeys.detail(scheduleId), "crew"] as const,
  passengers: (scheduleId: string) =>
    [...scheduleKeys.detail(scheduleId), "passengers"] as const,
};

export function formatLocalTime(time: LocalTime | undefined): string {
  if (!time) return "";
  const [h = "00", m = "00"] = time.split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

export function parseLocalTime(value: string): LocalTime | undefined {
  if (!value) return undefined;
  const [h, m] = value.split(":");
  const hour = Number.parseInt(h, 10);
  const minute = Number.parseInt(m, 10);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return undefined;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hour)}:${pad(minute)}:00`;
}

export async function fetchScheduleList(
  params: ScheduleListParams
): Promise<Schedule[]> {
  return apiClient.get<Schedule[]>(BASE, { query: { ...params } });
}

export async function fetchScheduleDetail(
  id: string
): Promise<ScheduleDetail> {
  return apiClient.get<ScheduleDetail>(`${BASE}/${id}`);
}

export async function createSchedule(
  body: ScheduleCreateRequest,
  init?: { skipErrorToast?: boolean }
): Promise<Schedule> {
  return apiClient.post<Schedule>(BASE, body, init);
}

export async function updateSchedule(
  id: string,
  body: ScheduleUpdateRequest
): Promise<Schedule> {
  return apiClient.put<Schedule>(`${BASE}/${id}`, body);
}

export async function deleteSchedule(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

export async function changeScheduleStatus(
  id: string,
  body: StatusChangeRequest
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/status`, body);
}

export async function recordActualTimes(
  id: string,
  body: ActualTimesRequest
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/times`, body);
}

export async function fetchTimeline(
  params: TimelineParams
): Promise<TimelineResponse[]> {
  return apiClient.get<TimelineResponse[]>(`${BASE}/timeline`, {
    query: { ...params },
  });
}

export async function fetchCalendar(
  params: CalendarParams
): Promise<CalendarResponse[]> {
  return apiClient.get<CalendarResponse[]>(`${BASE}/calendar`, {
    query: { ...params },
  });
}

export async function fetchScheduleCrews(
  scheduleId: string
): Promise<ScheduleCrew[]> {
  return apiClient.get<ScheduleCrew[]>(`${BASE}/${scheduleId}/crew`);
}

export async function assignCrew(
  scheduleId: string,
  body: CrewAssignRequest
): Promise<ScheduleCrew> {
  return apiClient.post<ScheduleCrew>(`${BASE}/${scheduleId}/crew`, body);
}

export async function removeCrew(
  scheduleId: string,
  crewId: string
): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${scheduleId}/crew/${crewId}`);
}

export async function fetchSchedulePassengers(
  scheduleId: string
): Promise<SchedulePassenger[]> {
  return apiClient.get<SchedulePassenger[]>(
    `${BASE}/${scheduleId}/passengers`
  );
}

export async function addSchedulePassenger(
  scheduleId: string,
  body: PassengerAddRequest
): Promise<SchedulePassenger> {
  return apiClient.post<SchedulePassenger>(
    `${BASE}/${scheduleId}/passengers`,
    body
  );
}

export async function removeSchedulePassenger(
  scheduleId: string,
  passengerId: string
): Promise<void> {
  await apiClient.delete<void>(
    `${BASE}/${scheduleId}/passengers/${passengerId}`
  );
}

export function useScheduleList(params: ScheduleListParams) {
  return useQuery<Schedule[]>({
    queryKey: scheduleKeys.list(params),
    queryFn: () => fetchScheduleList(params),
    placeholderData: (prev) => prev,
  });
}

export function useScheduleDetail(id: string | null | undefined) {
  return useQuery<ScheduleDetail>({
    queryKey: scheduleKeys.detail(id ?? ""),
    queryFn: () => fetchScheduleDetail(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ScheduleCreateRequest) => createSchedule(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}

export function useUpdateSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ScheduleUpdateRequest }) =>
      updateSchedule(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

export function useDeleteSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteSchedule(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}

export function useChangeScheduleStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: StatusChangeRequest }) =>
      changeScheduleStatus(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

export function useRecordActualTimes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ActualTimesRequest }) =>
      recordActualTimes(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

export function useTimeline(params: TimelineParams) {
  return useQuery<TimelineResponse[]>({
    queryKey: scheduleKeys.timeline(params),
    queryFn: () => fetchTimeline(params),
    placeholderData: (prev) => prev,
  });
}

export function useCalendar(params: CalendarParams) {
  return useQuery<CalendarResponse[]>({
    queryKey: scheduleKeys.calendar(params),
    queryFn: () => fetchCalendar(params),
    placeholderData: (prev) => prev,
  });
}

export function useScheduleCrews(scheduleId: string | null | undefined) {
  return useQuery<ScheduleCrew[]>({
    queryKey: scheduleKeys.crews(scheduleId ?? ""),
    queryFn: () => fetchScheduleCrews(scheduleId as string),
    enabled: Boolean(scheduleId),
  });
}

export function useAssignCrew(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CrewAssignRequest) => assignCrew(scheduleId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}

export function useRemoveCrew(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (crewId: string) => removeCrew(scheduleId, crewId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}

export function useSchedulePassengers(
  scheduleId: string | null | undefined
) {
  return useQuery<SchedulePassenger[]>({
    queryKey: scheduleKeys.passengers(scheduleId ?? ""),
    queryFn: () => fetchSchedulePassengers(scheduleId as string),
    enabled: Boolean(scheduleId),
  });
}

export function useAddSchedulePassenger(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PassengerAddRequest) =>
      addSchedulePassenger(scheduleId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.passengers(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}

export function useRemoveSchedulePassenger(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (passengerId: string) =>
      removeSchedulePassenger(scheduleId, passengerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.passengers(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}
