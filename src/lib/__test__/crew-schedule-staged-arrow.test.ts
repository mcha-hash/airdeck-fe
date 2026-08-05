import { computeStagedArrowPath } from "../crew-schedule-staged-arrow";

// path `d` 에서 시작점(M x y)과 끝점(Q ... ex ey)의 x 좌표만 추출 — 방향 검증용.
function parseStartEndX(d: string): { startX: number; endX: number } {
  const parts = d.split(/\s+/);
  const startX = Number(parts[1]);
  const endX = Number(parts[parts.length - 2]);
  return { startX, endX };
}

describe("computeStagedArrowPath", () => {
  test("같은 행, 오른쪽으로 살짝 이동 → 화살표가 오른쪽을 향한다", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 20, top: 0, width: 200, height: 30 }; // 바 너비(200)보다 작은 20px 이동
    const d = computeStagedArrowPath(ghost, bar);
    expect(d).not.toBeNull();
    const { startX, endX } = parseStartEndX(d as string);
    expect(endX).toBeGreaterThan(startX);
  });

  test("같은 행, 왼쪽으로 살짝 이동 → 화살표가 왼쪽을 향한다", () => {
    const ghost = { left: 20, top: 0, width: 200, height: 30 };
    const bar = { left: 0, top: 0, width: 200, height: 30 };
    const d = computeStagedArrowPath(ghost, bar);
    expect(d).not.toBeNull();
    const { startX, endX } = parseStartEndX(d as string);
    expect(endX).toBeLessThan(startX);
  });

  test("다른 행으로 크게 이동 → 경계점 기반 기존 동작을 유지한다(회귀 방지)", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 250, top: 200, width: 200, height: 30 }; // 겹치지 않는 먼 사각형
    const d = computeStagedArrowPath(ghost, bar);
    // 겹치지 않을 때는 뒤집힘 보정이 개입하지 않아야 하므로, 경계점 알고리즘 그대로의
    // 좌표(사각형 테두리 지점)가 나와야 한다.
    expect(d).toBe(
      "M 118.75 30 Q 207.50853866847612 136.86432666440484 331.25 200",
    );
  });

  test("거의 제자리 → 화살표를 생략한다(null)", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 2, top: 0, width: 200, height: 30 };
    expect(computeStagedArrowPath(ghost, bar)).toBeNull();
  });
});
