import {
  computeWbTiming,
  WB_WINDOW_OPEN_MIN,
  WB_WINDOW_CLOSE_MIN,
} from "../wb-timing";

// 출발: 2026-06-23 14:00
const FLIGHT_DATE = "2026-06-23";
const ETD = "14:00";
const at = (hhmm: string) => new Date(`2026-06-23T${hhmm}:00`);

describe("computeWbTiming — W&B 작성 타이밍", () => {
  test("출발 2시간 초과 전이면 too-early", () => {
    const r = computeWbTiming(FLIGHT_DATE, ETD, at("11:00")); // 180분 전
    expect(r.status).toBe("too-early");
    expect(r.minutesUntil).toBe(180);
  });

  test("출발 2h~1.5h 전이면 recommended (경계 포함)", () => {
    expect(computeWbTiming(FLIGHT_DATE, ETD, at("12:00")).status).toBe(
      "recommended",
    ); // 120분 = open 경계
    expect(computeWbTiming(FLIGHT_DATE, ETD, at("12:30")).status).toBe(
      "recommended",
    ); // 90분 = close 경계
    expect(computeWbTiming(FLIGHT_DATE, ETD, at("11:59")).status).toBe(
      "too-early",
    ); // 121분
  });

  test("권장 창 지나고 임박 전이면 past-window", () => {
    const r = computeWbTiming(FLIGHT_DATE, ETD, at("12:45")); // 75분 전
    expect(r.status).toBe("past-window");
  });

  test("출발 30분 이내면 imminent", () => {
    expect(computeWbTiming(FLIGHT_DATE, ETD, at("13:40")).status).toBe(
      "imminent",
    ); // 20분
    expect(computeWbTiming(FLIGHT_DATE, ETD, at("13:30")).status).toBe(
      "imminent",
    ); // 30분 경계
  });

  test("출발 시각 지나면 departed (음수 분)", () => {
    const r = computeWbTiming(FLIGHT_DATE, ETD, at("14:30"));
    expect(r.status).toBe("departed");
    expect(r.minutesUntil).toBeLessThan(0);
  });

  test("flightDate/etd 없거나 형식 불량이면 unknown", () => {
    expect(computeWbTiming(undefined, ETD, at("12:00")).status).toBe("unknown");
    expect(computeWbTiming(FLIGHT_DATE, undefined, at("12:00")).status).toBe(
      "unknown",
    );
    expect(computeWbTiming("2026/06/23", ETD, at("12:00")).status).toBe(
      "unknown",
    );
    expect(computeWbTiming(FLIGHT_DATE, ETD, at("12:00")).minutesUntil).toBe(
      120,
    );
  });

  test("etd 가 HH:mm:ss 여도 파싱", () => {
    expect(computeWbTiming(FLIGHT_DATE, "14:00:00", at("12:15")).status).toBe(
      "recommended",
    );
  });

  test("권장 창 상수", () => {
    expect(WB_WINDOW_OPEN_MIN).toBe(120);
    expect(WB_WINDOW_CLOSE_MIN).toBe(90);
  });
});
