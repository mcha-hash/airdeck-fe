import {
  gustLevel,
  gustSpreadLevel,
  assessPoint,
  GUST_SPREAD_CAUTION_KT,
  GUST_SPREAD_WARN_KT,
} from "../flight-weather-impact";

describe("gustSpreadLevel (gust−mean 스프레드 등급)", () => {
  it("스프레드 임계 경계", () => {
    expect(gustSpreadLevel(GUST_SPREAD_CAUTION_KT - 1)).toBe("ok"); // 9
    expect(gustSpreadLevel(GUST_SPREAD_CAUTION_KT)).toBe("caution"); // 10
    expect(gustSpreadLevel(GUST_SPREAD_WARN_KT)).toBe("warn"); // 15
  });
});

describe("gustLevel (절대값 + 스프레드 worst)", () => {
  it("windSpeed 미지정이면 절대값만 판정(하위호환)", () => {
    expect(gustLevel(25)).toBe("ok"); // <30
    expect(gustLevel(35)).toBe("caution"); // 30–40
    expect(gustLevel(45)).toBe("warn"); // ≥40
  });

  it("절대값은 낮아도 스프레드가 크면 등급 상향", () => {
    // gust 25(절대 ok) - wind 10 = spread 15 → warn
    expect(gustLevel(25, 10)).toBe("warn");
    // gust 25 - wind 14 = spread 11 → caution
    expect(gustLevel(25, 14)).toBe("caution");
  });

  it("스프레드가 작으면(안정) 절대값 등급 유지", () => {
    // gust 25 - wind 23 = spread 2 → ok (절대도 ok)
    expect(gustLevel(25, 23)).toBe("ok");
  });

  it("절대값과 스프레드 중 나쁜 쪽을 택한다", () => {
    // gust 42(절대 warn) - wind 40 = spread 2(ok) → warn 유지
    expect(gustLevel(42, 40)).toBe("warn");
  });

  it("음수 스프레드(gust < wind 데이터 노이즈)는 0 으로 클램프", () => {
    // gust 20 - wind 25 = -5 → spread 0(ok), 절대 20 ok → ok
    expect(gustLevel(20, 25)).toBe("ok");
  });
});

describe("assessPoint — gust 행에 스프레드 반영", () => {
  it("풍속 대비 돌풍 스프레드가 크면 종합 경고", () => {
    const r = assessPoint({
      windSpeed: 10,
      windGust: 25, // spread 15 → warn
      precip: 0,
      temp: 15,
      crosswind: null,
    });
    expect(r.rows.find((x) => x.key === "gust")?.level).toBe("warn");
    expect(r.overall).toBe("warn");
  });
});
