import {
  shiftDate,
  rangeDays,
  formatMinutes,
  DEFAULT_RANGE_DAYS,
} from "@/lib/performance-period";

describe("shiftDate", () => {
  test("일수만큼 이동한다", () => {
    expect(shiftDate("2026-08-10", -29)).toBe("2026-07-12");
    expect(shiftDate("2026-08-10", 1)).toBe("2026-08-11");
  });

  test("월·연 경계를 넘는다", () => {
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDate("2026-01-01", -1)).toBe("2025-12-31");
  });

  test("윤년 2월을 처리한다", () => {
    expect(shiftDate("2028-03-01", -1)).toBe("2028-02-29");
  });
});

describe("rangeDays", () => {
  test("양끝을 포함해 센다", () => {
    expect(rangeDays("2026-08-10", "2026-08-10")).toBe(1);
    expect(rangeDays("2026-07-12", "2026-08-10")).toBe(30);
  });

  test("기본 구간이 DEFAULT_RANGE_DAYS 와 일치한다", () => {
    const end = "2026-08-10";
    const start = shiftDate(end, -(DEFAULT_RANGE_DAYS - 1));
    expect(rangeDays(start, end)).toBe(DEFAULT_RANGE_DAYS);
  });

  test("역전 구간은 0 이하", () => {
    expect(rangeDays("2026-08-10", "2026-08-01")).toBeLessThanOrEqual(0);
  });

  test("잘못된 날짜는 0", () => {
    expect(rangeDays("", "2026-08-10")).toBe(0);
    expect(rangeDays("2026-08-10", "not-a-date")).toBe(0);
  });
});

describe("formatMinutes", () => {
  test("시·분을 조합한다", () => {
    expect(formatMinutes(79)).toBe("1h 19m");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(45)).toBe("45m");
  });

  test("0 이하는 0m", () => {
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(-5)).toBe("0m");
  });
});
