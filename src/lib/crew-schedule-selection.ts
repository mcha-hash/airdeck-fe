/**
 * 승무원 스케줄 타임라인 — 다중 선택(멀티 클릭) 키 생성·토글.
 *
 * 기단 스케줄(fleet-schedule-timeline-view)은 스케줄:기체가 1:1 이라 scheduleId 만으로
 * 바를 식별한다. 승무원 스케줄은 같은 스케줄이 PIC/SIC 등 여러 크루 행에 동시에 그려지므로
 * "바" 단위 선택을 위해 scheduleId + empNo 복합 키를 쓴다.
 */

/** 선택 대상 바의 고유 키 — scheduleId(운항) + empNo(크루 행) */
export function barSelectionKey(scheduleId: string, empNo: string): string {
  return `${scheduleId}::${empNo}`;
}

/** Set 에 key 가 있으면 제거, 없으면 추가한 새 Set 을 반환 (원본 불변) */
export function toggleBarSelection(
  prev: Set<string>,
  key: string,
): Set<string> {
  const next = new Set(prev);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}
