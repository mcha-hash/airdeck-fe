import {
  synthesizePassengerEmail,
  isSyntheticPassengerEmail,
  displayPassengerEmail,
} from "../passenger-email";

describe("synthesizePassengerEmail", () => {
  test("표식 도메인 형식으로 발급된다", () => {
    const email = synthesizePassengerEmail();
    expect(email).toMatch(/^noemail-[0-9a-f-]+@airdeck\.local$/i);
  });

  test("호출마다 서로 다른 값이 발급된다 (PK 충돌 방지)", () => {
    const a = synthesizePassengerEmail();
    const b = synthesizePassengerEmail();
    expect(a).not.toBe(b);
  });

  test("발급된 값은 합성으로 판별된다", () => {
    expect(isSyntheticPassengerEmail(synthesizePassengerEmail())).toBe(true);
  });
});

describe("isSyntheticPassengerEmail", () => {
  test("실제 이메일은 false", () => {
    expect(isSyntheticPassengerEmail("hkim@kaviation.com")).toBe(false);
  });

  test("빈 값·null·undefined 는 false", () => {
    expect(isSyntheticPassengerEmail("")).toBe(false);
    expect(isSyntheticPassengerEmail(null)).toBe(false);
    expect(isSyntheticPassengerEmail(undefined)).toBe(false);
  });

  test("표식 도메인이 아니면 false", () => {
    expect(
      isSyntheticPassengerEmail("noemail-1234@example.com")
    ).toBe(false);
  });

  test("앞뒤 공백은 무시한다", () => {
    expect(
      isSyntheticPassengerEmail("  noemail-abc-123@airdeck.local  ")
    ).toBe(true);
  });
});

describe("displayPassengerEmail", () => {
  test("실제 이메일은 그대로 반환", () => {
    expect(displayPassengerEmail("hkim@kaviation.com")).toBe(
      "hkim@kaviation.com"
    );
  });

  test("합성 식별자는 빈 문자열로 감춘다", () => {
    expect(displayPassengerEmail(synthesizePassengerEmail())).toBe("");
  });

  test("빈 값·null·undefined 는 빈 문자열", () => {
    expect(displayPassengerEmail("")).toBe("");
    expect(displayPassengerEmail(null)).toBe("");
    expect(displayPassengerEmail(undefined)).toBe("");
  });
});
