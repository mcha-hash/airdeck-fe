import {
  alongTrack,
  baseTimeUtcLabel,
  blockView,
  boundsRing,
  crossTrack,
  dateTimeShort,
  featureView,
  fmt,
  fmtDirection,
  fmtSigned,
  isInsideBounds,
  latestObservedIndex,
  outsideMaskPolygon,
  pointStatusLabel,
  routePointImpact,
  scaleColor,
  scaleLegend,
  scaleStep,
  sectionValue,
  surfaceImpact,
  timeHHmm,
  windArrowRotation,
  WNI_SCALES,
} from "../wni-format";
import type { WniLowLevelPoint, WniSurfaceWx } from "@/services/wni";

describe("blockView — Block.status → 표시", () => {
  test("OK 만 실제 값, SAMPLE 은 값이지만 견본으로 구분", () => {
    expect(blockView("OK")).toMatchObject({ kind: "value", hasValue: true });
    expect(blockView("SAMPLE")).toMatchObject({ kind: "sample", hasValue: true });
  });

  test("값이 없는 상태는 각각 다른 표시로 구분된다", () => {
    expect(blockView("UNAVAILABLE")).toMatchObject({ kind: "unavailable", hasValue: false });
    expect(blockView("NOT_CONFIGURED")).toMatchObject({ kind: "notConfigured", hasValue: false });
    expect(blockView("NO_DATA")).toMatchObject({ kind: "noData", hasValue: false });
    expect(blockView("SPEC_PENDING")).toMatchObject({ kind: "specPending", hasValue: false });
  });

  test("모르는 상태·빈 상태는 값을 그리지 않는다(사용 불가)", () => {
    expect(blockView("SOMETHING_NEW").hasValue).toBe(false);
    expect(blockView(null).kind).toBe("unavailable");
  });
});

describe("featureView / pointStatusLabel", () => {
  test("LIVE 는 실제 사용 중, 그 밖은 Block 과 같은 표시", () => {
    expect(featureView("LIVE").label).toBe("wni.state.live");
    expect(featureView("SPEC_PENDING").kind).toBe("specPending");
    expect(featureView("UNAVAILABLE").kind).toBe("unavailable");
    expect(featureView(undefined).kind).toBe("unavailable");
  });

  test("항로 지점 상태 문구", () => {
    expect(pointStatusLabel("OUT_OF_RANGE")).toBe("wni.state.outOfRange");
    expect(pointStatusLabel("NO_TIME")).toBe("wni.state.noTime");
    expect(pointStatusLabel("???")).toBe("wni.state.unavailable");
  });
});

describe("값 표기 — 빈 값을 0 으로 보이게 하지 않는다", () => {
  test("fmt", () => {
    expect(fmt(9.14, 1)).toBe("9.1");
    expect(fmt(0, 1)).toBe("0.0");
    expect(fmt(null, 1)).toBe("—");
    expect(fmt(undefined)).toBe("—");
    expect(fmt(Number.NaN)).toBe("—");
  });

  test("fmtDirection — 세 자리 도, 무풍은 —", () => {
    expect(fmtDirection(27)).toBe("027°");
    expect(fmtDirection(360)).toBe("000°");
    expect(fmtDirection(null)).toBe("—");
  });

  test("fmtSigned", () => {
    expect(fmtSigned(12.4)).toBe("+12");
    expect(fmtSigned(-20.6)).toBe("−21");
    expect(fmtSigned(0.2)).toBe("0");
    expect(fmtSigned(null)).toBe("—");
  });

  test("시각 표기", () => {
    expect(timeHHmm("2026-12-10T08:30")).toBe("08:30");
    expect(timeHHmm(null)).toBe("—");
    expect(dateTimeShort("2026-12-10T23:55")).toBe("12-10 23:55");
    expect(baseTimeUtcLabel("20261210T13")).toBe("2026-12-10 13:00 UTC");
    expect(baseTimeUtcLabel("")).toBe("—");
  });
});

