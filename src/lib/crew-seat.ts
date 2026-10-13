/**
 * 좌석(기장석 C / 부기장석 F) 점유 승무원 찾기.
 * 좌석 = mission 기준. mission 미입력(레거시) entry 는 role 로 fallback.
 * mission 명시 매칭을 우선하고, 없을 때만 role-fallback 매칭을 본다.
 */
// 기장과 함께 조종석에 앉아 부기장 좌석을 채운 것으로 보는 임무 —
// 부기장(F) + 교관(T)·심사관(H)·학생(S). 관찰자(O)·운항관리사(DISP)는 조종석이 아니라 제외.
const SECOND_SEAT_MISSIONS = new Set(["F", "T", "H", "S"]);

/** 좌석 코드(mission, 레거시는 role)가 부기장 좌석을 채우는가 — 훈련·검정비행의 SIC 미배정 오탐 방지 */
export function fillsSecondSeat(seat: string | null | undefined): boolean {
  return SECOND_SEAT_MISSIONS.has((seat ?? "").toUpperCase());
}

export function findCrewBySeat<
  T extends { role?: string | null; mission?: string | null },
>(crew: readonly T[] | undefined | null, seat: "C" | "F"): T | undefined {
  if (!crew?.length) return undefined;
  const bySeat = crew.find((c) => (c.mission ?? "").toUpperCase() === seat);
  if (bySeat) return bySeat;
  return crew.find((c) => !c.mission && (c.role ?? "").toUpperCase() === seat);
}
