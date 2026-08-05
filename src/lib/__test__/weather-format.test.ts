import {
  windSeverity,
  windOpacity,
  windSeverityTextClass,
  tempToColor,
  pickHourPoint,
  bearingDeg,
  windComponents,
  WIND_CAUTION_KT,
  WIND_WARNING_KT,
} from "../weather-format";
import type { HourlyWeatherPoint } from "@/services/weather";

describe("windSeverity — 헬기 운항 풍속 임계 판정", () => {
  test("경계값 미만은 none", () => {
    expect(windSeverity(WIND_CAUTION_KT - 0.1, 0)).toBe("none");
  });

  test("caution 임계값(25kt) 이상은 caution", () => {
    expect(windSeverity(WIND_CAUTION_KT, 0)).toBe("caution");
  });

  test("warning 임계값(35kt) 미만·caution 이상은 caution", () => {
    expect(windSeverity(WIND_WARNING_KT - 0.1, 0)).toBe("caution");
  });

  test("warning 임계값(35kt) 이상은 warn", () => {
    expect(windSeverity(WIND_WARNING_KT, 0)).toBe("warn");
  });

  test("돌풍(gust)이 평균 풍속보다 크면 돌풍 기준으로 판정", () => {
    expect(windSeverity(10, 40)).toBe("warn");
    expect(windSeverity(10, 27)).toBe("caution");
  });

  test("0kt(무풍)는 none", () => {
    expect(windSeverity(0, 0)).toBe("none");
  });
});

describe("windOpacity — 풍속 → 화살표 불투명도", () => {
  test("0kt 는 최소 불투명도 0.3", () => {
    expect(windOpacity(0)).toBeCloseTo(0.3);
  });

  test("20kt 는 최대 불투명도 1.0", () => {
    expect(windOpacity(20)).toBeCloseTo(1.0);
  });

  test("20kt 초과는 1.0 으로 clamp (그 이상 진해지지 않음)", () => {
    expect(windOpacity(40)).toBeCloseTo(1.0);
    expect(windOpacity(100)).toBeCloseTo(1.0);
  });

  test("10kt 는 0.3~1.0 사이 선형 보간", () => {
    // 0.3 + min(1, 10/20) * 0.7 = 0.3 + 0.35 = 0.65
    expect(windOpacity(10)).toBeCloseTo(0.65);
  });
});

describe("windSeverityTextClass — 심각도 → 색 클래스", () => {
  test("warn 은 red", () => {
    expect(windSeverityTextClass("warn")).toContain("red");
  });

  test("caution 은 amber", () => {
    expect(windSeverityTextClass("caution")).toContain("amber");
  });

  test("none 은 foreground(중립)", () => {
    expect(windSeverityTextClass("none")).toBe("text-foreground");
  });
});

describe("tempToColor — 온도 → OKLCH 색상 (0°C~30°C 선형 보간)", () => {
  test("0°C(하한)는 blue 계열 hue 240", () => {
    expect(tempToColor(0)).toBe("oklch(0.68 0.16 240)");
  });

  test("30°C(상한)는 red 계열 hue 25", () => {
    expect(tempToColor(30)).toBe("oklch(0.68 0.16 25)");
  });

  test("중간값(15°C)은 두 hue 의 중점", () => {
    expect(tempToColor(15)).toBe("oklch(0.68 0.16 133)");
  });

  test("하한 미만(영하)은 0°C 색으로 clamp", () => {
    expect(tempToColor(-10)).toBe("oklch(0.68 0.16 240)");
  });

  test("상한 초과(폭염)는 30°C 색으로 clamp", () => {
    expect(tempToColor(50)).toBe("oklch(0.68 0.16 25)");
  });

  test("alpha < 1 이면 슬래시 표기 추가", () => {
    expect(tempToColor(0, 0.5)).toBe("oklch(0.68 0.16 240 / 0.5)");
  });

  test("alpha = 1(기본)이면 슬래시 표기 생략", () => {
    expect(tempToColor(0, 1)).toBe("oklch(0.68 0.16 240)");
  });
});

