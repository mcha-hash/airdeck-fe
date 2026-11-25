import {
  SETTING_META,
  SETTING_CATEGORY_ORDER,
  getSettingMeta,
} from "../system-settings-meta";
import { translate } from "@/lib/i18n";

describe("getSettingMeta — 키 → 메타 조회", () => {
  test("존재하는 키는 category/label 을 반환한다", () => {
    expect(getSettingMeta("dbHost")).toEqual({
      category: "Database",
      label: { key: "lib.system-settings-meta.label" },
      description: { key: "lib.system-settings-meta.dbHostDescription" },
    });
  });

  // BE settingKey 는 snake_case(auth_server_host) 로 내려오지만 SETTING_META 는
  // camelCase(authServerHost) 로 등록되어 있다. getSettingMeta 가 정규화해 조회해야 한다.
  test("snake_case BE 키도 camelCase 메타로 정규화되어 조회된다", () => {
    expect(getSettingMeta("auth_server_host")).toEqual(SETTING_META.authServerHost);
    expect(getSettingMeta("max_size_mb")).toEqual(SETTING_META.maxSizeMb);
  });

  test("존재하지 않는 키는 null", () => {
    expect(getSettingMeta("unknownKey")).toBeNull();
  });

  test("undefined 키는 null", () => {
    expect(getSettingMeta(undefined)).toBeNull();
  });

  test("빈 문자열 키는 null (falsy 가드)", () => {
    expect(getSettingMeta("")).toBeNull();
  });

  test("민감 정보(비밀번호) 키는 sensitive:true", () => {
    expect(getSettingMeta("dbPassword")?.sensitive).toBe(true);
    expect(getSettingMeta("authKcAdminPassword")?.sensitive).toBe(true);
  });

  test("비민감 키는 sensitive 가 설정되지 않는다", () => {
    expect(getSettingMeta("dbHost")?.sensitive).toBeUndefined();
  });
});

describe("SETTING_META / SETTING_CATEGORY_ORDER — 데이터 정합성", () => {
  test("SETTING_META 에 사용된 모든 category 는 SETTING_CATEGORY_ORDER 에 등록되어 있다", () => {
    // 등록 누락 시 좌측 패널에서 해당 카테고리가 렌더되지 않는 실사용 버그로 직결된다.
    const usedCategories = new Set(Object.values(SETTING_META).map((m) => m.category));
    for (const cat of usedCategories) {
      expect(SETTING_CATEGORY_ORDER).toContain(cat);
    }
  });

  test("SETTING_CATEGORY_ORDER 에는 중복 항목이 없다", () => {
    expect(new Set(SETTING_CATEGORY_ORDER).size).toBe(SETTING_CATEGORY_ORDER.length);
  });

  test("모든 설정 항목은 비어 있지 않은 한/영 label 을 가진다", () => {
    for (const meta of Object.values(SETTING_META)) {
      expect(translate("ko", meta.label).length).toBeGreaterThan(0);
      expect(translate("en", meta.label).length).toBeGreaterThan(0);
    }
  });
});
