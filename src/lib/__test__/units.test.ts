import {
  ktToKmh,
  ftToM,
  formatSpeedKt,
  formatAltitudeFt,
} from "../units";
import {
  decodeIcaoSpeed,
  decodeIcaoLevel,
  fplUnitHint,
} from "../flightplan-icao";

describe("단위 변환 (units)", () => {
  test("ktToKmh — 노트 → km/h 반올림", () => {
    expect(ktToKmh(150)).toBe(278); // 150 * 1.852 = 277.8
    expect(ktToKmh(100)).toBe(185);
    expect(ktToKmh(0)).toBe(0);
  });

  test("ftToM — 피트 → m 반올림", () => {
    expect(ftToM(2500)).toBe(762); // 2500 * 0.3048 = 762
    expect(ftToM(23)).toBe(7);
    expect(ftToM(0)).toBe(0);
  });

  test("formatSpeedKt — 천단위 콤마 + 병기", () => {
    expect(formatSpeedKt(150)).toEqual({ primary: "150 kt", secondary: "278 km/h" });
    expect(formatSpeedKt(1234)).toEqual({ primary: "1,234 kt", secondary: "2,285 km/h" });
  });

  test("formatAltitudeFt — 천단위 콤마 + 병기", () => {
    expect(formatAltitudeFt(2500)).toEqual({ primary: "2,500 ft", secondary: "762 m" });
    expect(formatAltitudeFt(35000)).toEqual({ primary: "35,000 ft", secondary: "10,668 m" });
  });
});

describe("ICAO Item 15 디코더", () => {
  test("decodeIcaoSpeed — N/K/M", () => {
    expect(decodeIcaoSpeed("N0165")).toEqual({ kt: 165 });
    expect(decodeIcaoSpeed("K0300")).toEqual({ kt: Math.round(300 / 1.852) }); // km/h → kt
    expect(decodeIcaoSpeed("M082")).toEqual({ mach: 0.82 });
    expect(decodeIcaoSpeed("VFR")).toBeNull();
    expect(decodeIcaoSpeed("")).toBeNull();
  });

  test("decodeIcaoLevel — A/F/S/M", () => {
    expect(decodeIcaoLevel("A025")).toEqual({ ft: 2500 });
    expect(decodeIcaoLevel("F350")).toEqual({ ft: 35000, fl: 350 });
    expect(decodeIcaoLevel("S0500")).toEqual({ ft: Math.round((500 * 10) / 0.3048) }); // 십 m → ft
    expect(decodeIcaoLevel("VFR")).toBeNull();
  });

  test("fplUnitHint — 표시 문자열 조립", () => {
    expect(fplUnitHint("N0165", "speed")).toBe("165 kt (306 km/h)");
    expect(fplUnitHint("M082", "speed")).toBe("Mach 0.82");
    expect(fplUnitHint("A025", "level")).toBe("2,500 ft (762 m)");
    expect(fplUnitHint("F350", "level")).toBe("FL350 · 35,000 ft (10,668 m)");
    expect(fplUnitHint("VFR", "level")).toBeNull();
    expect(fplUnitHint("VFR", "speed")).toBeNull();
  });
});
