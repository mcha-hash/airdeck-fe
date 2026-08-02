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

/**
 * 목록 안의 연결편(trip)을 전부 모은다 — collectTripLegs 와 같은 tripId 기준을
 * 특정 스케줄 없이 목록 전체에 적용한 형태.
 *
 * 타임라인 3종(대시보드·기단·승무원)의 연결편 커넥터가 공유한다.
 *
 * @returns trip 별 legSequence 오름차순 레그 배열. 단독편(tripId 없음)과 레그가
 *          1개뿐인 trip 은 제외 — 호출부는 이을 대상이 있는 trip 만 받는다.
 */
export function collectTripChains(schedules: Schedule[]): Schedule[][] {
  const byTrip = new Map<string, Schedule[]>();
  for (const s of schedules) {
    if (!s.tripId) continue;
    const bucket = byTrip.get(s.tripId);
    if (bucket) bucket.push(s);
    else byTrip.set(s.tripId, [s]);
  }
  const chains: Schedule[][] = [];
  for (const legs of byTrip.values()) {
    if (legs.length < 2) continue;
    chains.push(
      [...legs].sort((a, b) => (a.legSequence ?? 0) - (b.legSequence ?? 0)),
    );
  }
  return chains;
}
