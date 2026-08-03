import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { transactionLogKeys } from "@/services/transaction-logs";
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
  | "etd"
  | "eta"
  | "atd"
  | "ata"
  | "engineOn"
  | "engineOff"
  | "dutyReportTime"
  | "restStartAt"
  | "restEndAt"
> & {
  etd?: LocalTime;
  eta?: LocalTime;
  atd?: LocalTime;
  ata?: LocalTime;
  engineOn?: LocalTime;
  engineOff?: LocalTime;
  dutyReportTime?: LocalTime;
  // trip(OFP) 단위 누진 휴식 창 — BE 가 leg 별로 산출. 다른 LocalTime 과 동일하게 "HH:mm:ss" 문자열.
  restStartAt?: LocalTime;
  restEndAt?: LocalTime;
};
// BE 가 ScheduleDetailResponse 를 ScheduleResponse 로 통합 (sync 2026-04-28).
// 새 ScheduleResponse 가 fplId/wbId/briefingId/versionNo 등 detail 필드를 모두 포함.
export type ScheduleDetail = Schedule;
// BE ScheduleCreateRequest + ScheduleUpdateRequest → 단일 ScheduleRequest (sync 2026-04-29).
export type ScheduleRequest = Omit<
  components["schemas"]["ScheduleRequest"],
  "etd" | "eta"
> & { etd?: LocalTime; eta?: LocalTime };
export type StatusChangeRequest =
  components["schemas"]["StatusChangeRequest"];
// PATCH /operational-schedules/{id}/actual-times — 정본 경로 (구 /times 호환, sync 2026-06-25).
// "본문에 키가 존재하면 (null 포함) 컬럼 갱신, 키 누락이면 미변경." atd/ata clear 시 명시적으로 null 전송.
export type ActualTimesRequest = Omit<
  components["schemas"]["ActualTimesRequest"],
  "atd" | "ata"
> & { atd?: LocalTime | null; ata?: LocalTime | null };
// PATCH /operational-schedules/{id}/delayreason — 전용 endpoint (PUT 의 partial update 분기에서 제외됨).
// body 두 필드 모두 nullable, null 미변경.
export type DelayReasonRequest = components["schemas"]["DelayReasonRequest"];
// PATCH /operational-schedules/{id}/fuel — 연료 전용 endpoint.
// body 3 필드 모두 nullable, null 미변경 (partial update). IN_FLIGHT/FINISHED/CANCELED 에서도 동작.
export type FuelRequest = components["schemas"]["FuelRequest"];
// PATCH /operational-schedules/{id}/divert — 회항 전용 endpoint. arrivalHeliportId + divertReason 필수. 상태 제한 없음.
export type DivertRequest = components["schemas"]["DivertRequest"];
// PATCH /operational-schedules/{id}/engineTime — 엔진 On/Off 시각 기록.
// 기록 시 BE 가 4종 시간(공중비행/승무/비행근무/근무 분)을 산출해 스케줄에 저장하고 FlightDurationResponse 로 반환.
// (엔진시각이 없으면 ATD/ATA 로 fallback 산출 — swagger 설명 참조.)
export type EngineTimeRequest = Omit<
  components["schemas"]["EngineTimeRequest"],
  "engineOn" | "engineOff"
> & {
  engineOn?: LocalTime | null;
  engineOff?: LocalTime | null;
};
// PATCH /operational-schedules/{id}/report-briefing — 출두(dutyReportTime)·브리핑(briefingTime)
// 직접 입력/정정용. merge-patch(키 존재 시 null 포함 갱신, 누락 시 미변경). 입력 후 비행근무·근무 재산출.
// 엔진시각(/engineTime) 기반 자동 default 와 별개 — 운영자 override.
export type ReportBriefingRequest = Omit<
  components["schemas"]["ReportBriefingRequest"],
  "dutyReportTime" | "briefingTime"
