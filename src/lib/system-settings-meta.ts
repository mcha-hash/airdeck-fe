// 시스템 설정(FrontendSetting) 의 FE 측 카테고리·라벨·설명 메타데이터.
// BE 응답에 category/label/description 이 있으면 그것을 우선 사용하고,
// 없을 때 이 파일의 매핑으로 폴백한다. 신규 키는 여기에 추가하면 자동 그룹핑된다.

// 한/영 라벨 맵 — useLanguage() 의 t() 로 그대로 전달 가능한 형태.
export interface LangMap {
  ko: string;
  en: string;
}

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
  General: { ko: "일반", en: "General" },
  Operations: { ko: "운영", en: "Operations" },
  Flight: { ko: "운항", en: "Flight" },
  Alert: { ko: "알림", en: "Alert" },
  System: { ko: "시스템", en: "System" },
  Database: { ko: "데이터베이스", en: "Database" },
  Auth: { ko: "인증", en: "Auth" },
  External: { ko: "외부 연동", en: "External" },
  File: { ko: "파일", en: "File" },
  Other: { ko: "기타", en: "Other" },
};

export interface SettingMeta {
  category: SettingCategory;
  label: LangMap;
  description?: string;
  // 민감 정보(마스킹) — password input 으로 렌더
  sensitive?: boolean;
}

