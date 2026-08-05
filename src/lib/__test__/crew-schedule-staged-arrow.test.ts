import { computeStagedArrowPath } from "../crew-schedule-staged-arrow";

// path `d`("M sx sy L ex ey") 에서 시작점·끝점 좌표 추출 — 방향 검증용.
function parseEnds(d: string): {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
} {
  const [, sx, sy, , ex, ey] = d.split(/\s+/);
  return {
    startX: Number(sx),
    startY: Number(sy),
    endX: Number(ex),
    endY: Number(ey),
  };
}

describe("computeStagedArrowPath", () => {
  test("직선(L)으로 그리고 ghost 중심에서 출발한다 — 기단 스케줄 컨벤션", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 250, top: 200, width: 200, height: 30 };
    const d = computeStagedArrowPath(ghost, bar);
    expect(d).not.toBeNull();
    // 곡선(Q) 이 아니라 직선(L)
    expect(d).toContain(" L ");
    expect(d).not.toContain("Q");
    // 시작점 = ghost 중심 (경계점이 아님)
    const { startX, startY } = parseEnds(d as string);
    expect(startX).toBe(100);
    expect(startY).toBe(15);
  });

  test("떨어진 사각형 — 끝점은 bar 경계에 닿는다", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 250, top: 200, width: 200, height: 30 };
    // bar 중심(350,215)에서 ghost 중심(100,15) 방향의 경계점
    expect(computeStagedArrowPath(ghost, bar)).toBe("M 100 15 L 331.25 200");
  });

  test("같은 행, 오른쪽으로 살짝 이동 → 화살표가 오른쪽을 향한다", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 20, top: 0, width: 200, height: 30 }; // 바 너비(200)보다 작은 20px 이동
    const d = computeStagedArrowPath(ghost, bar);
    expect(d).not.toBeNull();
    const { startX, endX } = parseEnds(d as string);
    expect(endX).toBeGreaterThan(startX);
  });

  test("같은 행, 왼쪽으로 살짝 이동 → 화살표가 왼쪽을 향한다", () => {
    const ghost = { left: 20, top: 0, width: 200, height: 30 };
    const bar = { left: 0, top: 0, width: 200, height: 30 };
    const d = computeStagedArrowPath(ghost, bar);
    expect(d).not.toBeNull();
    const { startX, endX } = parseEnds(d as string);
    expect(endX).toBeLessThan(startX);
  });

  test("크게 겹칠 때는 경계점 대신 bar 중심을 끝점으로 써 방향을 보존한다", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 20, top: 0, width: 200, height: 30 };
    // 경계점을 그대로 쓰면 x=20 으로 시작점(100) 뒤에 잡혀 화살표가 반대를 가리킨다.
    expect(computeStagedArrowPath(ghost, bar)).toBe("M 100 15 L 120 15");
  });

  test("거의 제자리 → 화살표를 생략한다(null)", () => {
    const ghost = { left: 0, top: 0, width: 200, height: 30 };
    const bar = { left: 2, top: 0, width: 200, height: 30 };
    expect(computeStagedArrowPath(ghost, bar)).toBeNull();
  });
});