describe("windArrowRotation — 불어오는 방향 → 바람이 가는 방향", () => {
  test("북풍(0°)은 아래(180°), 동풍(90°)은 왼쪽(270°)", () => {
    expect(windArrowRotation(0)).toBe(180);
    expect(windArrowRotation(90)).toBe(270);
    expect(windArrowRotation(180)).toBe(0);
    expect(windArrowRotation(337)).toBe(157);
  });

  test("무풍(null)은 회전값이 없다", () => {
    expect(windArrowRotation(null)).toBeNull();
    expect(windArrowRotation(undefined)).toBeNull();
  });
});

describe("alongTrack / crossTrack — 부호의 뜻", () => {
  test("+ 정풍 / − 배풍", () => {
    expect(alongTrack(12.5)).toEqual({ kind: "head", magnitude: 12.5 });
    expect(alongTrack(-20.7)).toEqual({ kind: "tail", magnitude: 20.7 });
    expect(alongTrack(0)).toEqual({ kind: "none", magnitude: 0 });
    expect(alongTrack(null)).toBeNull();
  });

  test("+ 오른쪽에서 / − 왼쪽에서", () => {
    expect(crossTrack(7.6)).toEqual({ side: "right", magnitude: 7.6 });
    expect(crossTrack(-9.9)).toEqual({ side: "left", magnitude: 9.9 });
    expect(crossTrack(undefined)).toBeNull();
  });
});

describe("색 척도", () => {
  test("scaleStep — 경계값은 위 단계", () => {
    const t = WNI_SCALES.wind.thresholds;
    expect(scaleStep(0, t)).toBe(0);
    expect(scaleStep(4.9, t)).toBe(0);
    expect(scaleStep(5, t)).toBe(1);
    expect(scaleStep(24.9, t)).toBe(4);
    expect(scaleStep(25, t)).toBe(5);
    expect(scaleStep(60, t)).toBe(6);
  });

  test("단계 수 = 경계 수 + 1 (밝은/어두운 테마 모두)", () => {
    for (const scale of Object.values(WNI_SCALES)) {
      expect(scale.light).toHaveLength(scale.thresholds.length + 1);
      expect(scale.dark).toHaveLength(scale.thresholds.length + 1);
    }
  });

  test("값이 없으면 색도 없다", () => {
    expect(scaleColor("wind", null, "light")).toBeNull();
    expect(scaleColor("temp", undefined, "dark")).toBeNull();
  });

  test("풍속은 클수록 바탕에서 멀어진다 — 밝은 테마는 어둡게, 어두운 테마는 밝게", () => {
    const l = (i: number, theme: "light" | "dark") => WNI_SCALES.wind[theme][i].l;
    for (let i = 1; i < WNI_SCALES.wind.light.length; i += 1) {
      expect(l(i, "light")).toBeLessThan(l(i - 1, "light"));
      expect(l(i, "dark")).toBeGreaterThan(l(i - 1, "dark"));
    }
  });

  test("정풍·배풍은 0 부근이 무채색 가운데, 양쪽 색상이 다르다", () => {
    const steps = WNI_SCALES.headwind.light;
    const mid = steps[scaleStep(0, WNI_SCALES.headwind.thresholds)];
    expect(mid.c).toBeLessThan(0.02);
    expect(steps[0].h).not.toBe(steps[steps.length - 1].h);
    expect(scaleColor("headwind", -25, "light")?.background).not.toBe(
      scaleColor("headwind", 25, "light")?.background,
    );
  });

  test("칸 글자색은 칸 밝기에 맞춰 바뀐다", () => {
    const weak = scaleColor("wind", 2, "light");
    const strong = scaleColor("wind", 40, "light");
    expect(weak?.ink).not.toBe(strong?.ink);
  });

  test("scaleLegend — 구간 표기", () => {
    const labels = scaleLegend("wind", "light").map((x) => x.label);
    expect(labels).toEqual(["<5", "5~10", "10~15", "15~20", "20~25", "25~35", "≥35"]);
    const hw = scaleLegend("headwind", "dark").map((x) => x.label);
    expect(hw[0]).toBe("<−20");
    expect(hw[3]).toBe("−3~3");
    expect(hw[6]).toBe("≥20");
  });

  test("sectionValue — 모드별 값", () => {
    const cell = { windSpeed: 22.5, headwindKt: -20.4, temperature: 4.5 };
    expect(sectionValue("wind", cell)).toBe(22.5);
    expect(sectionValue("headwind", cell)).toBe(-20.4);
    expect(sectionValue("temp", cell)).toBe(4.5);
    expect(sectionValue("temp", { ...cell, temperature: null })).toBeNull();
  });
});

