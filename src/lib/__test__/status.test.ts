import { ShieldAlert } from "lucide-react";
import {
  getStatusConfig,
  getTimelineBarClass,
  SCHEDULE_STATUS,
  FLEET_STATUS,
  RESERVATION_STATUS,
  CREW_ROLE,
  MISSION_TYPE,
} from "../status";

describe("getStatusConfig", () => {
  it("정의된 UPPERCASE 키로 올바른 config를 반환한다", () => {
    const config = getStatusConfig(SCHEDULE_STATUS, "CONFIRMED");
    expect(config.label).toEqual({ ko: "확정", en: "CONFIRMED" });
    expect(config.color).toContain("bg-blue-500/10");
  });

  it("lowercase/TitleCase 입력도 내부 정규화로 매치된다", () => {
    expect(getStatusConfig(SCHEDULE_STATUS, "confirmed").label).toEqual({
      ko: "확정",
      en: "CONFIRMED",
    });
    expect(getStatusConfig(RESERVATION_STATUS, "Confirmed").label).toEqual({
      ko: "확정",
      en: "CONFIRMED",
    });
  });

  it("정의되지 않은 키는 value 원문을 label로, fallback color를 반환한다", () => {
    const config = getStatusConfig(SCHEDULE_STATUS, "unknown-status");
    expect(config.label).toBe("unknown-status");
    expect(config.color).toContain("bg-gray-500/10");
  });

  it("value가 undefined이면 label이 '-'이고 fallback color를 반환한다", () => {
    const config = getStatusConfig(SCHEDULE_STATUS, undefined);
    expect(config.label).toBe("-");
    expect(config.color).toContain("bg-gray-500/10");
  });
});

describe("getTimelineBarClass", () => {
  it("color 문자열에서 bg와 border를 올바르게 분리한다", () => {
    const { bg, border } = getTimelineBarClass(SCHEDULE_STATUS, "CONFIRMED");
    expect(bg).toBe("bg-blue-500/10");
    expect(border).toBe("border-blue-500/20");
  });

  it("미정의 status에서 fallback bg/border를 반환한다", () => {
    const { bg, border } = getTimelineBarClass(SCHEDULE_STATUS, undefined);
    expect(bg).toBe("bg-gray-500/10");
    expect(border).toBe("border-gray-500/20");
  });
});

describe("FLEET_STATUS", () => {
  it("GROUNDED 아이콘이 ShieldAlert이다", () => {
    expect(FLEET_STATUS.GROUNDED.icon).toBe(ShieldAlert);
  });

  it("RESERVATION_STATUS CONFIRMED 이 반투명 green 색상이다", () => {
    expect(RESERVATION_STATUS.CONFIRMED.color).toContain("bg-green-500/10");
    expect(RESERVATION_STATUS.CONFIRMED.color).not.toContain("bg-success");
  });
});

describe("CREW_ROLE (v0.104 — C/F/DISP)", () => {
  it("역할은 C/F/DISP 3종만 운영한다", () => {
    expect(Object.keys(CREW_ROLE).sort()).toEqual(["C", "DISP", "F"]);
  });

  it("폐기된 PIC/SIC/MECHANIC 키가 남아있지 않다", () => {
    expect(CREW_ROLE.PIC).toBeUndefined();
    expect(CREW_ROLE.SIC).toBeUndefined();
    expect(CREW_ROLE.MECHANIC).toBeUndefined();
  });

  it("C=기장, F=부기장, DISP=운항관리사 한글 라벨을 가진다", () => {
    expect(getStatusConfig(CREW_ROLE, "C").label).toEqual({
      ko: "기장",
      en: "Captain",
    });
    expect(getStatusConfig(CREW_ROLE, "F").label).toEqual({
      ko: "부기장",
      en: "First Officer",
    });
    expect(getStatusConfig(CREW_ROLE, "DISP").label).toEqual({
      ko: "운항관리사",
      en: "Dispatcher",
    });
  });
});

describe("MISSION_TYPE (v0.104 — 7종)", () => {
  it("임무는 C/F/S/T/H/O/DISP 7종을 가진다", () => {
    expect(Object.keys(MISSION_TYPE).sort()).toEqual([
      "C",
      "DISP",
      "F",
      "H",
      "O",
      "S",
      "T",
    ]);
  });

  it("훈련/심사 임무 코드의 한글 라벨이 정확하다", () => {
    expect(getStatusConfig(MISSION_TYPE, "S").label).toEqual({
      ko: "학생",
      en: "Student",
    });
    expect(getStatusConfig(MISSION_TYPE, "T").label).toEqual({
      ko: "교관",
      en: "Instructor",
    });
    expect(getStatusConfig(MISSION_TYPE, "H").label).toEqual({
      ko: "심사관",
      en: "Examiner",
    });
    expect(getStatusConfig(MISSION_TYPE, "O").label).toEqual({
      ko: "관찰자",
      en: "Observer",
    });
  });
});
