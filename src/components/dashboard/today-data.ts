// Dashboard 의 Today 위젯 (Timeline / Grid 뷰) 가 공유하는 데이터 매핑·정렬 헬퍼.
//
// 매핑 체인:
//   Schedule.reservationContractId
//     → ReservationContract.contractNo (=id, 자연키)
//     → ReservationContract.companyId (= Company.businessNo)
//     → Company.companyName
//
// 승무원:
//   Schedule.crew[].crewId (=employeeNo)
//     → CrewMember.employeeNo
//     → CrewMember.crewName

import type { Schedule, ScheduleCrew } from "@/services/schedule";
import type { Reservation } from "@/services/reservation";
import type { Company } from "@/services/company";
import type { Crew } from "@/services/crew";
import { localTimeToMinutes } from "./_constants";

export interface CompanyLookup {
  byCompanyId: Map<string, Company>;
  byContractId: Map<string, string>;
}

export function buildCompanyLookup(
  reservations: Reservation[],
  companies: Company[]
): CompanyLookup {
  const byCompanyId = new Map<string, Company>();
  for (const c of companies) {
    if (c.businessNo) byCompanyId.set(c.businessNo, c);
  }
  const byContractId = new Map<string, string>();
  for (const r of reservations) {
    if (r.contractNo && r.companyId) {
      byContractId.set(r.contractNo, r.companyId);
    }
  }
  return { byCompanyId, byContractId };
}

export function getCompanyName(
  schedule: Schedule,
  lookup: CompanyLookup
): string | undefined {
  if (!schedule.reservationContractId) return undefined;
  const companyId = lookup.byContractId.get(schedule.reservationContractId);
  if (!companyId) return undefined;
  return lookup.byCompanyId.get(companyId)?.companyName;
}

export interface CrewLookup {
  byEmployeeNo: Map<string, Crew>;
}

export function buildCrewLookup(crews: Crew[]): CrewLookup {
  const byEmployeeNo = new Map<string, Crew>();
  for (const c of crews) {
    if (c.employeeNo) byEmployeeNo.set(c.employeeNo, c);
  }
  return { byEmployeeNo };
}

export interface CrewSummaryItem {
  /** 그 편에서 맡은 임무(좌석). 신분(crewRole)이 아니라 mission 기준. */
  mission: string;
  display: string;
}

// 임무(mission) 표시 순서 — MISSION_TYPE(lib/status) 의 나열 순서와 동일.
// role(C/F/DISP 신분)과는 다른 축이다. C-rank 기장이 그 편에서 F 임무를 맡을 수 있다.
const MISSION_ORDER: Record<string, number> = {
  C: 0,
  F: 1,
  S: 2,
  T: 3,
  H: 4,
  O: 5,
  DISP: 6,
};

/**
 * Schedule.crew[] 를 임무(mission) 순으로 정렬해 표시 문자열을 생성.
 * mission 이 비어 있는 레거시 배정은 role 로 폴백한다.
 * 마스터에서 crewName 을 찾으면 그 이름을, 없으면 employeeNo 를 그대로.
 */
/** 그 편의 임무 코드. 미지정 레거시 배정은 신분(role)으로 폴백. */
function missionOf(c: ScheduleCrew): string {
  return ((c.mission ?? c.role ?? "") as string).toUpperCase();
}

export function summarizeCrew(
  crew: ScheduleCrew[] | undefined,
  lookup: CrewLookup
): CrewSummaryItem[] {
  if (!crew || crew.length === 0) return [];
  return [...crew]
    .sort((a, b) => {
      const ar = MISSION_ORDER[missionOf(a)] ?? 99;
      const br = MISSION_ORDER[missionOf(b)] ?? 99;
      return ar - br;
    })
    .map((c) => {
      const mission = missionOf(c) || "—";
      const employeeNo = c.crewId ?? c.crewName ?? "";
      const master = employeeNo ? lookup.byEmployeeNo.get(employeeNo) : undefined;
      const name = master?.crewName ?? c.crewName ?? employeeNo ?? "—";
      return { mission, display: name };
    });
}

/** 운항편 정렬: ETD 오름차순. ETD 미정은 맨 뒤로. */
export function compareScheduleByEtd(a: Schedule, b: Schedule): number {
  const ae = localTimeToMinutes(a.etd);
  const be = localTimeToMinutes(b.etd);
  if (ae === undefined && be === undefined) return 0;
  if (ae === undefined) return 1;
  if (be === undefined) return -1;
  return ae - be;
}

/**
 * 항공기 row 정렬:
 *  1) 운항이 1건 이상 있는 row 가 위
 *  2) 같은 그룹 안에서는 그 row 가 보유한 가장 빠른 ETD 가 빠른 순
 *  3) 미배정(unassigned) row 는 맨 마지막 (호출부에서 별도 처리 권장)
 */
export interface SortableRow {
  earliestEtdMinutes: number | null; // 운항이 없으면 null
}

export function compareAircraftRows(a: SortableRow, b: SortableRow): number {
  const aHas = a.earliestEtdMinutes !== null;
  const bHas = b.earliestEtdMinutes !== null;
  if (aHas !== bHas) return aHas ? -1 : 1;
  if (!aHas) return 0;
  return (a.earliestEtdMinutes ?? 0) - (b.earliestEtdMinutes ?? 0);
}

export function earliestEtdOf(schedules: Schedule[]): number | null {
  let best: number | null = null;
  for (const s of schedules) {
    const m = localTimeToMinutes(s.etd);
    if (m === undefined) continue;
    if (best === null || m < best) best = m;
  }
  return best;
}
