// 승객 객실 존(Cabin Zone) — FWD/MID/AFT. W&B(중량·평형) CG 계산용 스테이션 구분.
//
// BE `SchedulePassengerEntry.cabinZone` / `PassengerAddRequest.cabinZone` 는 아직 swagger
// 미반영(docs/wb-cabin-zone-be-fields.md). BE 머지 후 gen:api 타입으로 아래 임시 타입을 교체한다.

export type CabinZone = "FWD" | "MID" | "AFT";

export const CABIN_ZONES: readonly CabinZone[] = ["FWD", "MID", "AFT"];

/** seatNo·passengerWeight 등 기존 승객 엔트리에 cabinZone 을 덧댄 FE 임시 형태. */
export interface PaxWithZone {
  cabinZone?: CabinZone | null;
  boardingStatus?: string | null;
}

export interface ZoneCounts {
  fwd: number;
  mid: number;
  aft: number;
  /** 존 미지정(cabinZone=null) 승객 수 — W&B 가 순차 분배로 채울 잔여 */
  unassigned: number;
}

/**
 * 승객 목록 → 존별 인원 집계. NO_SHOW/CANCELED 는 제외(탑승 안 함).
 * cabinZone 이 없는 승객은 unassigned 로 집계(W&B 가 fallback 분배).
 */
export function aggregateCabinZones(passengers: PaxWithZone[]): ZoneCounts {
  const counts: ZoneCounts = { fwd: 0, mid: 0, aft: 0, unassigned: 0 };
  for (const p of passengers) {
    const status = (p.boardingStatus ?? "").toUpperCase();
    if (status === "NO_SHOW" || status === "CANCELED") continue;
    switch (p.cabinZone) {
      case "FWD":
        counts.fwd += 1;
        break;
      case "MID":
        counts.mid += 1;
        break;
      case "AFT":
        counts.aft += 1;
        break;
      default:
        counts.unassigned += 1;
    }
  }
  return counts;
}
