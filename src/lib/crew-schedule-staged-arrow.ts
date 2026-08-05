/**
 * 승무원 스케줄 타임라인 — staging ghost(원본 자국) → staged bar(대기 위치) 연결 화살표 경로.
 *
 * 기단 스케줄(fleet-schedule-timeline-view)과 동일한 표현 컨벤션을 따른다:
 * ghost "중심" 에서 출발해 bar 경계까지 "직선" 으로 잇고, 끝에 화살촉을 붙인다.
 *
 * 다만 같은 행에서 이동량이 바 너비보다 작으면 두 사각형이 크게 겹쳐, bar 경계점이
 * 시작점(ghost 중심) 뒤쪽에 잡히면서 화살표가 실제 이동과 반대 방향을 가리킨다
 * (예: 너비 200 바를 오른쪽으로 20 옮기면 경계점 x=20 < 시작점 x=100).
 * 이때는 경계점 대신 bar 중심을 끝점으로 삼아 방향을 보존한다 — 화살촉이 바 안쪽에
 * 놓이지만 직선·중심 출발이라는 표현 규칙은 그대로 유지된다.
 */

export interface StagedArrowRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

// 사각형 중심(cx,cy)에서 (fromX,fromY) 방향으로 사각형 경계와 만나는 점 — 화살촉이 바 모서리에 닿게.
function rectEdgePoint(
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  fromX: number,
  fromY: number,
): { x: number; y: number } {
  const dx = fromX - cx;
  const dy = fromY - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const scale =
    1 / Math.max(hw ? Math.abs(dx) / hw : 0, hh ? Math.abs(dy) / hh : 0);
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/** ghost → bar 화살표의 SVG path `d`(직선). 거의 제자리(6px 미만)면 null(생략). */
export function computeStagedArrowPath(
  ghost: StagedArrowRect,
  bar: StagedArrowRect,
): string | null {
  const gcx = ghost.left + ghost.width / 2;
  const gcy = ghost.top + ghost.height / 2;
  const bcx = bar.left + bar.width / 2;
  const bcy = bar.top + bar.height / 2;

  const moveX = bcx - gcx;
  const moveY = bcy - gcy;
  if (Math.hypot(moveX, moveY) < 6) return null; // 거의 제자리면 화살표가 지저분하기만 하다

  // 시작은 ghost 중심(fleet 컨벤션), 끝은 bar 경계 — 화살촉이 바 모서리에 닿는다.
  const ep = rectEdgePoint(bcx, bcy, bar.width / 2, bar.height / 2, gcx, gcy);

  // 겹침 뒤집힘 감지: 그린 벡터(시작→끝)가 실제 이동 벡터와 반대(내적 음수)면
  // 경계점이 시작점 뒤에 잡힌 것이므로 bar 중심을 끝점으로 쓴다.
  const flipped = (ep.x - gcx) * moveX + (ep.y - gcy) * moveY < 0;
  const end = flipped ? { x: bcx, y: bcy } : ep;

  return `M ${gcx} ${gcy} L ${end.x} ${end.y}`;
}