> & {
  dutyReportTime?: LocalTime | null;
  briefingTime?: LocalTime | null;
};
// PATCH /operational-schedules/{id}/dispatch-approval — 운항관리사 허가(정비사 입력 게이트).
// approved=true 는 atd·ata 가 모두 있어야 하며 없으면 400(SCH_035). approved=false 는 engineOn/engineOff 가
// 하나라도 있으면 409(SCH_036) — 정비사 입력이 있는데 허가를 되돌리면 정합성이 깨진다.
// 허가자(dispatchApprovedBy)는 인증 세션에서 서버가 채우며 클라이언트가 지정할 수 없다.
export type DispatchApprovalRequest =
  components["schemas"]["DispatchApprovalRequest"];

// PATCH /operational-schedules/{id}/operation — 시각 6종·이착륙 수행자 4종·연료 3종·지연사유를
// 한 트랜잭션·한 save 로 통합 반영(낙관락 version_no 는 1회만 증가). has-flag merge-patch —
// 본문에 키가 있으면(null 포함) 갱신, 없으면 미변경. 검증 규칙은 개별 endpoint 와 동일: 엔진시각은
// 운항관리사 허가 필수(SCH_037), 이미 기록된 atd/ata 정정도 허가 필수(SCH_038).
export type OperationPatchRequest = Omit<
  components["schemas"]["OperationPatchRequest"],
  "atd" | "ata" | "engineOn" | "engineOff" | "dutyReportTime" | "briefingTime"
> & {
  atd?: LocalTime | null;
  ata?: LocalTime | null;
  engineOn?: LocalTime | null;
  engineOff?: LocalTime | null;
  dutyReportTime?: LocalTime | null;
  briefingTime?: LocalTime | null;
};
export type FlightDurationResponse = Omit<
  components["schemas"]["FlightDurationResponse"],
  "atd" | "ata" | "engineOn" | "engineOff" | "dutyReportTime" | "briefingTime"
> & {
  atd?: LocalTime;
  ata?: LocalTime;
  engineOn?: LocalTime;
  engineOff?: LocalTime;
  dutyReportTime?: LocalTime;
  briefingTime?: LocalTime;
};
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
// BE schedule manifest row 는 SchedulePassengerEntry (sync 2026-04-29).
export type SchedulePassengerEntry = components["schemas"]["SchedulePassengerEntry"];
export type SchedulePassenger = SchedulePassengerEntry;
export type PassengerAddRequest =
  components["schemas"]["PassengerAddRequest"];

// Briefing (sync 2026-05-12 rename: BriefingResponse→BriefingSheetResponse, BriefingCreateRequest→BriefingSheetRequest)
// export 이름(Briefing, BriefingCreateRequest)은 호환성 유지.
export type Briefing = components["schemas"]["BriefingSheetResponse"];
export type BriefingCreateRequest =
  components["schemas"]["BriefingSheetRequest"];

// 운항 export (briefing + flightplan + weightBalance + meta 합성)
export type OperationExport = components["schemas"]["OperationExport"];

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
  briefing: (scheduleId: string) =>
    [...scheduleKeys.detail(scheduleId), "briefing"] as const,
  briefingVersions: (scheduleId: string) =>
    [...scheduleKeys.detail(scheduleId), "briefing-versions"] as const,
  durations: (scheduleId: string) =>
    [...scheduleKeys.detail(scheduleId), "durations"] as const,
};

/** 스케줄 식별 레이블 생성 유틸 (ops-clearances 등 여러 도메인에서 공용) */
export function formatScheduleLabel(s: {
  scheduleNo?: string | null;
  flightDate?: string | null;
  departureHeliportId?: string | null;
  arrivalHeliportId?: string | null;
}): string {
  const parts: string[] = [];
  if (s.scheduleNo) parts.push(s.scheduleNo);
  if (s.flightDate) parts.push(s.flightDate);
  const route =
    s.departureHeliportId && s.arrivalHeliportId
      ? `${s.departureHeliportId}→${s.arrivalHeliportId}`
      : s.departureHeliportId ?? s.arrivalHeliportId ?? "";
  if (route) parts.push(route);
  return parts.join(" · ");
}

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
  body: ScheduleRequest,
  init?: { skipErrorToast?: boolean }
): Promise<Schedule> {
  return apiClient.post<Schedule>(BASE, body, init);
}

