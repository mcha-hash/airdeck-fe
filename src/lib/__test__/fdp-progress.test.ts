import { fdpSegments } from "../fdp-progress";

// ─────────────────────────────────────────────────────────────────────────────
// ※ fdpSegments 는 "이미 계산된 completed/planned 분(min) 누적치와 한도(limit)"를
//   입력받아 진척바 segment(%) + 한도 눈금선 위치(limitMarkerPct) 로 변환하는
//   순수 렌더링 helper 다. crew-rest.ts 처럼 시작/종료 시각(HH:mm) 을 직접 다루지
//   않으므로 자정 넘김·시각 역전 케이스는 이 모듈의 시그니처에 해당하지 않는다
//   (completed/planned/limit 은 항상 숫자). 대신 숫자 입력 경계값(0/중간/100%/초과,
//   limit<=0, 음수)을 다룬다.
//
//   바 전체 폭은 한도가 아니라 "완료+예정 합계(초과 시) 또는 한도(초과 없을 시)" 로
//   재스케일되므로, 아래 케이스들은 "한도 초과 시 segment 폭 합계 = 100" /
//   "한도 이내면 폭 합계 = 소진율(<100)" 불변식을 반드시 함께 검증한다.
// ─────────────────────────────────────────────────────────────────────────────

function totalWidth(segs: { width: number }[]): number {
  return segs.reduce((sum, s) => sum + s.width, 0);
}

describe("fdpSegments — limit 방어", () => {
  test("limit 이 0이면 빈 배열을 반환한다", () => {
    expect(fdpSegments(10, 10, 0)).toEqual({
      segments: [],
      limitMarkerPct: null,
    });
  });

  test("limit 이 음수면 빈 배열을 반환한다", () => {
    expect(fdpSegments(10, 10, -100)).toEqual({
      segments: [],
      limitMarkerPct: null,
    });
  });
});

describe("fdpSegments — 0% 진행", () => {
  test("completed·planned 모두 0이면 렌더링할 segment 가 없고 눈금선도 없다", () => {
    expect(fdpSegments(0, 0, 100)).toEqual({
      segments: [],
      limitMarkerPct: null,
    });
  });
});

describe("fdpSegments — 한도 이내: 폭 합계는 소진율이며 바가 꽉 차지 않는다", () => {
  test("completed 20% + planned 30% → 두 segment 만 생성되고 overflow·눈금선은 없다", () => {
    const { segments, limitMarkerPct } = fdpSegments(20, 30, 100);
    expect(segments).toEqual([
      { key: "completed", color: "bg-success", width: 20 },
      { key: "planned", color: "bg-warning", width: 30 },
    ]);
    expect(totalWidth(segments)).toBe(50);
    expect(limitMarkerPct).toBeNull();
  });

  test("planned 없이 completed 만 있으면 completed segment 만 생성된다", () => {
    const { segments, limitMarkerPct } = fdpSegments(40, 0, 100);
    expect(segments).toEqual([
      { key: "completed", color: "bg-success", width: 40 },
    ]);
    expect(limitMarkerPct).toBeNull();
  });

  test("completed 없이 planned 만 있으면 planned segment 만 생성된다", () => {
    const { segments, limitMarkerPct } = fdpSegments(0, 25, 100);
    expect(segments).toEqual([
      { key: "planned", color: "bg-warning", width: 25 },
    ]);
    expect(limitMarkerPct).toBeNull();
  });
});

describe("fdpSegments — 정확히 100% 도달 (초과 없음)", () => {
  test("completed+planned 가 한도와 정확히 같으면 overflow·눈금선 없이 합이 100이다", () => {
    const { segments, limitMarkerPct } = fdpSegments(60, 40, 100);
    expect(segments).toEqual([
      { key: "completed", color: "bg-success", width: 60 },
      { key: "planned", color: "bg-warning", width: 40 },
    ]);
    expect(totalWidth(segments)).toBe(100);
    expect(limitMarkerPct).toBeNull();
  });

  test("completed 단독으로 한도에 정확히 도달하면 completed 100%", () => {
    const { segments, limitMarkerPct } = fdpSegments(100, 0, 100);
    expect(segments).toEqual([
      { key: "completed", color: "bg-success", width: 100 },
    ]);
    expect(limitMarkerPct).toBeNull();
  });
});

