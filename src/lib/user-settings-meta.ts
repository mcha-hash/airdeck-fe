// 사용자 설정(UserSetting) FE 측 카테고리·라벨·입력 타입 메타데이터.
// BE 가 strongly-typed 스키마로 전환됨에 따라 필드별 UI 정의를 여기에 집중 관리한다.
// 라벨·설명은 i18n 을 위해 { ko, en } 양방향으로 보관한다 (폼에서 useLanguage().t 로 렌더).

export type LangText = { ko: string; en: string };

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
    Display: { ko: "화면", en: "Display" },
    "Date & Time": { ko: "날짜·시간", en: "Date & Time" },
    Notifications: { ko: "알림", en: "Notifications" },
    Dashboard: { ko: "대시보드", en: "Dashboard" },
    List: { ko: "리스트", en: "List" },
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
    label: { ko: "테마", en: "Theme" },
    description: {
      ko: "화면 테마 (다크·라이트·시스템 설정)",
      en: "Screen theme (dark / light / system)",
    },
    type: "select",
    options: ["system", "light", "dark"],
  },
  dashboardFontSizePx: {
    category: "Display",
    label: { ko: "글자 크기", en: "Font Size" },
    description: {
      ko: "앱 전체 글자 크기 (여백·레이아웃은 그대로 유지)",
      en: "App-wide text size (spacing & layout unchanged)",
    },
    type: "number",
    min: 10,
    max: 24,
    step: 1,
    unit: "px",
  },

  // ===== Date & Time =====
  dateFormat: {
    category: "Date & Time",
    label: { ko: "날짜 형식", en: "Date Format" },
    description: { ko: "날짜 표시 형식", en: "Date display format" },
    type: "select",
    options: ["YYYY-MM-DD", "YYYY.MM.DD", "DD/MM/YYYY", "MM/DD/YYYY"],
  },
  timeFormat: {
    category: "Date & Time",
    label: { ko: "시간 형식", en: "Time Format" },
    description: {
      ko: "시간 표시 형식 (24시간·12시간)",
      en: "Time display format (24h / 12h)",
    },
    type: "select",
    options: ["HH:mm", "HH:mm:ss", "hh:mm a"],
  },
  timezone: {
    category: "Date & Time",
    label: { ko: "타임존", en: "Timezone" },
    description: { ko: "표시 타임존", en: "Display timezone" },
    type: "select",
    options: ["Asia/Seoul", "UTC", "Asia/Tokyo", "America/Los_Angeles"],
  },

  // ===== Notifications =====
  notificationsEmailEnabled: {
    category: "Notifications",
    label: { ko: "이메일 알림", en: "Email Notifications" },
    description: {
      ko: "이메일 알림 전체 수신 여부",
      en: "Master toggle for email notifications",
    },
    type: "boolean",
  },
  notificationsScheduleChanges: {
    category: "Notifications",
    label: { ko: "스케줄 변경", en: "Schedule Changes" },
    description: {
      ko: "운항 스케줄 변경 시 알림",
      en: "Notify on flight schedule changes",
    },
    type: "boolean",
  },
  notificationsWeatherAlerts: {
    category: "Notifications",
    label: { ko: "기상 경보", en: "Weather Alerts" },
    description: {
      ko: "기상 경보·특보 알림",
      en: "Weather warnings & alerts",
    },
    type: "boolean",
  },

  // ===== Dashboard =====
  dashboardDefaultFilter: {
    category: "Dashboard",
    label: { ko: "기본 필터", en: "Default Filter" },
    description: {
      ko: "대시보드 초기 필터 (예: all, today, week)",
      en: "Initial dashboard filter (e.g. all, today, week)",
    },
    type: "select",
    options: ["all", "today", "week", "month"],
  },
  dashboardLandingPage: {
    category: "Dashboard",
    label: { ko: "기본 페이지", en: "Landing Page" },
    description: {
      ko: "로그인 후 이동할 기본 페이지",
      en: "Default page after login",
    },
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
    label: { ko: "새로고침 간격", en: "Refresh Interval" },
    description: {
      ko: "대시보드 자동 새로고침 간격",
      en: "Dashboard auto-refresh interval",
    },
    type: "number",
    min: 0,
    max: 3600,
    step: 10,
    unit: "sec",
  },

  // ===== List =====
  listDefaultView: {
    category: "List",
    label: { ko: "기본 리스트 뷰", en: "Default List View" },
    description: { ko: "리스트 뷰 기본 모드", en: "Default list view mode" },
    type: "select",
    options: ["card", "grid"],
  },
  listPageSize: {
    category: "List",
    label: { ko: "페이지 크기", en: "Page Size" },
    description: { ko: "리스트 페이지당 항목 수", en: "Items per list page" },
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
  { px: 13, label: { ko: "작게", en: "Small" } },
  { px: 14, label: { ko: "보통", en: "Normal" } },
  { px: 16, label: { ko: "크게", en: "Large" } },
  { px: 18, label: { ko: "아주 크게", en: "Extra Large" } },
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
