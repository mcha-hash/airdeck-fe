/**
 * 승무원 스케줄 타임라인 — staging ghost(원본 자국) → staged bar(대기 위치) 연결 화살표 경로.
 *
 * 두 사각형의 "마주보는 경계점"을 이어 SVG 곡선을 그린다. 다만 같은 행에서 이동량이
 * 바 너비보다 작아 두 사각형이 크게 겹치면 이 전제(서로 떨어진 사각형)가 깨진다 —
 * 겹칠 때는 "먼 쪽 경계"(ghost)와 "가까운 쪽 경계"(bar)가 자리를 바꿔버려 경계점이
 * 실제 이동 방향과 반대로 뒤집힌다. 이 경우 경계점 대신 두 바 상단을 살짝 띄운 지점을
 * 이어 방향을 보존한다.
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

/** ghost → bar 화살표의 SVG path `d`. 거의 제자리(6px 미만)면 null(생략). */
export function computeStagedArrowPath(
  ghost: StagedArrowRect,
  bar: StagedArrowRect,
): string | null {
  const gcx = ghost.left + ghost.width / 2;
  const gcy = ghost.top + ghost.height / 2;
  const bcx = bar.left + bar.width / 2;
  const bcy = bar.top + bar.height / 2;

  // 양끝 모두 사각형 "테두리" 지점에서 시작·종료 — 중심에서 출발하면 선이
  // 고스트 안쪽에 파묻혀 짧게 잘린 것처럼 보인다.
  let sp = rectEdgePoint(gcx, gcy, ghost.width / 2, ghost.height / 2, bcx, bcy);
  let ep = rectEdgePoint(bcx, bcy, bar.width / 2, bar.height / 2, gcx, gcy);

  // 겹침 뒤집힘 감지: "경계점 벡터"(sp→ep)와 "실제 중심 이동 벡터"(ghost 중심→bar 중심)의
  // 내적이 음수면 두 벡터가 반대 방향 — 겹쳐서 경계점이 교차한 것이다(정상 케이스라면
  // 항상 같은 방향을 가리켜야 한다). 이때는 경계점 대신 두 바 상단을 살짝 띄운 지점을
  // 이어 실제 이동 방향과 이동량을 그대로 보존한다.
  const edgeDot = (ep.x - sp.x) * (bcx - gcx) + (ep.y - sp.y) * (bcy - gcy);
  if (edgeDot < 0) {
    const hopY = Math.min(ghost.top, bar.top) - 10;
    sp = { x: gcx, y: hopY };
    ep = { x: bcx, y: hopY };
  }

  const dx = ep.x - sp.x;
  const dy = ep.y - sp.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) return null; // 거의 제자리면 화살표가 지저분하기만 하다

  // 진행 방향의 수직으로 제어점을 띄워 완만한 호를 만든다 — 직선이면
  // 사이의 휴식 해칭·격자선과 섞여 읽히지 않는다. 곡률은 거리에 비례(상한 28px).
  const bow = Math.min(28, dist * 0.18);
  const cx = (sp.x + ep.x) / 2 + (-dy / dist) * bow;
  const cy = (sp.y + ep.y) / 2 + (dx / dist) * bow;
  return `M ${sp.x} ${sp.y} Q ${cx} ${cy} ${ep.x} ${ep.y}`;
}