describe("pickHourPoint — 가장 가까운 시간별 관측치 선택", () => {
  const points: HourlyWeatherPoint[] = [
    { hour: 6 } as HourlyWeatherPoint,
    { hour: 9 } as HourlyWeatherPoint,
    { hour: 12 } as HourlyWeatherPoint,
  ];

  test("빈 배열이면 null", () => {
    expect(pickHourPoint([], "09:00")).toBeNull();
  });

  test("hhmm 이 null/undefined 이면 null", () => {
    expect(pickHourPoint(points, null)).toBeNull();
    expect(pickHourPoint(points, undefined)).toBeNull();
  });

  test("정확히 일치하는 시각은 해당 포인트", () => {
    expect(pickHourPoint(points, "09:00")).toBe(points[1]);
  });

  test("가장 가까운 시각으로 근사 선택", () => {
    // 07:30 → 6시(1.5h 차이) vs 9시(1.5h 차이): 동률이면 먼저 발견된 6시가 유지됨(< 비교, 같으면 갱신 안 함)
    expect(pickHourPoint(points, "07:30")).toBe(points[0]);
    // 08:00 → 6시(2h) vs 9시(1h): 9시가 더 가까움
    expect(pickHourPoint(points, "08:00")).toBe(points[1]);
  });

  test("범위를 벗어난 이른 시각은 가장 이른 포인트로 근사", () => {
    expect(pickHourPoint(points, "00:00")).toBe(points[0]);
  });

  test("범위를 벗어난 늦은 시각은 가장 늦은 포인트로 근사", () => {
    expect(pickHourPoint(points, "23:00")).toBe(points[2]);
  });
});

describe("bearingDeg — 대권 방위각 (0=북, 시계방향)", () => {
  test("적도 상 동쪽 이동은 90도(동)", () => {
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(90, 0);
  });

  test("적도 상 서쪽 이동은 270도(서)", () => {
    expect(bearingDeg({ lat: 0, lon: 1 }, { lat: 0, lon: 0 })).toBeCloseTo(270, 0);
  });

  test("같은 경도 상 북쪽 이동은 0도(북)", () => {
    expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(0, 0);
  });

  test("같은 경도 상 남쪽 이동은 180도(남)", () => {
    expect(bearingDeg({ lat: 1, lon: 0 }, { lat: 0, lon: 0 })).toBeCloseTo(180, 0);
  });

  test("결과값은 항상 0~360 범위 (음수로 나오지 않음)", () => {
    const deg = bearingDeg({ lat: 0, lon: 1 }, { lat: 0, lon: 0 });
    expect(deg).toBeGreaterThanOrEqual(0);
    expect(deg).toBeLessThan(360);
  });

  test("동일 좌표는 0도", () => {
    expect(bearingDeg({ lat: 37.5, lon: 127 }, { lat: 37.5, lon: 127 })).toBe(0);
  });
});

describe("windComponents — 노선 진행방향 대비 바람 성분 분해", () => {
  test("바람이 진행방향 정면에서 불어오면 headwind = 풍속, crosswind = 0", () => {
    // routeBearing=90(동), windDirectionFrom=90 → 정풍
    const r = windComponents(90, 20, 90);
    expect(r.headwind).toBeCloseTo(20);
    expect(r.crosswind).toBeCloseTo(0);
    expect(r.crossSide).toBeNull();
  });

  test("바람이 진행방향 후방에서 불어오면 headwind 는 음수(배풍)", () => {
    const r = windComponents(270, 20, 90);
    expect(r.headwind).toBeCloseTo(-20);
    expect(r.crossSide).toBeNull();
  });

  test("우측에서 불어오는 바람은 crossSide 'R'", () => {
    // routeBearing=90(동), 바람이 180(남)에서 불어옴 → 진행방향 우측(남)에서 불어옴
    const r = windComponents(180, 20, 90);
    expect(r.crosswind).toBeCloseTo(20);
    expect(r.crossSide).toBe("R");
  });

  test("좌측에서 불어오는 바람은 crossSide 'L'", () => {
    // routeBearing=90(동), 바람이 0(북)에서 불어옴 → 진행방향 좌측(북)에서 불어옴
    const r = windComponents(0, 20, 90);
    expect(r.crosswind).toBeCloseTo(20);
    expect(r.crossSide).toBe("L");
  });

  test("crosswind 성분이 0.5kt 미만이면 calm 취급(crossSide null)", () => {
    // 각도 1도 차이, 풍속 20kt → crosswind ≈ 20*sin(1°) ≈ 0.35kt < 0.5
    const r = windComponents(91, 20, 90);
    expect(r.crossSide).toBeNull();
  });

  test("풍속 0(무풍)이면 성분 모두 0, crossSide null", () => {
    const r = windComponents(90, 0, 0);
    expect(r.headwind).toBeCloseTo(0);
    expect(r.crosswind).toBeCloseTo(0);
    expect(r.crossSide).toBeNull();
  });
});