export async function updateSchedule(
  id: string,
  body: ScheduleRequest
): Promise<Schedule> {
  return apiClient.put<Schedule>(`${BASE}/${id}`, body);
}

export async function deleteSchedule(id: string): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${id}`);
}

// 다중 스케줄 원자 삭제. DELETE with body 회피용 POST /bulk-delete (body { scheduleIds[] }).
export async function bulkDeleteSchedules(scheduleIds: string[]): Promise<void> {
  await apiClient.post<void>(`${BASE}/bulk-delete`, { scheduleIds });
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
  // 정본 경로 /actual-times (구 /times 는 BE 호환 유지). atd/ata merge-patch.
  return apiClient.patch<Schedule>(`${BASE}/${id}/actual-times`, body);
}

export async function updateDelayReason(
  id: string,
  body: DelayReasonRequest
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/delayreason`, body);
}

export async function divertSchedule(
  id: string,
  body: DivertRequest
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/divert`, body);
}

export async function updateFuel(
  id: string,
  body: FuelRequest
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/fuel`, body);
}

export async function recordReportBriefing(
  id: string,
  body: ReportBriefingRequest
): Promise<FlightDurationResponse> {
  return apiClient.patch<FlightDurationResponse>(
    `${BASE}/${id}/report-briefing`,
    body
  );
}

export async function recordEngineTime(
  id: string,
  body: EngineTimeRequest
): Promise<FlightDurationResponse> {
  return apiClient.patch<FlightDurationResponse>(
    `${BASE}/${id}/engineTime`,
    body
  );
}

