import { barSelectionKey, toggleBarSelection } from "../crew-schedule-selection";

describe("barSelectionKey", () => {
  test("scheduleId 와 empNo 를 구분자로 결합한다", () => {
    expect(barSelectionKey("S1", "E1")).toBe("S1::E1");
  });

  test("같은 스케줄이라도 empNo 가 다르면 다른 키가 된다 (PIC/SIC 바 구분)", () => {
    expect(barSelectionKey("S1", "E1")).not.toBe(barSelectionKey("S1", "E2"));
  });
});

describe("toggleBarSelection", () => {
  test("없던 키를 추가한다", () => {
    const result = toggleBarSelection(new Set(), "S1::E1");
    expect(result.has("S1::E1")).toBe(true);
  });

  test("있던 키를 제거한다", () => {
    const prev = new Set(["S1::E1"]);
    const result = toggleBarSelection(prev, "S1::E1");
    expect(result.has("S1::E1")).toBe(false);
    expect(result.size).toBe(0);
  });

  test("원본 Set 을 변경하지 않는다 (불변)", () => {
    const prev = new Set(["S1::E1"]);
    const result = toggleBarSelection(prev, "S2::E2");
    expect(prev.size).toBe(1);
    expect(result.size).toBe(2);
  });

  test("다른 키는 그대로 유지된다", () => {
    const prev = new Set(["S1::E1", "S2::E2"]);
    const result = toggleBarSelection(prev, "S1::E1");
    expect(result.has("S2::E2")).toBe(true);
    expect(result.has("S1::E1")).toBe(false);
  });
});
