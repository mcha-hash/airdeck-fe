import { ShieldAlert } from "lucide-react";
import {
  getStatusConfig,
  getTimelineBarClass,
  SCHEDULE_STATUS,
  FLEET_STATUS,
  RESERVATION_STATUS,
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
