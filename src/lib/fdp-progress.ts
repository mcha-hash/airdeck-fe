// FDP (Flight Duty Period) 진척바 segment 분할 helper.
// crew-schedule timeline-view 와 detail-panel 의 monthly/yearly 진척바가 같은 로직을 호출한다.
//
// 시각화 의미:
// - 녹색(success)  segment = completed 비행시간 (로그북 기준 — schedule.status === "FINISHED")
// - 주황(warning) segment = planned 비행시간 (FINISHED·CANCELED 제외 — PENDING/PLANNED/CONFIRMED/IN_FLIGHT)
// - 빨강(destructive) segment = limit 초과 overflow (완료+예정 합이 한도를 넘긴 만큼)
//
// 바 전체 폭은 "한도" 가 아니라 "완료+예정 합계(한도 초과 시) 또는 한도(초과 없을 시)" 를
// 기준으로 재스케일한다. 즉 한도를 넘기면 바가 100% 꽉 차고(overflow segment 포함),
// 한도 이내면 바는 소진율만큼만 채워진다(여유 = 빈 공간). limitMarkerPct 는 재스케일된
// 좌표계에서 한도 지점의 위치(%)를 나타내며, 초과가 없을 때는 항상 100%(바 끝)와
// 겹치므로 null 을 반환해 호출부가 눈금선을 그리지 않도록 한다.
//
// width 가 0 인 segment 는 제외해 빈 div 렌더링 회피.

export interface FdpSegment {
  key: "completed" | "planned" | "overflow";
  color: string;
  width: number; // % (0~100, 재스케일된 바 기준)
}

export interface FdpProgress {
  segments: FdpSegment[];
  /** 한도 지점의 위치 (%, 0~100). 초과가 없으면 바 끝(100%)과 겹쳐 의미가 없으므로 null. */
  limitMarkerPct: number | null;
}

export function fdpSegments(
  completed: number,
  planned: number,
  limit: number,
): FdpProgress {
  if (limit <= 0) return { segments: [], limitMarkerPct: null };

  const completedFits = Math.max(Math.min(completed, limit), 0);
  const plannedFits = Math.max(
    Math.min(planned, Math.max(limit - completedFits, 0)),
    0,
  );
  const over = Math.max(0, completed + planned - limit);
  const total = Math.max(limit, completed + planned);

  const completedPct = (completedFits / total) * 100;
  const plannedPct = (plannedFits / total) * 100;
  const overflowPct = (over / total) * 100;

  const segments = (
    [
      { key: "completed", color: "bg-success", width: completedPct },
      { key: "planned", color: "bg-warning", width: plannedPct },
      { key: "overflow", color: "bg-destructive", width: overflowPct },
    ] satisfies FdpSegment[]
  ).filter((s) => s.width > 0);

  const limitMarkerPct = over > 0 ? (limit / total) * 100 : null;

  return { segments, limitMarkerPct };
}
