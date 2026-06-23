/**
 * 좌석(기장석 C / 부기장석 F) 점유 승무원 찾기.
 * 좌석 = mission 기준. mission 미입력(레거시) entry 는 role 로 fallback.
 * mission 명시 매칭을 우선하고, 없을 때만 role-fallback 매칭을 본다.
 */
export function findCrewBySeat<
  T extends { role?: string | null; mission?: string | null },
>(crew: readonly T[] | undefined | null, seat: "C" | "F"): T | undefined {
  if (!crew?.length) return undefined;
  const bySeat = crew.find((c) => (c.mission ?? "").toUpperCase() === seat);
  if (bySeat) return bySeat;
  return crew.find((c) => !c.mission && (c.role ?? "").toUpperCase() === seat);
}