describe("참고 판정 — flight-weather-impact 기준 재사용", () => {
  const wx = (over: Partial<WniSurfaceWx>): WniSurfaceWx => ({
    time: "2026-12-10T08:30",
    windSpeed: 9.1,
    windDirection: 27,
    temperature: 10,
    lowCloudPercent: 74,
    precipitation: null,
    ...over,
  });

  test("지상: 강수 값이 없어도(+0h) 풍속·기온으로 판정한다", () => {
    expect(surfaceImpact(wx({}))).toBe("ok");
    expect(surfaceImpact(wx({ windSpeed: 26 }))).toBe("caution");
    expect(surfaceImpact(wx({ windSpeed: 36 }))).toBe("warn");
  });

  test("지상: 강수 + 저온은 착빙 경고, 강수 값이 없으면 착빙으로 보지 않는다", () => {
    expect(surfaceImpact(wx({ temperature: 1, precipitation: 0.5 }))).toBe("warn");
    expect(surfaceImpact(wx({ temperature: 1, precipitation: null }))).toBe("ok");
  });

  test("값이 하나도 없으면 판정하지 않는다", () => {
    expect(
      surfaceImpact(wx({ windSpeed: null, temperature: null, precipitation: null })),
    ).toBeNull();
    expect(surfaceImpact(null)).toBeNull();
  });

  const point = (over: Partial<WniLowLevelPoint>): WniLowLevelPoint => ({
    seq: 0,
    role: "DEPARTURE",
    code: "HX040",
    estimatedTime: "2026-12-10T08:30",
    status: "OK",
    reason: null,
    forecastTime: "2026-12-10T08:30",
    courseDeg: 228.3,
    windSpeed: 23,
    windDirection: 74,
    temperature: 4.3,
    headwindKt: -20.7,
    crosswindKt: -9.9,
    ...over,
  });

  test("항로 지점: 측풍은 크기(절댓값)로 본다", () => {
    expect(routePointImpact(point({}))).toBe("ok");
    expect(routePointImpact(point({ crosswindKt: -18 }))).toBe("caution");
    expect(routePointImpact(point({ crosswindKt: 26 }))).toBe("warn");
  });

  test("항로 지점: 값이 없는 상태는 판정하지 않는다", () => {
    expect(routePointImpact(point({ status: "OUT_OF_RANGE" }))).toBeNull();
  });
});

describe("강수 레이더", () => {
  test("latestObservedIndex — 마지막 관측 프레임", () => {
    const f = (forecast: boolean) => ({ forecast });
    expect(latestObservedIndex([f(false), f(false), f(true), f(true)])).toBe(1);
    expect(latestObservedIndex([f(true), f(true)])).toBe(0);
    expect(latestObservedIndex([])).toBe(-1);
  });

  test("boundsRing — [서, 남, 동, 북] → 닫힌 사각형", () => {
    const ring = boundsRing([121, 20, 149, 47]);
    expect(ring).toHaveLength(5);
    expect(ring[0]).toEqual(ring[4]);
    expect(ring).toContainEqual([149, 47]);
  });

  test("outsideMaskPolygon — 세계 사각형 + 범위 구멍", () => {
    const [world, hole] = outsideMaskPolygon([121, 20, 149, 47]);
    expect(world[0]).toEqual([-180, -85]);
    expect(hole).toHaveLength(5);
    expect(hole).toContainEqual([121, 20]);
  });

  test("isInsideBounds", () => {
    const b: [number, number, number, number] = [121, 20, 149, 47];
    expect(isInsideBounds(128.9381, 35.1795, b)).toBe(true);
    expect(isInsideBounds(120.5, 35, b)).toBe(false);
    expect(isInsideBounds(130, 48, b)).toBe(false);
  });
});
