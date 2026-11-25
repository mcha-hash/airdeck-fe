import {
  USER_SETTING_META,
  USER_SETTING_FIELDS,
  USER_SETTING_CATEGORY_ORDER,
  USER_SETTING_CATEGORY_LABELS,
  FONT_SIZE_PRESETS,
  groupFieldsByCategory,
} from "../user-settings-meta";
import { translate } from "@/lib/i18n";

describe("USER_SETTING_FIELDS — 타입 안전 필드 목록", () => {
  test("USER_SETTING_META 의 키 개수와 정확히 일치한다", () => {
    expect(USER_SETTING_FIELDS.length).toBe(Object.keys(USER_SETTING_META).length);
  });

  test("중복 필드가 없다", () => {
    expect(new Set(USER_SETTING_FIELDS).size).toBe(USER_SETTING_FIELDS.length);
  });
});

describe("groupFieldsByCategory — 카테고리별 그룹핑", () => {
  const groups = groupFieldsByCategory();

  test("USER_SETTING_CATEGORY_ORDER 의 모든 카테고리가 키로 존재한다", () => {
    for (const cat of USER_SETTING_CATEGORY_ORDER) {
      expect(groups).toHaveProperty(cat);
    }
  });

  test("모든 필드는 정확히 자신이 속한 카테고리 배열에 한 번만 나타난다", () => {
    for (const field of USER_SETTING_FIELDS) {
      const meta = USER_SETTING_META[field];
      expect(groups[meta.category]).toContain(field);
    }
  });

  test("그룹핑 전후 총 필드 수는 손실 없이 보존된다", () => {
    const total = Object.values(groups).reduce((sum, arr) => sum + arr.length, 0);
    expect(total).toBe(USER_SETTING_FIELDS.length);
  });

  test("displayTheme 은 Display 카테고리에 속한다", () => {
    expect(groups.Display).toContain("displayTheme");
  });

  test("dashboardRefreshIntervalSec 은 Dashboard 카테고리에 속한다", () => {
    expect(groups.Dashboard).toContain("dashboardRefreshIntervalSec");
  });
});

describe("USER_SETTING_CATEGORY_LABELS — 카테고리 라벨 완전성", () => {
  test("USER_SETTING_CATEGORY_ORDER 의 모든 카테고리에 ko/en 라벨이 있다", () => {
    for (const cat of USER_SETTING_CATEGORY_ORDER) {
      const label = USER_SETTING_CATEGORY_LABELS[cat];
      expect(translate("ko", label).length).toBeGreaterThan(0);
      expect(translate("en", label).length).toBeGreaterThan(0);
    }
  });
});

describe("FONT_SIZE_PRESETS — 글자 크기 프리셋 (dashboardFontSizePx 필드 정합성)", () => {
  test("오름차순으로 정렬되어 있다 (Select 옵션 표시 순서)", () => {
    const px = FONT_SIZE_PRESETS.map((p) => p.px);
    const sorted = [...px].sort((a, b) => a - b);
    expect(px).toEqual(sorted);
  });

  test("보통(14px) 프리셋이 포함되어 있다 — 기본값 기준", () => {
    expect(FONT_SIZE_PRESETS.some((p) => p.px === 14)).toBe(true);
  });

  test("모든 프리셋 px 값은 dashboardFontSizePx 필드의 min~max 범위 안에 있다", () => {
    const meta = USER_SETTING_META.dashboardFontSizePx;
    if (meta.type !== "number") throw new Error("dashboardFontSizePx must be type number");
    for (const preset of FONT_SIZE_PRESETS) {
      expect(preset.px).toBeGreaterThanOrEqual(meta.min!);
      expect(preset.px).toBeLessThanOrEqual(meta.max!);
    }
  });
});

describe("USER_SETTING_META — select 타입 필드는 options 를 보유한다", () => {
  test("displayTheme options 는 system/light/dark 3종", () => {
    const meta = USER_SETTING_META.displayTheme;
    expect(meta.type).toBe("select");
    if (meta.type === "select") {
      expect(meta.options.sort()).toEqual(["dark", "light", "system"]);
    }
  });

  test("모든 select 타입 필드는 options 가 최소 1개 이상이다", () => {
    for (const field of USER_SETTING_FIELDS) {
      const meta = USER_SETTING_META[field];
      if (meta.type === "select") {
        expect(meta.options.length).toBeGreaterThan(0);
      }
    }
  });
});