export const SETTING_META: Record<string, SettingMeta> = {
  // ===== Database =====
  dbHost: {
    category: "Database",
    label: { ko: "PostgreSQL 호스트", en: "PostgreSQL Host" },
    description: "PostgreSQL 호스트",
  },
  dbPort: {
    category: "Database",
    label: { ko: "PostgreSQL 포트", en: "PostgreSQL Port" },
    description: "PostgreSQL 포트",
  },
  dbName: {
    category: "Database",
    label: { ko: "데이터베이스 이름", en: "Database Name" },
    description: "데이터베이스 이름",
  },
  dbUser: {
    category: "Database",
    label: { ko: "DB 사용자", en: "DB User" },
    description: "DB 접속 사용자",
  },
  dbPassword: {
    category: "Database",
    label: { ko: "DB 비밀번호", en: "DB Password" },
    description: "DB 접속 비밀번호",
    sensitive: true,
  },

  // ===== System / Infra =====
  serverPort: {
    category: "System",
    label: { ko: "서버 포트", en: "Server Port" },
    description: "백엔드 서버 포트",
  },
  sseHeartbeat: {
    category: "System",
    label: { ko: "SSE 하트비트(초)", en: "SSE Heartbeat (sec)" },
    description: "SSE 하트비트 전송 간격 (초)",
  },
  sseMaxConnections: {
    category: "System",
    label: { ko: "SSE 최대 연결 수", en: "SSE Max Connections" },
    description: "SSE 동시 연결 최대 수",
  },
  sessionTimeoutMinutes: {
    category: "System",
    label: { ko: "세션 타임아웃(분)", en: "Session Timeout (min)" },
    description: "무활동 시 자동 만료까지의 시간",
  },
  redisHost: {
    category: "System",
    label: { ko: "Redis 호스트", en: "Redis Host" },
    description: "Redis 호스트 (캐시·세션 저장소)",
  },
  redisPort: {
    category: "System",
    label: { ko: "Redis 포트", en: "Redis Port" },
    description: "Redis 포트",
  },
  mailHost: {
    category: "System",
    label: { ko: "메일 서버 호스트", en: "Mail Host" },
    description: "SMTP 메일 서버 호스트",
  },
  mailPort: {
    category: "System",
    label: { ko: "메일 서버 포트", en: "Mail Port" },
    description: "SMTP 메일 서버 포트 (STARTTLS)",
  },

  // ===== Auth (Keycloak) =====
  authServerHost: {
    category: "Auth",
    label: { ko: "인증 서버 호스트", en: "Auth Server Host" },
    description: "Keycloak 서버 호스트",
  },
  authServerPort: {
    category: "Auth",
    label: { ko: "인증 서버 포트", en: "Auth Server Port" },
    description: "Keycloak 서버 포트",
  },
  authRealm: {
    category: "Auth",
    label: { ko: "Realm", en: "Realm" },
    description: "Keycloak realm 이름",
  },
  authClientId: {
    category: "Auth",
    label: { ko: "클라이언트 ID", en: "Client ID" },
    description: "Keycloak client ID (백엔드 식별자)",
  },
  authKcAdminUser: {
    category: "Auth",
    label: { ko: "관리자 계정", en: "Admin User" },
    description: "Keycloak 관리자 계정",
  },
  authKcAdminPassword: {
    category: "Auth",
    label: { ko: "관리자 비밀번호", en: "Admin Password" },
    description: "Keycloak 관리자 비밀번호",
    sensitive: true,
  },

  // ===== General / 조직 기본값 =====
  companyName: {
    category: "General",
    label: { ko: "회사명", en: "Company Name" },
    description: "운영 회사명 (화면·문서 표기)",
  },
  companyCode: {
    category: "General",
    label: { ko: "회사 코드", en: "Company Code" },
    description: "운영 회사 코드 (내부 식별용)",
  },
  defaultTimezone: {
    category: "General",
    label: { ko: "기본 타임존", en: "Default Timezone" },
    description: "조직 기본 타임존 — 사용자 설정 없을 때 fallback",
  },
  defaultDateFormat: {
    category: "General",
    label: { ko: "기본 날짜 형식", en: "Default Date Format" },
    description: "조직 기본 날짜 형식",
  },
  defaultTimeFormat: {
    category: "General",
    label: { ko: "기본 시간 형식", en: "Default Time Format" },
    description: "조직 기본 시간 형식",
  },
  defaultPageSize: {
    category: "General",
    label: { ko: "기본 페이지 크기", en: "Default Page Size" },
    description: "조직 기본 페이지 사이즈",
  },

  // ===== Flight =====
  defaultPaxWeight: {
    category: "Flight",
    label: { ko: "기본 승객 체중(kg)", en: "Default Passenger Weight (kg)" },
    description: "기본 탑승객 체중 — 중량 계산 시 기본값",
  },
  onTimeThreshold: {
    category: "Flight",
    label: { ko: "정시 판정 기준(분)", en: "On-Time Threshold (min)" },
    description: "정시 운항 판정 기준 — 이 시간 이내 도착 시 정시",
  },

  // ===== External / 항공기상·정보 캐시 =====
  metarCacheTtl: {
    category: "External",
    label: { ko: "METAR 캐시 TTL(분)", en: "METAR Cache TTL (min)" },
    description: "METAR(정시 관측) 캐시 TTL",
  },
  tafCacheTtl: {
    category: "External",
    label: { ko: "TAF 캐시 TTL(분)", en: "TAF Cache TTL (min)" },
    description: "TAF(공항 예보) 캐시 TTL",
  },
  notamCacheTtl: {
    category: "External",
    label: { ko: "NOTAM 캐시 TTL(분)", en: "NOTAM Cache TTL (min)" },
    description: "NOTAM(항공 고시) 캐시 TTL",
  },

  // ===== Alert / 자격 만료 사전 알림 =====
  clearanceAlertDays: {
    category: "Alert",
    label: { ko: "운항 인가 만료 알림(일)", en: "Clearance Alert (days)" },
    description: "운항 인가 만료 사전 알림 일수",
  },
  licenseAlertDays: {
    category: "Alert",
    label: { ko: "자격증 만료 알림(일)", en: "License Alert (days)" },
    description: "조종사·정비사 자격증 만료 사전 알림 일수",
  },
  medicalAlertDays: {
    category: "Alert",
    label: { ko: "신체검사 만료 알림(일)", en: "Medical Alert (days)" },
    description: "항공 신체검사 만료 사전 알림 일수",
  },

  // ===== File =====
  maxSizeMb: {
    category: "File",
    label: { ko: "최대 업로드 크기(MB)", en: "Max Upload Size (MB)" },
    description: "최대 업로드 파일 크기",
  },
  allowedTypes: {
    category: "File",
    label: { ko: "허용 파일 형식", en: "Allowed File Types" },
    description: "허용 파일 확장자 (CSV 형식)",
  },

  // ===== Operation Flags =====
  maintenanceMode: {
    category: "Operations",
    label: { ko: "유지보수 모드", en: "Maintenance Mode" },
    description: "유지보수 모드 — true 면 로그인 차단",
  },
  allowRegistration: {
    category: "Operations",
    label: { ko: "사용자 자가 등록 허용", en: "Allow Registration" },
    description: "사용자 자가 등록 허용 여부",
  },
  notificationEmail: {
    category: "Operations",
    label: { ko: "알림 이메일", en: "Notification Email" },
    description: "시스템 장애·점검 공지 수신 관리자 이메일",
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
