// 승무원 근무 후 최소 휴식시간. 정본은 BE 의 trip 단위 누진 휴식창(restStartAt/restEndAt).
//
// 시각화(타임라인 휴식 블록)와 드래그/스왑 충돌 검사가 모두 이 단일 소스(restWindowMinutes)를
// 참조해야 "보이는 휴식"과 "막히는 휴식"이 어긋나지 않는다.
//
// BE 가 restStartAt/restEndAt(비행근무시간 길이에 따른 누진 테이블 반영, 마지막 편 기준)을
// 내려주면 그 값을 사용하고, 아직 없는(미편성 단건 등) 경우에만 아래 고정값으로 폴백한다.
export const REST_MINUTES = 720; // 폴백 전용: BE 누진창이 없을 때의 고정 12h
export const REST_HOURS = REST_MINUTES / 60;

export interface RestWindowMin {
  /** 휴식 시작(분, 해당 운항일 자정 기준) */
  startMin: number;
  /** 휴식 종료(분). 자정을 넘기면 1440 을 초과하는 값을 그대로 반환 — 호출부가 셀 분할에 사용. */
  endMin: number;
  /** 휴식 길이(분) */
  durationMin: number;
  /** true = BE 누진 휴식창, false = REST_MINUTES 고정 폴백 */
  fromBe: boolean;
}

/**
 * 휴식 구간을 분 단위로 산출.
 * @param etaMin       운항 종료(ETA) 분값 — 폴백 앵커.
 * @param restStartMin BE restStartAt 분값(있으면). null/undefined 면 폴백.
 * @param restEndMin   BE restEndAt 분값(있으면). null/undefined 면 폴백.
 *
 * restEnd 가 restStart 이하면 자정을 넘긴 것으로 보고 +1440 하여 endMin 을 연장한다.
 */
export function restWindowMinutes(
  etaMin: number,
  restStartMin?: number | null,
  restEndMin?: number | null,
): RestWindowMin {
  if (restStartMin != null && restEndMin != null) {
    let end = restEndMin;
    if (end <= restStartMin) end += 1440; // 자정 넘김
    return {
      startMin: restStartMin,
      endMin: end,
      durationMin: end - restStartMin,
      fromBe: true,
    };
  }
  return {
    startMin: etaMin,
    endMin: etaMin + REST_MINUTES,
    durationMin: REST_MINUTES,
    fromBe: false,
  };
}

/** 휴식 길이(분) → 시간 라벨. 정수면 "13", 아니면 "13.5". */
export function restHoursLabel(durationMin: number): string {
  const h = durationMin / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1);
}
