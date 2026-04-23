// 시스템 설정(FrontendSetting) 의 FE 측 카테고리·라벨·설명 메타데이터.
// BE 응답에 category/label/description 이 있으면 그것을 우선 사용하고,
// 없을 때 이 파일의 매핑으로 폴백한다. 신규 키는 여기에 추가하면 자동 그룹핑된다.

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

export interface SettingMeta {
  category: SettingCategory;
  label: string;
  description?: string;
  // 민감 정보(마스킹) — password input 으로 렌더
  sensitive?: boolean;
}

export const SETTING_META: Record<string, SettingMeta> = {
  // ===== Database =====
  dbHost: {
    category: "Database",
    label: "PostgreSQL Host",
    description: "PostgreSQL 호스트",
  },
  dbPort: {
    category: "Database",
    label: "PostgreSQL Port",
    description: "PostgreSQL 포트",
  },
  dbName: {
    category: "Database",
    label: "Database Name",
    description: "데이터베이스 이름",
  },
  dbUser: {
    category: "Database",
    label: "DB User",
    description: "DB 접속 사용자",
  },
  dbPassword: {
    category: "Database",
    label: "DB Password",
    description: "DB 접속 비밀번호",
    sensitive: true,
  },

  // ===== System / Infra =====
  serverPort: {
    category: "System",
    label: "Server Port",
    description: "백엔드 서버 포트",
  },
  sseHeartbeat: {
    category: "System",
    label: "SSE Heartbeat (초)",
    description: "SSE 하트비트 전송 간격 (초)",
  },
  sseMaxConnections: {
    category: "System",
    label: "SSE Max Connections",
    description: "SSE 동시 연결 최대 수",
  },
  sessionTimeoutMinutes: {
    category: "System",
    label: "Session Timeout (분)",
    description: "무활동 시 자동 만료까지의 시간",
  },
  redisHost: {
    category: "System",
    label: "Redis Host",
    description: "Redis 호스트 (캐시·세션 저장소)",
  },
  redisPort: {
    category: "System",
    label: "Redis Port",
    description: "Redis 포트",
  },
  mailHost: {
    category: "System",
    label: "Mail Host",
    description: "SMTP 메일 서버 호스트",
  },
  mailPort: {
    category: "System",
    label: "Mail Port",
    description: "SMTP 메일 서버 포트 (STARTTLS)",
  },

  // ===== Auth (Keycloak) =====
  authServerHost: {
    category: "Auth",
    label: "Auth Server Host",
    description: "Keycloak 서버 호스트",
  },
  authServerPort: {
    category: "Auth",
    label: "Auth Server Port",
    description: "Keycloak 서버 포트",
  },
  authRealm: {
    category: "Auth",
    label: "Realm",
    description: "Keycloak realm 이름",
  },
  authClientId: {
    category: "Auth",
    label: "Client ID",
    description: "Keycloak client ID (백엔드 식별자)",
  },
  authKcAdminUser: {
    category: "Auth",
    label: "Admin User",
    description: "Keycloak 관리자 계정",
  },
  authKcAdminPassword: {
    category: "Auth",
    label: "Admin Password",
    description: "Keycloak 관리자 비밀번호",
    sensitive: true,
  },

  // ===== General / 조직 기본값 =====
  companyName: {
    category: "General",
    label: "Company Name",
    description: "운영 회사명 (화면·문서 표기)",
  },
  companyCode: {
    category: "General",
    label: "Company Code",
    description: "운영 회사 코드 (내부 식별용)",
  },
  defaultTimezone: {
    category: "General",
    label: "Default Timezone",
    description: "조직 기본 타임존 — 사용자 설정 없을 때 fallback",
  },
  defaultDateFormat: {
    category: "General",
    label: "Default Date Format",
    description: "조직 기본 날짜 형식",
  },
  defaultTimeFormat: {
    category: "General",
    label: "Default Time Format",
    description: "조직 기본 시간 형식",
  },
  defaultPageSize: {
    category: "General",
    label: "Default Page Size",
    description: "조직 기본 페이지 사이즈",
  },

  // ===== Flight =====
  defaultPaxWeight: {
    category: "Flight",
    label: "Default Passenger Weight (kg)",
    description: "기본 탑승객 체중 — 중량 계산 시 기본값",
  },
  onTimeThreshold: {
    category: "Flight",
    label: "On-Time Threshold (분)",
    description: "정시 운항 판정 기준 — 이 시간 이내 도착 시 정시",
  },

  // ===== External / 항공기상·정보 캐시 =====
  metarCacheTtl: {
    category: "External",
    label: "METAR Cache TTL (분)",
    description: "METAR(정시 관측) 캐시 TTL",
  },
  tafCacheTtl: {
    category: "External",
    label: "TAF Cache TTL (분)",
    description: "TAF(공항 예보) 캐시 TTL",
  },
  notamCacheTtl: {
    category: "External",
    label: "NOTAM Cache TTL (분)",
    description: "NOTAM(항공 고시) 캐시 TTL",
  },

  // ===== Alert / 자격 만료 사전 알림 =====
  clearanceAlertDays: {
    category: "Alert",
    label: "Clearance Alert (일)",
    description: "운항 인가 만료 사전 알림 일수",
  },
  licenseAlertDays: {
    category: "Alert",
    label: "License Alert (일)",
    description: "조종사·정비사 자격증 만료 사전 알림 일수",
  },
  medicalAlertDays: {
    category: "Alert",
    label: "Medical Alert (일)",
    description: "항공 신체검사 만료 사전 알림 일수",
  },

  // ===== File =====
  maxSizeMb: {
    category: "File",
    label: "Max Upload Size (MB)",
    description: "최대 업로드 파일 크기",
  },
  allowedTypes: {
    category: "File",
    label: "Allowed File Types",
    description: "허용 파일 확장자 (CSV 형식)",
  },

  // ===== Operation Flags =====
  maintenanceMode: {
    category: "Operations",
    label: "Maintenance Mode",
    description: "유지보수 모드 — true 면 로그인 차단",
  },
  allowRegistration: {
    category: "Operations",
    label: "Allow Registration",
    description: "사용자 자가 등록 허용 여부",
  },
  notificationEmail: {
    category: "Operations",
    label: "Notification Email",
    description: "시스템 장애·점검 공지 수신 관리자 이메일",
  },
};

export function getSettingMeta(key: string | undefined): SettingMeta | null {
  if (!key) return null;
  return SETTING_META[key] ?? null;
}
