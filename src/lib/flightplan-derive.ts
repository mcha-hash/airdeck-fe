import type { Schedule, ScheduleCrew } from "@/services/schedule";
import type { FlightplanRequest } from "@/services/flightplan";
import type { Aircraft } from "@/services/aircraft";
import type { Crew } from "@/services/crew";
import type { WeightBalance } from "@/services/weight-balance";

/**
 * 분 단위 정수를 ICAO Item 16 형식 `HHmm` 문자열로 변환.
 * 90 → "0130", 60 → "0100", 0 → "0000".
 */
function minutesToHHmm(minutes: number | undefined | null): string | undefined {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0) {
    return undefined;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}`;
}

/**
 * 노트(kt) 정수를 ICAO Item 15 순항 속도 `N0XXX` 형식으로 변환.
 * 165 → "N0165", 80 → "N0080".
 */
function knotsToCruisingSpeed(kt: number | undefined | null): string | undefined {
  if (typeof kt !== "number" || !Number.isFinite(kt) || kt <= 0) {
    return undefined;
  }
  return `N${String(Math.round(kt)).padStart(4, "0")}`;
}

/**
 * A 분류 — Schedule 응답에서 직접 매핑되는 필드 7종 추출.
 * undefined 값은 결과에 포함하지 않아 후속 merge 에서 빈 필드만 채워지도록 한다.
 */
export function deriveFromSchedule(
  schedule: Schedule | undefined | null
): Partial<FlightplanRequest> {
  if (!schedule) return {};
  const result: Partial<FlightplanRequest> = {};
  if (schedule.departureHeliportId)
    result.departureAerodrome = schedule.departureHeliportId;
  if (schedule.arrivalHeliportId)
    result.destinationAerodrome = schedule.arrivalHeliportId;
  if (schedule.etd) result.departureTime = schedule.etd;
  if (schedule.flightDate) result.dof = schedule.flightDate;
  if (schedule.aircraftId) result.regMark = schedule.aircraftId;
  // 비행 규칙 정본 = 스케줄(basic 탭). FPL flightRules 는 이를 미러링(읽기전용).
  if (schedule.flightRule) result.flightRules = schedule.flightRule;
  const eet = minutesToHHmm(schedule.flightTimeMinutes);
  if (eet !== undefined) result.totalEet = eet;
  const personsOnBoard =
    (schedule.crew?.length ?? 0) + (schedule.passengers?.length ?? 0);
  if (personsOnBoard > 0) result.personsOnBoard = personsOnBoard;
  return result;
}

/**
 * B 분류 — 항공기 마스터에서 derive (`cruisingSpeed`).
 * 항공기 미식별 또는 cruiseSpeedKt 미입력 시 빈 객체.
 */
export function deriveFromAircraft(
  aircraft: Aircraft | undefined | null
): Partial<FlightplanRequest> {
  if (!aircraft) return {};
  const speed = knotsToCruisingSpeed(aircraft.cruiseSpeedKt);
  return speed ? { cruisingSpeed: speed } : {};
}

/**
 * B 분류 — schedule.crew 에서 PIC 를 찾아 crew 마스터에서 한글 이름 lookup.
 * - schedule.crew 자체에 crewName 이 있으면 그대로 사용
 * - 없으면 crewList(마스터) 에서 employeeNo 매칭으로 lookup
 * - PIC 미배정 또는 이름 미식별 시 undefined → 후속 merge 에서 무시
 */
export function derivePilotInCommand(
  scheduleCrew: readonly ScheduleCrew[] | undefined | null,
  crewMaster: readonly Crew[] | undefined | null
): Partial<FlightplanRequest> {
  if (!scheduleCrew?.length) return {};
  const pic = scheduleCrew.find((c) => c.role === "C");
  if (!pic) return {};
  if (pic.crewName) return { pilotInCommand: pic.crewName };
  if (!pic.crewId || !crewMaster?.length) return {};
  const master = crewMaster.find((m) => m.employeeNo === pic.crewId);
  if (master?.crewName) return { pilotInCommand: master.crewName };
  return {};
}

/**
 * B 분류 — W&B 응답에서 `takeoffFuel` (kg) 매핑. 나머지 연료 4종은 D (사용자 입력).
 * 새 스키마: load.fuelKg (단위 명시 변경)
 */
export function deriveFromWeightBalance(
  wb: WeightBalance | undefined | null
): Partial<FlightplanRequest> {
  if (!wb) return {};
  if (typeof wb.load?.fuelKg !== "number") return {};
  return { takeoffFuel: wb.load.fuelKg };
}

/**
 * schedule.crew 에 PIC 가 배정되어 있는지 단순 확인 (UI 측 가드용).
 */
export function hasPicAssigned(
  scheduleCrew: readonly ScheduleCrew[] | undefined | null
): boolean {
  return !!scheduleCrew?.some((c) => c.role === "C");
}
