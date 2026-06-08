// 만료 임박 계산 헬퍼 — kpi-row / action-required-panel 공유.
// 이 파일을 수정해도 kpi-row 의 표시 결과는 변경되지 않습니다 (순수 추출).

import type { Aircraft } from "@/services/aircraft";
import type { Crew } from "@/services/crew";
import type { Clearance } from "@/services/heliport";

export const EXPIRY_WARN_DAYS = 30;
export const EXPIRY_CRITICAL_DAYS = 7;

export function daysUntil(
  dateStr: string | undefined,
  today: Date
): number | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const diffMs = d.getTime() - today.getTime();
  return Math.floor(diffMs / 86_400_000);
}

export interface AircraftExpiryItem {
  registrationNo: string;
  daysLeft: number;
  reason: "registration" | "insurance";
}

export function findExpiringAircraft(list: Aircraft[]): AircraftExpiryItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const items: AircraftExpiryItem[] = [];
  for (const a of list) {
    if (!a.registrationNo) continue;
    const regLeft = daysUntil(a.registrationExpiry, today);
    const insLeft = daysUntil(a.insuranceExpiry, today);
    let pick: AircraftExpiryItem | null = null;
    if (regLeft !== null && regLeft <= EXPIRY_WARN_DAYS && regLeft >= 0) {
      pick = {
        registrationNo: a.registrationNo,
        daysLeft: regLeft,
        reason: "registration",
      };
    }
    if (insLeft !== null && insLeft <= EXPIRY_WARN_DAYS && insLeft >= 0) {
      if (!pick || insLeft < pick.daysLeft) {
        pick = {
          registrationNo: a.registrationNo,
          daysLeft: insLeft,
          reason: "insurance",
        };
      }
    }
    if (pick) items.push(pick);
  }
  items.sort((x, y) => x.daysLeft - y.daysLeft);
  return items;
}

export interface CrewExpiryItem {
  employeeNo: string;
  crewName: string;
  daysLeft: number;
  reason: "license" | "medical";
}

export function findExpiringCrew(list: Crew[]): CrewExpiryItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out: CrewExpiryItem[] = [];
  for (const c of list) {
    if (!c.employeeNo) continue;
    const lic = daysUntil(c.licenseExpiry, today);
    const med = daysUntil(c.medicalExpiry, today);
    let pick: CrewExpiryItem | null = null;
    if (lic !== null && lic >= 0 && lic <= EXPIRY_WARN_DAYS) {
      pick = {
        employeeNo: c.employeeNo,
        crewName: c.crewName ?? c.employeeNo,
        daysLeft: lic,
        reason: "license",
      };
    }
    if (med !== null && med >= 0 && med <= EXPIRY_WARN_DAYS) {
      if (!pick || med < pick.daysLeft) {
        pick = {
          employeeNo: c.employeeNo,
          crewName: c.crewName ?? c.employeeNo,
          daysLeft: med,
          reason: "medical",
        };
      }
    }
    if (pick) out.push(pick);
  }
  out.sort((x, y) => x.daysLeft - y.daysLeft);
  return out;
}

export type ServiceDueKind =
  | "inspection"
  | "airworthiness"
  | "registration"
  | "insurance";

export interface ServiceDueItem {
  daysLeft: number;
  kind: ServiceDueKind;
}

// 정비/운항정지 기체의 "다음 점검·만료" 근사값.
// inspection/airworthiness/registration/insurance 만료일 중 가장 임박한 것을 반환.
// 이미 만료된(음수) 값도 포함 — 정비 기체는 만료 초과 상태일 수 있음. 4개 모두 없으면 null.
export function nearestServiceDue(ac: Aircraft): ServiceDueItem | null {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const candidates: ServiceDueItem[] = [];
  const push = (dateStr: string | undefined, kind: ServiceDueKind) => {
    const d = daysUntil(dateStr, today);
    if (d !== null) candidates.push({ daysLeft: d, kind });
  };
  push(ac.inspectionExpiry, "inspection");
  push(ac.airworthinessExpiry, "airworthiness");
  push(ac.registrationExpiry, "registration");
  push(ac.insuranceExpiry, "insurance");
  if (candidates.length === 0) return null;
  return candidates.reduce((min, c) => (c.daysLeft < min.daysLeft ? c : min));
}

export interface ClearanceExpiryItem {
  clearanceId: string;
  heliportId: string;
  clearanceType: string;
  daysLeft: number;
}

export function findExpiringClearance(
  list: Clearance[]
): ClearanceExpiryItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out: ClearanceExpiryItem[] = [];
  for (const c of list) {
    if (!c.id || !c.heliportId) continue;
    const left = daysUntil(c.validTo, today);
    if (left === null || left < 0 || left > EXPIRY_WARN_DAYS) continue;
    out.push({
      clearanceId: c.id,
      heliportId: c.heliportId,
      clearanceType: c.clearanceType ?? "-",
      daysLeft: left,
    });
  }
  out.sort((x, y) => x.daysLeft - y.daysLeft);
  return out;
}

export function bucketize(daysList: number[]): {
  total: number;
  critical: number;
  warn: number;
} {
  let critical = 0;
  let warn = 0;
  for (const d of daysList) {
    if (d <= EXPIRY_CRITICAL_DAYS) critical += 1;
    else warn += 1;
  }
  return { total: daysList.length, critical, warn };
}