describe("fdpSegments — 한도 초과: overflow segment + 눈금선이 생성된다", () => {
  test("completed 단독으로 한도를 크게 초과하면 completed/overflow 두 segment 합이 100이고 눈금선이 그 경계에 위치한다", () => {
    const { segments, limitMarkerPct } = fdpSegments(150, 0, 100);
    // total = max(100, 150) = 150 → completed 100/150, overflow 50/150
    expect(segments[0]).toEqual({
      key: "completed",
      color: "bg-success",
      width: (100 / 150) * 100,
    });
    expect(segments[1].key).toBe("overflow");
    expect(segments[1].color).toBe("bg-destructive");
    expect(segments[1].width).toBeCloseTo((50 / 150) * 100);
    expect(totalWidth(segments)).toBeCloseTo(100);
    // 눈금선은 한도(100h) 지점 = completed segment 끝과 일치.
    expect(limitMarkerPct).toBeCloseTo((100 / 150) * 100);
    expect(limitMarkerPct).toBeCloseTo(segments[0].width);
  });

  test("completed+planned 합이 한도를 초과하면 completed/planned/overflow 세 segment 합이 100이다", () => {
    const { segments, limitMarkerPct } = fdpSegments(50, 80, 100);
    // total = max(100, 130) = 130. completedFits=50, plannedFits=min(80,50)=50, over=30.
    expect(segments).toEqual([
      {
        key: "completed",
        color: "bg-success",
        width: (50 / 130) * 100,
      },
      {
        key: "planned",
        color: "bg-warning",
        width: (50 / 130) * 100,
      },
      {
        key: "overflow",
        color: "bg-destructive",
        width: (30 / 130) * 100,
      },
    ]);
    expect(totalWidth(segments)).toBeCloseTo(100);
    // 눈금선은 한도(100h) 지점 = completed+planned 경계와 일치.
    expect(limitMarkerPct).toBeCloseTo((100 / 130) * 100);
    expect(limitMarkerPct).toBeCloseTo(segments[0].width + segments[1].width);
  });

  test("completed 가 이미 한도를 넘긴 상태에서 planned 까지 있어도 completed/overflow 합이 100이다", () => {
    const { segments, limitMarkerPct } = fdpSegments(120, 30, 100);
    // completedFits 는 100 으로 캡, planned 는 남은 공간(0) 만큼만 → 필터링됨.
    // total = max(100, 150) = 150. completed 100/150, over = max(0,150-100)=50 → 50/150.
    expect(segments).toEqual([
      { key: "completed", color: "bg-success", width: (100 / 150) * 100 },
      { key: "overflow", color: "bg-destructive", width: (50 / 150) * 100 },
    ]);
    expect(totalWidth(segments)).toBeCloseTo(100);
    expect(limitMarkerPct).toBeCloseTo((100 / 150) * 100);
  });
});

describe("fdpSegments — 비정상(음수) 입력 방어", () => {
  test("completed 가 음수면 해당 segment 는 음수 width 로 필터링되어 제외된다", () => {
    const { segments, limitMarkerPct } = fdpSegments(-10, 20, 100);
    // completedFits = max(min(-10,100),0) = 0 (width>0 필터에 걸려 제외),
    // plannedFits = 20 그대로 렌더. total = max(100, -10+20) = 100.
    expect(segments).toEqual([
      { key: "planned", color: "bg-warning", width: 20 },
    ]);
    expect(limitMarkerPct).toBeNull();
  });
});
