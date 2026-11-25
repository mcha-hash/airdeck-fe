import type { Msg } from "@/lib/i18n";
// 시스템 설정(FrontendSetting) 의 FE 측 카테고리·라벨·설명 메타데이터.
// BE 응답에 category/label/description 이 있으면 그것을 우선 사용하고,
// 없을 때 이 파일의 매핑으로 폴백한다. 신규 키는 여기에 추가하면 자동 그룹핑된다.

// 한/영 라벨 맵 — useLanguage() 의 t() 로 그대로 전달 가능한 형태.
export type LangMap = Msg;

export type SettingCategory =
  | "Database"
  | "System"
  | "Auth"
  | "General"
  | "Flight"
  | "External"
  | "Alert"
  | "File"
  | "Operations"
  | "Other";

// 좌측 패널 표시 순서 (알파벳이 아닌 도메인 의미 순)
export const SETTING_CATEGORY_ORDER: SettingCategory[] = [
  "General",
  "Operations",
  "Flight",
  "Alert",
  "System",
  "Database",
  "Auth",
  "External",
  "File",
  "Other",
];

// 카테고리 표시 라벨(한/영). BE 는 category 를 대문자 snake(AUTH/DATABASE 등) 로 내려주므로
// 조회 시 대문자로 정규화해 비교한다 (resolveCategoryLabel 참조).
export const SETTING_CATEGORY_LABEL: Record<SettingCategory, LangMap> = {
  General: { key: "lib.system-settings-meta.General" },
  Operations: { key: "lib.system-settings-meta.Operations" },
  Flight: { key: "lib.system-settings-meta.Flight" },
  Alert: { key: "lib.system-settings-meta.Alert" },
  System: { key: "lib.system-settings-meta.System" },
  Database: { key: "lib.system-settings-meta.Database" },
  Auth: { key: "lib.system-settings-meta.Auth" },
  External: { key: "lib.system-settings-meta.External" },
  File: { key: "lib.system-settings-meta.File" },
  Other: { key: "lib.system-settings-meta.Other" },
};

export interface SettingMeta {
  category: SettingCategory;
  label: LangMap;
  description?: Msg;
  // 민감 정보(마스킹) — password input 으로 렌더
  sensitive?: boolean;
}

