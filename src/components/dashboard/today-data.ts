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
  role: string;
  display: string;
}

const ROLE_ORDER: Record<string, number> = {
  C: 0,
  F: 1,
  DISP: 2,
};

/**
 * Schedule.crew[] 를 C(기장) → F(부기장) → DISP 순으로 정렬해 표시 문자열을 생성.
 * 마스터에서 crewName 을 찾으면 그 이름을, 없으면 employeeNo 를 그대로.
 */
export function summarizeCrew(
  crew: ScheduleCrew[] | undefined,
  lookup: CrewLookup
): CrewSummaryItem[] {
  if (!crew || crew.length === 0) return [];
  return [...crew]
    .sort((a, b) => {
      const ar = ROLE_ORDER[(a.role ?? "").toUpperCase()] ?? 99;
      const br = ROLE_ORDER[(b.role ?? "").toUpperCase()] ?? 99;
      return ar - br;
    })
    .map((c) => {
      const role = (c.role ?? "").toUpperCase() || "—";
      const employeeNo = c.crewId ?? c.crewName ?? "";
      const master = employeeNo ? lookup.byEmployeeNo.get(employeeNo) : undefined;
      const name = master?.crewName ?? c.crewName ?? employeeNo ?? "—";
      return { role, display: name };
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
