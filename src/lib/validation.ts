// 비즈니스 규칙 검증 (FE 단일 책임, 최종 판단은 BE)
//
// 대응 규칙 (docs/1-domain-definition.md §5):
// - B-001 승무원 기종 자격
// - B-002 승무원 중복 배정
// - B-004 기체 상태 기반 배정
// - B-005 기체 중복 배정
// - B-010~B-014 운항스케줄 상태 전이
// - B-017 비활성 헬기장 차단

import { todayInTz } from "@/lib/tz";
import type { Msg } from "@/lib/i18n";

export interface ValidationResult {
  ok: boolean;
  reason?: Msg;
}

export interface TimeRange {
  start: string; // ISO datetime 또는 "YYYY-MM-DDTHH:mm" 형식
  end: string;
}

// 승무원 자격 (B-001)
// crewExperience 는 API 응답 형태에 맞춰 느슨하게 수용.
// qualified: aircraftType 일치 && (verified !== false) && (미래 만료일 없으면 통과)
export function validateCrewQualification(
  crewExperiences:
    | ReadonlyArray<{
        aircraftType?: string;
        verified?: boolean;
        endDate?: string;
      }>
    | undefined,
  aircraftType: string
): ValidationResult {
  if (!aircraftType) {
    return { ok: true };
  }
  if (!crewExperiences || crewExperiences.length === 0) {
    return { ok: false, reason: "lib.validation.noTypeRating" };
  }
  const match = crewExperiences.find(
    (e) =>
      (e.aircraftType ?? "").toLowerCase() === aircraftType.toLowerCase() &&
      e.verified !== false
  );
  if (!match) {
    return { ok: false, reason: { key: "lib.validation.notQualifiedForType", params: { aircraftType } } };
  }
  if (match.endDate) {
    // endDate 가 KST 기준 날짜라 오늘도 KST 로 구한다 (UTC 는 00~09시에 하루 밀림)
    const today = todayInTz();
    if (match.endDate < today) {
      return { ok: false, reason: "lib.validation.qualificationExpired" };
    }
  }
  return { ok: true };
}

// 기체 가용성 (B-004)
export function validateAircraftAvailability(aircraft: {
  status?: string;
}): ValidationResult {
  const status = (aircraft.status ?? "").toUpperCase();
  if (status === "AVAILABLE") return { ok: true };
  if (status === "MAINTENANCE")
    return { ok: false, reason: "lib.validation.inMaintenance" };
  if (status === "GROUNDED")
    return { ok: false, reason: "lib.validation.grounded" };
  if (status === "IN_FLIGHT")
    return { ok: false, reason: "lib.validation.inFlight" };
  if (!status) return { ok: false, reason: "lib.validation.noStatus" };
  return { ok: false, reason: { key: "lib.validation.unavailableStatus", params: { status } } };
}

// 헬기장 활성 (B-017)
export function validateHeliportActive(heliport: {
  status?: string;
}): ValidationResult {
  const status = (heliport.status ?? "").toUpperCase();
  if (status === "ACTIVE") return { ok: true };
  return { ok: false, reason: "lib.validation.inactiveHeliport" };
}

// 시간 범위 겹침 (util)
// [start, end) 반개구간 기준 — 동일 시각 종료/시작은 겹치지 않음
export function timeRangesOverlap(a: TimeRange, b: TimeRange): boolean {
  if (!a.start || !a.end || !b.start || !b.end) return false;
  return a.start < b.end && b.start < a.end;
}

interface ScheduleLike {
  id?: string;
  crewId?: string;
  aircraftId?: string;
  start?: string;
  end?: string;
}

// 승무원 중복 배정 검사 (B-002)
// loadedSchedules: 화면에 로드된 스케줄 목록 — 최종 판단은 BE
export function validateCrewAvailability(
  crewId: string,
  range: TimeRange,
  loadedSchedules: ReadonlyArray<ScheduleLike>,
  excludeScheduleId?: string
): { ok: boolean; conflicts: ScheduleLike[] } {
  const conflicts = loadedSchedules.filter(
    (s) =>
      s.crewId === crewId &&
      s.id !== excludeScheduleId &&
      s.start !== undefined &&
      s.end !== undefined &&
      timeRangesOverlap(range, { start: s.start, end: s.end })
  );
  return { ok: conflicts.length === 0, conflicts };
}

// 기체 중복 배정 검사 (B-005)
export function validateAircraftSchedule(
  aircraftId: string,
  range: TimeRange,
  loadedSchedules: ReadonlyArray<ScheduleLike>,
  excludeScheduleId?: string
): { ok: boolean; conflicts: ScheduleLike[] } {
  const conflicts = loadedSchedules.filter(
    (s) =>
      s.aircraftId === aircraftId &&
      s.id !== excludeScheduleId &&
      s.start !== undefined &&
      s.end !== undefined &&
      timeRangesOverlap(range, { start: s.start, end: s.end })
  );
  return { ok: conflicts.length === 0, conflicts };
}

// 운항스케줄 상태 전이 (B-010~B-014)
// 키는 UPPERCASE_SNAKE (lib/status.ts SCHEDULE_STATUS 와 동일)
export const SCHEDULE_TRANSITIONS = {
  PENDING: ["PLANNED", "CANCELED"],
  PLANNED: ["CONFIRMED", "CANCELED"],
  CONFIRMED: ["IN_FLIGHT", "CANCELED"],
  IN_FLIGHT: ["FINISHED"],
  FINISHED: [],
  CANCELED: [],
} as const satisfies Record<string, readonly string[]>;

export type ScheduleStatusKey = keyof typeof SCHEDULE_TRANSITIONS;

// 입력값을 UPPERCASE_SNAKE 로 정규화 (in-flight → IN_FLIGHT)
function normalizeScheduleStatus(value: string): string {
  return value.toUpperCase().replace(/-/g, "_");
}

export function nextScheduleStatuses(from: string | undefined): string[] {
  if (!from) return [];
  const key = normalizeScheduleStatus(from) as ScheduleStatusKey;
  return [...(SCHEDULE_TRANSITIONS[key] ?? [])];
}

export function canTransitSchedule(
  from: string | undefined,
  to: string
): boolean {
  const allowed = nextScheduleStatuses(from);
  return allowed.includes(normalizeScheduleStatus(to));
}
