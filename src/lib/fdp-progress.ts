// FDP (Flight Duty Period) 진척바 segment 분할 helper.
// crew-schedule timeline-view 와 detail-panel 의 monthly/yearly 진척바가 같은 로직을 호출한다.
//
// 시각화 의미:
// - 녹색(success)  segment = completed 비행시간 (로그북 기준 — schedule.status === "FINISHED")
// - 주황(warning) segment = planned 비행시간 (FINISHED·CANCELED 제외 — PENDING/PLANNED/CONFIRMED/IN_FLIGHT)
// - 빨강(destructive) segment = limit 초과 overflow (한도 100% 도달 후 추가 누적분)
//
// width 가 0 인 segment 는 제외해 빈 div 렌더링 회피. 합이 한도 안에 들어가면 overflow 자동 0.

export interface FdpSegment {
  key: "completed" | "planned" | "overflow";
  color: string;
  width: number; // % (0~100)
}

export function fdpSegments(
  completed: number,
  planned: number,
  limit: number,
): FdpSegment[] {
  if (limit <= 0) return [];
  const completedPct = Math.min((completed / limit) * 100, 100);
  const plannedFitsPct = Math.min(
    (planned / limit) * 100,
    Math.max(100 - completedPct, 0),
  );
  const overflowPct = Math.max(
    0,
    Math.min(
      ((completed + planned - limit) / limit) * 100,
      100 - completedPct - plannedFitsPct,
    ),
  );
  return (
    [
      { key: "completed", color: "bg-success", width: completedPct },
      { key: "planned", color: "bg-warning", width: plannedFitsPct },
      { key: "overflow", color: "bg-destructive", width: overflowPct },
    ] satisfies FdpSegment[]
  ).filter((s) => s.width > 0);
}
