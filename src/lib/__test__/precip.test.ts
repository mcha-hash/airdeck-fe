import { precipBand, precipColor, PRECIP_MIN_MM } from "../precip";

// 구간 상한(maxMm)은 [0.5, 2, 5, 10] 이며 비교가 `mm < maxMm`(strict less-than) 이라
// 경계값 자체(0.5, 2, 5, 10)는 그 구간이 아니라 다음 구간으로 넘어간다.
describe("precipBand — 강수량(mm/h) → 구간 분류", () => {
  test("<0.5 구간", () => {
    expect(precipBand(0).label).toBe("<0.5");
    expect(precipBand(0.49).label).toBe("<0.5");
  });

  test("경계 0.5: 그 값 자체는 다음 구간(0.5–2)으로 넘어간다", () => {
    expect(precipBand(0.5).label).toBe("0.5–2");
    expect(precipBand(1.99).label).toBe("0.5–2");
  });

  test("경계 2: 2–5 구간으로 넘어간다", () => {
    expect(precipBand(2).label).toBe("2–5");
    expect(precipBand(4.99).label).toBe("2–5");
  });

  test("경계 5: 5–10 구간으로 넘어간다", () => {
    expect(precipBand(5).label).toBe("5–10");
    expect(precipBand(9.99).label).toBe("5–10");
  });

  test("경계 10 이상: 최댓 구간(≥10, maxMm=null)", () => {
    expect(precipBand(10).label).toBe("≥10");
    expect(precipBand(100).label).toBe("≥10");
  });
});

describe("precipColor — 구간 rgb + alpha 를 rgba 문자열로", () => {
  test("최솟 구간(<0.5) 색", () => {
    expect(precipColor(0, 0.5)).toBe("rgba(150,200,255,0.5)");
  });

  test("최댓 구간(≥10) 색", () => {
    expect(precipColor(10, 1)).toBe("rgba(120,60,220,1)");
  });

  test("alpha 값이 그대로 실린다", () => {
    expect(precipColor(3, 0)).toBe("rgba(40,120,245,0)");
  });
});

describe("PRECIP_MIN_MM — 히트맵 최소 표시 임계", () => {
  test("0.1 mm/h", () => {
    expect(PRECIP_MIN_MM).toBe(0.1);
  });
});
