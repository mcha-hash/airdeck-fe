/**
 * 승무원 스케줄 타임라인 — 확정 대기(pending) 드래그 편집 병합 로직.
 *
 * 드래그 드롭 결과를 기존 스테이징 배열에 병합한다. "같은 스케줄을 다시 끄는 경우" 뿐 아니라
 * "같은 트립(legIds)의 다른 레그를 끄는 경우"도 기존 편집 하나로 병합해야 한다 — 그러지
 * 않으면 트립당 편집이 2건 이상 생겨, 두 편집이 공유하는 레그에 대해 다운스트림(effectiveSchedules·
 * data-staged-bar 앵커)의 `.find()`가 매번 다른(첫 번째) 편집을 골라 좌표가 뒤섞인다.
 */

/** 확정 대기 중인 드래그 편집 1건 — drop 시점의 결과를 담아두고 "확정" 에서 실행한다. */
export interface PendingEdit {
  scheduleId: string;
  /** 원본 셀의 날짜 — 대기 바를 어느 셀에 그릴지 판단에 쓴다 */
  dateStr: string;
  origCrewEmpNo: string;
  /** 크루 변경이 없으면 origCrewEmpNo 와 같다 */
  nextCrewEmpNo: string;
  role: string;
  origStartMin: number;
  nextStartMin: number;
  duration: number;
  /** 표시용 라벨 (콜사인/편명) */
  label: string;
  /**
   * 전파 대상 레그 id 목록 (드래그한 편 포함, legSequence 순).
   * 연결편이면 BE 정본 tripId 기준 전 구간, 단독편이면 자기 자신 1개.
   */
  legIds: string[];
}

/** mergePendingEdit 입력 — 드롭 시점에 이미 계산된 값만 받는다 (Schedule 타입에 의존하지 않아 순수 테스트 가능). */
export interface PendingEditDrop {
  scheduleId: string;
  dayDateStr: string;
  /** 드래그 시작 시점 행의 crewEmpNo — 트립의 다른 레그를 다시 끈 경우 스테이징된 값일 수 있다 */
  origCrewEmpNo: string;
  origRole: string;
  hoverEmpNo: string;
  crewChanged: boolean;
  previewStartMin: number;
  duration: number;
  /** 드래그한 스케줄의 서버 원본 etd(분) — safeSchedules 기준, 스테이징된 화면 값이 아니다 */
  targetOrigStartMin: number;
  label: string;
  /** collectTripLegs 로 미리 구한 트립 전 구간 (단독편이면 [scheduleId] 1개) */
  legIds: string[];
}

/**
 * 드롭 결과를 기존 pendingEdits 배열에 병합한다.
 *
 * - 같은 스케줄을 다시 끌거나, 같은 트립의 "다른" 레그를 끌어도 — legIds 가 겹치는 기존
 *   편집을 찾아 하나로 병합한다(트립당 편집 1건 유지, 앵커 중복 방지).
 * - origCrewEmpNo / role 은 트립 전체에서 불변(같은 사람이 전 구간을 수행)이므로 기존
 *   편집이 있으면 그대로 승계한다.
 * - origStartMin 은 레그마다 다르므로 항상 서버 원본(targetOrigStartMin)에서 새로 구한다 —
 *   화면에 이미 스테이징(이동)된 값을 승계하면 다음 드래그의 델타 계산이 어긋난다.
 * - 결과가 원위치와 같아지면(제자리 복귀) 편집 자체를 제거한다.
 */
export function mergePendingEdit(
  prev: PendingEdit[],
  drop: PendingEditDrop,
): PendingEdit[] {
  const prior = prev.find((p) => p.legIds.includes(drop.scheduleId));
  const rest = prior ? prev.filter((p) => p !== prior) : prev;

  const origCrewEmpNo = prior?.origCrewEmpNo ?? drop.origCrewEmpNo;
  const origStartMin = drop.targetOrigStartMin;
  const nextCrewEmpNo = drop.crewChanged
    ? drop.hoverEmpNo
    : (prior?.nextCrewEmpNo ?? drop.origCrewEmpNo);

  // 결과가 원위치와 같아지면 편집 자체를 없앤다(제자리 복귀 = no-op).
  if (
    nextCrewEmpNo === origCrewEmpNo &&
    drop.previewStartMin === origStartMin
  ) {
    return rest;
  }

  return [
    ...rest,
    {
      legIds: prior?.legIds ?? drop.legIds,
      scheduleId: drop.scheduleId,
      dateStr: prior?.dateStr ?? drop.dayDateStr,
      origCrewEmpNo,
      nextCrewEmpNo,
      role: prior?.role ?? drop.origRole,
      origStartMin,
      nextStartMin: drop.previewStartMin,
      duration: drop.duration,
      label: drop.label,
    },
  ];
}

/**
 * scheduleId 의 서버 원본 crewId 목록에 pendingEdits(확정 대기 편집)를 얹어 "현재 유효 배정 크루"를 구한다.
 *
 * evaluateHover 의 중복 배정 판정은 서버 원본(safeSchedules) 이 아니라 이 결과를 기준으로 해야 한다 —
 * 그렇지 않으면 A→B 로 크루를 옮긴 뒤(아직 미확정) B→A 로 되돌릴 때, 서버 원본엔 여전히 A 가 남아있어
 * "이미 배정됨" 으로 오판해 되돌리기 자체가 막힌다.
 */
export function effectiveCrewIds(
  scheduleId: string,
  origCrewIds: readonly string[],
  pendingEdits: readonly PendingEdit[],
): string[] {
  const edit = pendingEdits.find((p) => p.legIds.includes(scheduleId));
  if (!edit || edit.nextCrewEmpNo === edit.origCrewEmpNo) {
    return [...origCrewIds];
  }
  return origCrewIds.map((id) =>
    id === edit.origCrewEmpNo ? edit.nextCrewEmpNo : id,
  );
}
