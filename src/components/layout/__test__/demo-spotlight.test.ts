import { pickCalloutPosition } from "@/components/layout/demo-spotlight";

// 말풍선 배치는 좌표 계산이라 jsdom(레이아웃 없음)에서는 DOM 을 거쳐 검증할 수 없다.
// 그래서 배치 로직만 순수 함수로 떼어내 여기서 직접 확인한다.

const VIEWPORT = { width: 1280, height: 800 };
const CALLOUT = { width: 320, height: 96 };
/** 시연 바(배지 목록 + 캡션 카드)가 화면 하단에서 차지하는 공간. */
const RESERVED_BOTTOM = 220;

function place(hole: {
  top: number;
  left: number;
  width: number;
  height: number;
}) {
  return pickCalloutPosition({
    hole,
    viewport: VIEWPORT,
    callout: CALLOUT,
    reservedBottom: RESERVED_BOTTOM,
  });
}

describe("pickCalloutPosition — 스포트라이트 말풍선 배치", () => {
  it("아래에 공간이 있으면 구멍 아래에 둔다", () => {
    const result = place({ top: 100, left: 400, width: 300, height: 150 });

    expect(result.side).toBe("bottom");
    // 구멍 아래 + 간격(12) 만큼 내려간다.
    expect(result.top).toBe(100 + 150 + 12);
  });

  it("아래 공간이 시연 바에 먹히면 위로 올린다", () => {
    // 구멍 아래 여백은 있지만, 하단 220px 를 빼면 말풍선이 들어가지 못한다.
    const result = place({ top: 300, left: 400, width: 300, height: 200 });

    expect(result.side).toBe("top");
    expect(result.top).toBe(300 - 12 - CALLOUT.height);
  });

  it("위아래가 모두 좁으면 오른쪽으로 보낸다", () => {
    const result = place({ top: 20, left: 20, width: 200, height: 520 });

    expect(result.side).toBe("right");
    expect(result.left).toBe(20 + 200 + 12);
  });

  it("어느 쪽도 맞지 않으면 뷰포트 안으로 물려 놓는다", () => {
    // 구멍이 화면을 거의 다 덮어 네 방향 모두 공간이 없는 경우.
    const result = place({ top: 0, left: 0, width: 1280, height: 800 });

    expect(result.top).toBeGreaterThanOrEqual(16);
    expect(result.left).toBeGreaterThanOrEqual(16);
    expect(result.top + CALLOUT.height).toBeLessThanOrEqual(VIEWPORT.height - 16);
    expect(result.left + CALLOUT.width).toBeLessThanOrEqual(VIEWPORT.width - 16);
  });

  it("구멍이 화면 가장자리에 붙어 있어도 말풍선이 잘리지 않는다", () => {
    const result = place({ top: 100, left: 1200, width: 60, height: 40 });

    expect(result.left + CALLOUT.width).toBeLessThanOrEqual(VIEWPORT.width - 16);
  });
});