// 운항관리사 허가/취소. approved=true 는 atd·ata 선행 필요(400 SCH_035),
// approved=false 는 engineOn/engineOff 기록 후 시도 시 거부(409 SCH_036).
export async function setDispatchApproval(
  id: string,
  approved: boolean
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/dispatch-approval`, {
    approved,
  });
}

// 운항 실적 통합 기록 — 시각·이착륙 수행자·연료·지연사유를 한 번의 PATCH 로 반영.
export async function recordOperation(
  id: string,
  body: OperationPatchRequest
): Promise<Schedule> {
  return apiClient.patch<Schedule>(`${BASE}/${id}/operation`, body);
}

// GET /operational-schedules/{id}/durations — 현재 산출된 4종 시간 조회 (엔진시각 미입력 시 ATD/ATA fallback).
export async function fetchFlightDurations(
  id: string
): Promise<FlightDurationResponse> {
  return apiClient.get<FlightDurationResponse>(`${BASE}/${id}/durations`);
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
  body: CrewAssignRequest,
  options?: { skipErrorToast?: boolean }
): Promise<ScheduleCrew> {
  return apiClient.post<ScheduleCrew>(`${BASE}/${scheduleId}/crew`, body, {
    skipErrorToast: options?.skipErrorToast,
  });
}

// BE path 변경: /crew/{crewId} → /crew/{employeeNo} (sync 2026-04-28).
// 자연키(직원번호) 기반으로 crew assignment 제거.
export async function removeCrew(
  scheduleId: string,
  employeeNo: string,
  options?: { skipErrorToast?: boolean }
): Promise<void> {
  await apiClient.delete<void>(`${BASE}/${scheduleId}/crew/${employeeNo}`, {
    skipErrorToast: options?.skipErrorToast,
  });
}

export async function fetchSchedulePassengers(
  scheduleId: string
): Promise<SchedulePassengerEntry[]> {
  return apiClient.get<SchedulePassengerEntry[]>(
    `${BASE}/${scheduleId}/passengers`
  );
}

export async function addSchedulePassenger(
  scheduleId: string,
  body: PassengerAddRequest
): Promise<SchedulePassengerEntry> {
  return apiClient.post<SchedulePassengerEntry>(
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

export function useScheduleList(
  params: ScheduleListParams,
  options?: { enabled?: boolean }
) {
  return useQuery<Schedule[]>({
    queryKey: scheduleKeys.list(params),
    queryFn: () => fetchScheduleList(params),
    placeholderData: (prev) => prev,
    enabled: options?.enabled ?? true,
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
    mutationFn: (body: ScheduleRequest) => createSchedule(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    },
  });
}

export function useUpdateSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ScheduleRequest }) =>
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

export function useBulkDeleteSchedules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (scheduleIds: string[]) => bulkDeleteSchedules(scheduleIds),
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
      // 입력 이력 패널이 방금 저장한 값을 바로 보여주도록 트랜잭션 로그도 갱신한다.
      qc.invalidateQueries({ queryKey: transactionLogKeys.histories() });
    },
  });
}

export function useUpdateDelayReason() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DelayReasonRequest }) =>
      updateDelayReason(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

export function useDivertSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DivertRequest }) =>
      divertSchedule(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

export function useUpdateFuel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: FuelRequest }) =>
      updateFuel(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

// 엔진 On/Off 기록 → BE 가 4종 시간 산출·저장. crew duty-limits 도 갱신되므로 crew 캐시도 무효화.
export function useRecordEngineTime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: EngineTimeRequest }) =>
      recordEngineTime(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.durations(v.id) });
      // 근무/승무 시간 누적이 바뀌므로 승무원 한도(duty-limits) 캐시 무효화.
      qc.invalidateQueries({ queryKey: ["crew"] });
      // 입력 이력 패널이 방금 저장한 값을 바로 보여주도록 트랜잭션 로그도 갱신한다.
      qc.invalidateQueries({ queryKey: transactionLogKeys.histories() });
    },
  });
}

// 운항관리사 허가/취소 — 정비사 입력 게이트 상태만 바뀌므로 duration·crew·트랜잭션 로그 영향 없음.
export function useSetDispatchApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      setDispatchApproval(id, approved),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
    },
  });
}

// 운항 실적 통합 기록 — useRecordActualTimes + useRecordEngineTime 무효화 대상의 합집합.
// (durations 재산출 + duty-limits 갱신되는 crew 캐시 + 입력 이력 트랜잭션 로그 모두 영향받음)
export function useRecordOperation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: OperationPatchRequest }) =>
      recordOperation(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.durations(v.id) });
      qc.invalidateQueries({ queryKey: ["crew"] });
      qc.invalidateQueries({ queryKey: transactionLogKeys.histories() });
    },
  });
}

// 출두/브리핑 직접 기록 → BE 가 비행근무·근무 재산출. duty-limits 갱신되므로 crew 캐시도 무효화.
export function useRecordReportBriefing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReportBriefingRequest }) =>
      recordReportBriefing(id, body),
    onSuccess: (_data, v) => {
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(v.id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.durations(v.id) });
      qc.invalidateQueries({ queryKey: ["crew"] });
    },
  });
}

export function useFlightDurations(id: string | null | undefined) {
  return useQuery<FlightDurationResponse>({
    queryKey: scheduleKeys.durations(id ?? ""),
    queryFn: () => fetchFlightDurations(id as string),
    enabled: Boolean(id),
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
    mutationFn: (employeeNo: string) => removeCrew(scheduleId, employeeNo),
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
  return useQuery<SchedulePassengerEntry[]>({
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

// ────────────────────────────────────────────────────────────────────────────
// Briefing & Operation Export (sync 2026-05-12 Phase C-2: /briefing-sheets endpoint 마이그레이션)
// ────────────────────────────────────────────────────────────────────────────

const BRIEFING_BASE = "/api/v1/briefing-sheets";

/**
 * Briefing Sheet 단건 조회.
 * briefingId = ScheduleResponse.briefingSheetId (합성 필드).
 * briefingId 미존재(미생성) 시 호출 자체를 skip — useBriefing 에서 enabled 로 제어.
 */
export async function fetchBriefingById(briefingId: string): Promise<Briefing> {
  return apiClient.get<Briefing>(`${BRIEFING_BASE}/${briefingId}`, {
    skipErrorToast: true,
  });
}

/**
 * Briefing Sheet 생성 (POST) 또는 수정 (PUT).
 * - briefingId 없음 → POST /api/v1/briefing-sheets?scheduleId={scheduleId}
 * - briefingId 있음 → PUT  /api/v1/briefing-sheets/{briefingId}
 */
export async function upsertBriefing(
  scheduleId: string,
  body: BriefingCreateRequest,
  briefingId?: string
): Promise<Briefing> {
  if (briefingId) {
    return apiClient.put<Briefing>(`${BRIEFING_BASE}/${briefingId}`, body);
  }
  return apiClient.post<Briefing>(BRIEFING_BASE, body, {
    query: { scheduleId },
  });
}

/**
 * Briefing Sheet PIC 확정.
 * PATCH /api/v1/briefing-sheets/{briefingId}/confirm-pic
 * 반환값: BriefingSheetResponse (picConfirmed=true)
 */
export async function confirmBriefing(
  scheduleId: string,
  version?: number
): Promise<Briefing> {
  // confirm-pic 은 ?version=N 으로 특정 version 확정(생략 시 최신). 옛 버전 확정 시 필수.
  return apiClient.patch<Briefing>(
    `${BRIEFING_BASE}/${scheduleId}/confirm-pic`,
    undefined,
    version != null ? { query: { version } } : undefined
  );
}

export async function fetchOperationExport(
  scheduleId: string
): Promise<OperationExport> {
  return apiClient.get<OperationExport>(`${BASE}/${scheduleId}/operation-export`);
}

/**
 * Briefing Sheet 조회 hook.
 * scheduleDetail 의 briefingSheetId 를 통해 단건 GET.
 * briefingSheetId 가 없으면 (미생성) query 를 skip 하여 빈 폼 표시.
 */
export function useBriefing(scheduleId: string | null | undefined) {
  const scheduleQuery = useScheduleDetail(scheduleId);
  const briefingSheetId = scheduleQuery.data?.briefingSheetId;

  return useQuery<Briefing>({
    queryKey: scheduleKeys.briefing(scheduleId ?? ""),
    queryFn: () => fetchBriefingById(briefingSheetId as string),
    enabled: Boolean(scheduleId) && Boolean(briefingSheetId),
    retry: false,
  });
}

export function useUpsertBriefing(
  scheduleId: string,
  briefingId?: string | undefined
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BriefingCreateRequest) =>
      upsertBriefing(scheduleId, body, briefingId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.briefing(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.briefingVersions(scheduleId) });
      // schedule 전 view(list/detail/timeline/calendar) 일괄 invalidate —
      // briefingSheetId 가 새로 생기면 schedule-list/card 의 BRIEF 배지가 즉시 반영되어야 함
      // (detail 만 invalidate 하면 list 쿼리는 별도 가지라 F5 전까지 안 바뀜). FPL upsert 와 동일 컨벤션.
      qc.invalidateQueries({ queryKey: scheduleKeys.all });
    },
  });
}

export function useConfirmBriefing(scheduleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (version?: number) => confirmBriefing(scheduleId, version),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: scheduleKeys.briefing(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.briefingVersions(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
    },
  });
}

// Briefing 버전 이력 조회 — GET /api/v1/briefing-sheets/{scheduleId}/versions
export async function fetchBriefingVersions(
  scheduleId: string
): Promise<Briefing[]> {
  return apiClient.get<Briefing[]>(`${BRIEFING_BASE}/${scheduleId}/versions`);
}

export function useBriefingVersions(scheduleId: string | null | undefined) {
  return useQuery<Briefing[]>({
    queryKey: scheduleKeys.briefingVersions(scheduleId ?? ""),
    queryFn: () => fetchBriefingVersions(scheduleId as string),
    enabled: Boolean(scheduleId),
  });
}