export const SETTING_META: Record<string, SettingMeta> = {
  // ===== Database =====
  dbHost: {
    category: "Database",
    label: { key: "lib.system-settings-meta.label" },
    description: { key: "lib.system-settings-meta.dbHostDescription" },
  },
  dbPort: {
    category: "Database",
    label: { key: "lib.system-settings-meta.label_2" },
    description: { key: "lib.system-settings-meta.dbPortDescription" },
  },
  dbName: {
    category: "Database",
    label: { key: "lib.system-settings-meta.label_3" },
    description: { key: "lib.system-settings-meta.dbNameDescription" },
  },
  dbUser: {
    category: "Database",
    label: { key: "lib.system-settings-meta.label_4" },
    description: { key: "lib.system-settings-meta.dbUserDescription" },
  },
  dbPassword: {
    category: "Database",
    label: { key: "lib.system-settings-meta.label_5" },
    description: { key: "lib.system-settings-meta.dbPasswordDescription" },
    sensitive: true,
  },

  // ===== System / Infra =====
  serverPort: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_6" },
    description: { key: "lib.system-settings-meta.serverPortDescription" },
  },
  sseHeartbeat: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_7" },
    description: { key: "lib.system-settings-meta.sseHeartbeatDescription" },
  },
  sseMaxConnections: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_8" },
    description: { key: "lib.system-settings-meta.sseMaxConnectionsDescription" },
  },
  sessionTimeoutMinutes: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_9" },
    description: { key: "lib.system-settings-meta.sessionTimeoutMinutesDescription" },
  },
  redisHost: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_10" },
    description: { key: "lib.system-settings-meta.redisHostDescription" },
  },
  redisPort: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_11" },
    description: { key: "lib.system-settings-meta.redisPortDescription" },
  },
  mailHost: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_12" },
    description: { key: "lib.system-settings-meta.mailHostDescription" },
  },
  mailPort: {
    category: "System",
    label: { key: "lib.system-settings-meta.label_13" },
    description: { key: "lib.system-settings-meta.mailPortDescription" },
  },

  // ===== Auth (Keycloak) =====
  authServerHost: {
    category: "Auth",
    label: { key: "lib.system-settings-meta.label_14" },
    description: { key: "lib.system-settings-meta.authServerHostDescription" },
  },
  authServerPort: {
    category: "Auth",
    label: { key: "lib.system-settings-meta.label_15" },
    description: { key: "lib.system-settings-meta.authServerPortDescription" },
  },
  authRealm: {
    category: "Auth",
    label: { key: "lib.system-settings-meta.label_16" },
    description: { key: "lib.system-settings-meta.authRealmDescription" },
  },
  authClientId: {
    category: "Auth",
    label: { key: "lib.system-settings-meta.label_17" },
    description: { key: "lib.system-settings-meta.authClientIdDescription" },
  },
  authKcAdminUser: {
    category: "Auth",
    label: { key: "lib.system-settings-meta.label_18" },
    description: { key: "lib.system-settings-meta.authKcAdminUserDescription" },
  },
  authKcAdminPassword: {
    category: "Auth",
    label: { key: "lib.system-settings-meta.label_19" },
    description: { key: "lib.system-settings-meta.authKcAdminPasswordDescription" },
    sensitive: true,
  },

  // ===== General / 조직 기본값 =====
  companyName: {
    category: "General",
    label: { key: "lib.system-settings-meta.label_20" },
    description: { key: "lib.system-settings-meta.companyNameDescription" },
  },
  companyCode: {
    category: "General",
    label: { key: "lib.system-settings-meta.label_21" },
    description: { key: "lib.system-settings-meta.companyCodeDescription" },
  },
  defaultTimezone: {
    category: "General",
    label: { key: "lib.system-settings-meta.label_22" },
    description: { key: "lib.system-settings-meta.defaultTimezoneDescription" },
  },
  defaultDateFormat: {
    category: "General",
    label: { key: "lib.system-settings-meta.label_23" },
    description: { key: "lib.system-settings-meta.defaultDateFormatDescription" },
  },
  defaultTimeFormat: {
    category: "General",
    label: { key: "lib.system-settings-meta.label_24" },
    description: { key: "lib.system-settings-meta.defaultTimeFormatDescription" },
  },
  defaultPageSize: {
    category: "General",
    label: { key: "lib.system-settings-meta.label_25" },
    description: { key: "lib.system-settings-meta.defaultPageSizeDescription" },
  },

  // ===== Flight =====
  defaultPaxWeight: {
    category: "Flight",
    label: { key: "lib.system-settings-meta.label_26" },
    description: { key: "lib.system-settings-meta.defaultPaxWeightDescription" },
  },
  onTimeThreshold: {
    category: "Flight",
    label: { key: "lib.system-settings-meta.label_27" },
    description: { key: "lib.system-settings-meta.onTimeThresholdDescription" },
  },

  // ===== External / 항공기상·정보 캐시 =====
  metarCacheTtl: {
    category: "External",
    label: { key: "lib.system-settings-meta.label_28" },
    description: { key: "lib.system-settings-meta.metarCacheTtlDescription" },
  },
  tafCacheTtl: {
    category: "External",
    label: { key: "lib.system-settings-meta.label_29" },
    description: { key: "lib.system-settings-meta.tafCacheTtlDescription" },
  },
  notamCacheTtl: {
    category: "External",
    label: { key: "lib.system-settings-meta.label_30" },
    description: { key: "lib.system-settings-meta.notamCacheTtlDescription" },
  },

  // ===== Alert / 자격 만료 사전 알림 =====
  clearanceAlertDays: {
    category: "Alert",
    label: { key: "lib.system-settings-meta.label_31" },
    description: { key: "lib.system-settings-meta.clearanceAlertDaysDescription" },
  },
  licenseAlertDays: {
    category: "Alert",
    label: { key: "lib.system-settings-meta.label_32" },
    description: { key: "lib.system-settings-meta.licenseAlertDaysDescription" },
  },
  medicalAlertDays: {
    category: "Alert",
    label: { key: "lib.system-settings-meta.label_33" },
    description: { key: "lib.system-settings-meta.medicalAlertDaysDescription" },
  },

  // ===== File =====
  maxSizeMb: {
    category: "File",
    label: { key: "lib.system-settings-meta.label_34" },
    description: { key: "lib.system-settings-meta.maxSizeMbDescription" },
  },
  allowedTypes: {
    category: "File",
    label: { key: "lib.system-settings-meta.label_35" },
    description: { key: "lib.system-settings-meta.allowedTypesDescription" },
  },

  // ===== Operation Flags =====
  maintenanceMode: {
    category: "Operations",
    label: { key: "lib.system-settings-meta.label_36" },
    description: { key: "lib.system-settings-meta.maintenanceModeDescription" },
  },
  allowRegistration: {
    category: "Operations",
    label: { key: "lib.system-settings-meta.label_37" },
    description: { key: "lib.system-settings-meta.allowRegistrationDescription" },
  },
  notificationEmail: {
    category: "Operations",
    label: { key: "lib.system-settings-meta.label_38" },
    description: { key: "lib.system-settings-meta.notificationEmailDescription" },
  },
};

// BE settingKey 는 snake_case(예: auth_server_host) 로 내려오지만
// SETTING_META 는 camelCase(authServerHost) 로 등록되어 있다.
// 직접 일치하지 않으면 snake_case → camelCase 로 정규화해 재조회한다.
function toCamelCase(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

export function getSettingMeta(key: string | undefined): SettingMeta | null {
  if (!key) return null;
  if (SETTING_META[key]) return SETTING_META[key];
  const camelKey = toCamelCase(key);
  return SETTING_META[camelKey] ?? null;
}
