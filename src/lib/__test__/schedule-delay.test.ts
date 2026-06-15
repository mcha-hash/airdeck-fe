import { isConfirmationOverdue } from "../schedule-delay";

describe("isConfirmationOverdue", () => {
  // 기준 시각: 2026-06-15 09:00 (로컬) → 상한 = 오늘+2일 = 2026-06-17
  const now = new Date("2026-06-15T09:00:00");

  it("PLANNED + 내일(D-1) 출발이면 경고", () => {
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-06-16" },
        now
      )
    ).toBe(true);
  });

  it("PLANNED + 당일(D-0) 출발이면 경고", () => {
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-06-15" },
        now
      )
    ).toBe(true);
  });

  it("PLANNED + 모레(D-2) 출발이면 경고 (경계 포함)", () => {
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-06-17" },
        now
      )
    ).toBe(true);
  });

  it("PLANNED + 이미 지난 날짜도 경고(미확정인 채 경과)", () => {
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-06-10" },
        now
      )
    ).toBe(true);
  });

  it("PLANNED 라도 출발일이 D-2 를 넘으면(글피~) 경고 없음", () => {
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-06-18" },
        now
      )
    ).toBe(false);
  });

  it("CONFIRMED 등 PLANNED 가 아니면 임박해도 경고 없음", () => {
    expect(
      isConfirmationOverdue(
        { status: "CONFIRMED", flightDate: "2026-06-16" },
        now
      )
    ).toBe(false);
    expect(
      isConfirmationOverdue(
        { status: "PENDING", flightDate: "2026-06-16" },
        now
      )
    ).toBe(false);
  });

  it("status 정규화(소문자/하이픈) 후에도 PLANNED 매치", () => {
    expect(
      isConfirmationOverdue(
        { status: "planned", flightDate: "2026-06-16" },
        now
      )
    ).toBe(true);
  });

  it("월 경계에서도 오늘+2일 상한이 정규화된다", () => {
    // 6/30 기준 상한 = 7/2. 7/1 출발 PLANNED → 경고.
    const eom = new Date("2026-06-30T09:00:00");
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-07-01" },
        eom
      )
    ).toBe(true);
    expect(
      isConfirmationOverdue(
        { status: "PLANNED", flightDate: "2026-07-03" },
        eom
      )
    ).toBe(false);
  });

  it("flightDate 가 없으면 경고 없음", () => {
    expect(isConfirmationOverdue({ status: "PLANNED" }, now)).toBe(false);
  });
});
