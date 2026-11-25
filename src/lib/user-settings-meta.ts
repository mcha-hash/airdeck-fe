import type { Msg } from "@/lib/i18n";
// 사용자 설정(UserSetting) FE 측 카테고리·라벨·입력 타입 메타데이터.
// BE 가 strongly-typed 스키마로 전환됨에 따라 필드별 UI 정의를 여기에 집중 관리한다.
// 라벨·설명은 i18n 을 위해 { ko, en } 양방향으로 보관한다 (폼에서 useLanguage().t 로 렌더).

export type LangText = Msg;

export type UserSettingField =
  | "displayTheme"
  | "dashboardFontSizePx"
  | "dateFormat"
  | "timeFormat"
  | "timezone"
  | "notificationsEmailEnabled"
  | "notificationsScheduleChanges"
  | "notificationsWeatherAlerts"
  | "dashboardDefaultFilter"
  | "dashboardLandingPage"
  | "dashboardRefreshIntervalSec"
  | "listDefaultView"
  | "listPageSize";

export type UserSettingCategory =
  | "Display"
  | "Date & Time"
  | "Notifications"
  | "Dashboard"
  | "List";

export const USER_SETTING_CATEGORY_ORDER: UserSettingCategory[] = [
  "Display",
  "Date & Time",
  "Notifications",
  "Dashboard",
  "List",
];

// 카테고리 표시 라벨 (좌측 패널·우측 헤더). 키(영어)는 testid/식별용으로 고정.
export const USER_SETTING_CATEGORY_LABELS: Record<UserSettingCategory, LangText> =
  {
    Display: { key: "lib.user-settings-meta.Display" },
    "Date & Time": { key: "lib.user-settings-meta.dateTime" },
    Notifications: { key: "lib.user-settings-meta.Notifications" },
    Dashboard: { key: "lib.user-settings-meta.Dashboard" },
    List: { key: "lib.user-settings-meta.List" },
  };

export type FieldMeta =
  | {
      category: UserSettingCategory;
      label: LangText;
      description?: LangText;
      type: "select";
      options: string[];
    }
  | {
      category: UserSettingCategory;
      label: LangText;
      description?: LangText;
      type: "boolean";
    }
  | {
      category: UserSettingCategory;
      label: LangText;
      description?: LangText;
      type: "number";
      min?: number;
      max?: number;
      step?: number;
      unit?: string;
    }
  | {
      category: UserSettingCategory;
      label: LangText;
      description?: LangText;
      type: "text";
    };

export const USER_SETTING_META: Record<UserSettingField, FieldMeta> = {
  // ===== Display =====
  displayTheme: {
    category: "Display",
    label: { key: "lib.user-settings-meta.label" },
    description: { key: "lib.user-settings-meta.description" },
    type: "select",
    options: ["system", "light", "dark"],
  },
  dashboardFontSizePx: {
    category: "Display",
    label: { key: "lib.user-settings-meta.label_2" },
    description: { key: "lib.user-settings-meta.description_2" },
    type: "number",
    min: 10,
    max: 24,
    step: 1,
    unit: "px",
  },

  // ===== Date & Time =====
  dateFormat: {
    category: "Date & Time",
    label: { key: "lib.user-settings-meta.label_3" },
    description: { key: "lib.user-settings-meta.description_3" },
    type: "select",
    options: ["YYYY-MM-DD", "YYYY.MM.DD", "DD/MM/YYYY", "MM/DD/YYYY"],
  },
  timeFormat: {
    category: "Date & Time",
    label: { key: "lib.user-settings-meta.label_4" },
    description: { key: "lib.user-settings-meta.description_4" },
    type: "select",
    options: ["HH:mm", "HH:mm:ss", "hh:mm a"],
  },
  timezone: {
    category: "Date & Time",
    label: { key: "lib.user-settings-meta.label_5" },
    description: { key: "lib.user-settings-meta.description_5" },
    type: "select",
    options: ["Asia/Seoul", "UTC", "Asia/Tokyo", "America/Los_Angeles"],
  },

  // ===== Notifications =====
  notificationsEmailEnabled: {
    category: "Notifications",
    label: { key: "lib.user-settings-meta.label_6" },
    description: { key: "lib.user-settings-meta.description_6" },
    type: "boolean",
  },
  notificationsScheduleChanges: {
    category: "Notifications",
    label: { key: "lib.user-settings-meta.label_7" },
    description: { key: "lib.user-settings-meta.description_7" },
    type: "boolean",
  },
  notificationsWeatherAlerts: {
    category: "Notifications",
    label: { key: "lib.user-settings-meta.label_8" },
    description: { key: "lib.user-settings-meta.description_8" },
    type: "boolean",
  },

  // ===== Dashboard =====
  dashboardDefaultFilter: {
    category: "Dashboard",
    label: { key: "lib.user-settings-meta.label_9" },
    description: { key: "lib.user-settings-meta.description_9" },
    type: "select",
    options: ["all", "today", "week", "month"],
  },
  dashboardLandingPage: {
    category: "Dashboard",
    label: { key: "lib.user-settings-meta.label_10" },
    description: { key: "lib.user-settings-meta.description_10" },
    type: "select",
    options: [
      "/dashboard",
      "/charter-reservation",
      "/schedule",
      "/crew-schedule",
    ],
  },
  dashboardRefreshIntervalSec: {
    category: "Dashboard",
    label: { key: "lib.user-settings-meta.label_11" },
    description: { key: "lib.user-settings-meta.description_11" },
    type: "number",
    min: 0,
    max: 3600,
    step: 10,
    unit: "sec",
  },

  // ===== List =====
  listDefaultView: {
    category: "List",
    label: { key: "lib.user-settings-meta.label_12" },
    description: { key: "lib.user-settings-meta.description_12" },
    type: "select",
    options: ["card", "grid"],
  },
  listPageSize: {
    category: "List",
    label: { key: "lib.user-settings-meta.label_13" },
    description: { key: "lib.user-settings-meta.description_13" },
    type: "number",
    min: 5,
    max: 200,
    step: 5,
    unit: "rows",
  },
};

// 글자 크기(dashboardFontSizePx) 프리셋 — 자유 px 입력 대신 프리셋으로 노출한다.
// px 값은 BE 가 그대로 저장하며, FontScaleApplier 가 14px 기준 비율(--font-scale)로 환산한다.
export const FONT_SIZE_PRESETS: { px: number; label: LangText }[] = [
  { px: 13, label: { key: "lib.user-settings-meta.label_14" } },
  { px: 14, label: { key: "lib.user-settings-meta.label_15" } },
  { px: 16, label: { key: "lib.user-settings-meta.label_16" } },
  { px: 18, label: { key: "lib.user-settings-meta.label_17" } },
];

// 타입 안전한 필드 목록
export const USER_SETTING_FIELDS: UserSettingField[] = Object.keys(
  USER_SETTING_META
) as UserSettingField[];

export function groupFieldsByCategory(): Record<
  UserSettingCategory,
  UserSettingField[]
> {
  const groups = {} as Record<UserSettingCategory, UserSettingField[]>;
  for (const cat of USER_SETTING_CATEGORY_ORDER) {
    groups[cat] = [];
  }
  for (const field of USER_SETTING_FIELDS) {
    const meta = USER_SETTING_META[field];
    groups[meta.category].push(field);
  }
  return groups;
}
