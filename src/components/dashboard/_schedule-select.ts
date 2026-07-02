// 대시보드 우측 패널(항공기 현황·노선 날씨)이 공유하는 스케줄 선택 헬퍼.
import type { Schedule } from "@/services/schedule";
import { localTimeToMinutes } from "@/lib/tz";

/** 스케줄 목록에서 현재 운항 중(IN_FLIGHT)인 항목을 찾는다. */
export function findInFlight(list: Schedule[]): Schedule | undefined {
  return list.find((s) => (s.status ?? "").toUpperCase() === "IN_FLIGHT");
}

/** 스케줄 목록에서 nowMin 이후 가장 가까운 출발 예정편을 찾는다 (PENDING/PLANNED/CONFIRMED). */
export function findNextDeparture(
  list: Schedule[],
  nowMin: number
): Schedule | undefined {
  const TODO = new Set(["PENDING", "PLANNED", "CONFIRMED"]);
  let best: { sch: Schedule; etd: number } | null = null;
  for (const s of list) {
    if (!TODO.has((s.status ?? "").toUpperCase())) continue;
    const etd = localTimeToMinutes(s.etd);
    if (etd === undefined || etd < nowMin) continue;
    if (best === null || etd < best.etd) best = { sch: s, etd };
  }
  return best?.sch;
}
