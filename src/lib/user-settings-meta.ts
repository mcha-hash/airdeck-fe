// 사용자 설정(UserSetting) FE 측 카테고리·라벨·입력 타입 메타데이터.
// BE 가 strongly-typed 스키마로 전환됨에 따라 필드별 UI 정의를 여기에 집중 관리한다.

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

export type FieldMeta =
  | {
      category: UserSettingCategory;
      label: string;
      description?: string;
      type: "select";
      options: string[];
    }
  | {
      category: UserSettingCategory;
      label: string;
      description?: string;
      type: "boolean";
    }
  | {
      category: UserSettingCategory;
      label: string;
      description?: string;
      type: "number";
      min?: number;
      max?: number;
      step?: number;
      unit?: string;
    }
  | {
      category: UserSettingCategory;
      label: string;
      description?: string;
      type: "text";
    };

export const USER_SETTING_META: Record<UserSettingField, FieldMeta> = {
  // ===== Display =====
  displayTheme: {
    category: "Display",
    label: "Theme",
    description: "화면 테마 (다크·라이트·시스템 설정)",
    type: "select",
    options: ["system", "light", "dark"],
  },
  dashboardFontSizePx: {
    category: "Display",
    label: "Dashboard Font Size",
    description: "대시보드 기본 폰트 크기",
    type: "number",
    min: 10,
    max: 24,
    step: 1,
    unit: "px",
  },

  // ===== Date & Time =====
  dateFormat: {
    category: "Date & Time",
    label: "Date Format",
    description: "날짜 표시 형식",
    type: "select",
    options: ["YYYY-MM-DD", "YYYY.MM.DD", "DD/MM/YYYY", "MM/DD/YYYY"],
  },
  timeFormat: {
    category: "Date & Time",
    label: "Time Format",
    description: "시간 표시 형식 (24시간·12시간)",
    type: "select",
    options: ["HH:mm", "HH:mm:ss", "hh:mm a"],
  },
  timezone: {
    category: "Date & Time",
    label: "Timezone",
    description: "표시 타임존",
    type: "select",
    options: ["Asia/Seoul", "UTC", "Asia/Tokyo", "America/Los_Angeles"],
  },

  // ===== Notifications =====
  notificationsEmailEnabled: {
    category: "Notifications",
    label: "Email Notifications",
    description: "이메일 알림 전체 수신 여부",
    type: "boolean",
  },
  notificationsScheduleChanges: {
    category: "Notifications",
    label: "Schedule Changes",
    description: "운항 스케줄 변경 시 알림",
    type: "boolean",
  },
  notificationsWeatherAlerts: {
    category: "Notifications",
    label: "Weather Alerts",
    description: "기상 경보·특보 알림",
    type: "boolean",
  },

  // ===== Dashboard =====
  dashboardDefaultFilter: {
    category: "Dashboard",
    label: "Default Filter",
    description: "대시보드 초기 필터 (예: all, today, week)",
    type: "select",
    options: ["all", "today", "week", "month"],
  },
  dashboardLandingPage: {
    category: "Dashboard",
    label: "Landing Page",
    description: "로그인 후 이동할 기본 페이지",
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
    label: "Refresh Interval",
    description: "대시보드 자동 새로고침 간격",
    type: "number",
    min: 0,
    max: 3600,
    step: 10,
    unit: "sec",
  },

  // ===== List =====
  listDefaultView: {
    category: "List",
    label: "Default List View",
    description: "리스트 뷰 기본 모드",
    type: "select",
    options: ["card", "grid"],
  },
  listPageSize: {
    category: "List",
    label: "Page Size",
    description: "리스트 페이지당 항목 수",
    type: "number",
    min: 5,
    max: 200,
    step: 5,
    unit: "rows",
  },
};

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
