import type { Schedule } from "@/services/schedule";

/**
 * 연결편(trip) 레그 수집 — BE 정본 tripId 기준.
 *
 * 기체축 휴리스틱(computeConnectedFlights)과 달리 같은 기체의 무관한 자체·정기 운항이
 * 섞이지 않는다. OFP·FPL 탭이 레그를 모으는 기준과 동일하다.
 *
 * @returns legSequence 오름차순 레그 목록. 단독편(tripId 없음)이거나 레그가 1개뿐이면 빈 배열
 *          — 호출부는 빈 배열을 "연결편 아님(일괄 적용 UI 숨김)" 으로 해석한다.
 */
export function collectTripLegs(
  schedules: Schedule[],
  schedule: Schedule | null | undefined,
): Schedule[] {
  const tripId = schedule?.tripId;
  if (!tripId) return [];
  const legs = schedules
    .filter((s) => s.id && s.tripId === tripId)
    .sort((a, b) => (a.legSequence ?? 0) - (b.legSequence ?? 0));
  return legs.length > 1 ? legs : [];
}
