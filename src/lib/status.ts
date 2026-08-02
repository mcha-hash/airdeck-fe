import type { ElementType } from "react";
import {
  CheckCircle,
  Plane,
  Wrench,
  ShieldAlert,
  AlertTriangle,
  Archive,
} from "lucide-react";

// 한영 번역 맵 타입
type LangMap = { ko: string; en: string };

export interface StatusConfig {
  label: string | LangMap;
  color: string;
  icon?: ElementType;
}

// 중립·fallback·비활성 공용 색상 토큰
const FALLBACK_COLOR = "bg-muted text-muted-foreground border-muted";

export function getStatusConfig(
  map: Record<string, StatusConfig>,
  value: string | undefined
): StatusConfig {
  if (!value) return { label: "-", color: FALLBACK_COLOR };
  // 상수 키는 모두 UPPERCASE 로 관리하므로 BE 가 lowercase/TitleCase 로 내려도 대응
  const key = value.toUpperCase();
  return map[key] ?? { label: value, color: FALLBACK_COLOR };
}

export function getTimelineBarClass(
  map: Record<string, StatusConfig>,
  value: string | undefined
): { bg: string; border: string } {
  const config = getStatusConfig(map, value);
  // color 형식: "bg-X/10 text-Y border-Z/20"
  const parts = config.color.split(" ");
  const bg = parts.find((p) => p.startsWith("bg-")) ?? "bg-muted";
  const border = parts.find((p) => p.startsWith("border-")) ?? "border-muted";
  return { bg, border };
}

// Schedule: UPPERCASE 키 (사용처는 .toUpperCase() 로 정규화하여 조회)
export const SCHEDULE_STATUS: Record<string, StatusConfig> = {
  PENDING: {
    label: { ko: "대기", en: "PENDING" },
    // 경고·주의(대기/지연 임박)
    color: "bg-warning/10 text-warning border-warning/20",
  },
  PLANNED: {
    label: { ko: "계획", en: "PLANNED" },
    // 중립·계획
    color: "bg-muted text-muted-foreground border-muted",
  },
  CONFIRMED: {
    label: { ko: "확정", en: "CONFIRMED" },
    // 운항 확정 → info
    color: "bg-info/10 text-info border-info/20",
  },
  IN_FLIGHT: {
    label: { ko: "운항 중", en: "IN FLIGHT" },
    // 정상 운항 중
    color: "bg-success/10 text-success border-success/20",
  },
  FINISHED: {
    label: { ko: "완료", en: "FINISHED" },
    // 완료/FINISHED — 카테고리 purple 유지
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
  CANCELED: {
    label: { ko: "취소", en: "CANCELED" },
    // 취소·오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

// Fleet: UPPERCASE_SNAKE 키 + icon
export const FLEET_STATUS: Record<string, StatusConfig> = {
  AVAILABLE: {
    label: { ko: "가용", en: "AVAILABLE" },
    // 가용=정상
    color: "bg-success/10 text-success border-success/20",
    icon: CheckCircle,
  },
  IN_FLIGHT: {
    label: { ko: "운항 중", en: "IN FLIGHT" },
    // 항공기 상태 카테고리 — 파란색 유지
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
    icon: Plane,
  },
  MAINTENANCE: {
    label: { ko: "정비", en: "MAINTENANCE" },
    // 정비 카테고리 유형 분류 — 유지
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30",
    icon: Wrench,
  },
  GROUNDED: {
    label: { ko: "운항정지", en: "GROUNDED" },
    // 위험·운항정지
    color: "bg-destructive/10 text-destructive border-destructive/20",
    icon: ShieldAlert,
  },
  RETIRED: {
    label: { ko: "퇴역", en: "RETIRED" },
    // 비활성·종료
    color: "bg-muted text-muted-foreground border-muted",
    icon: Archive,
  },
};

// Reservation Status: UPPERCASE 키 — ERD v2.0.0 5단계 (style-guide §3 기준)
export const RESERVATION_STATUS: Record<string, StatusConfig> = {
  DRAFT: {
    label: { ko: "작성 중", en: "DRAFT" },
    // 중립·초안
    color: "bg-muted text-muted-foreground border-muted",
  },
  CONFIRMED: {
    label: { ko: "확정", en: "CONFIRMED" },
    // 확정=정상·성공
    color: "bg-success/10 text-success border-success/20",
  },
  EXECUTING: {
    label: { ko: "실행 중", en: "EXECUTING" },
    // 프로세스 진행 카테고리 — 파란색 유지
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  COMPLETED: {
    label: { ko: "완료", en: "COMPLETED" },
    // 완료 — 카테고리 purple 유지
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
  CANCELED: {
    label: { ko: "취소", en: "CANCELED" },
    // 취소·오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

// Reservation Purpose: UPPERCASE 키 — 기존 반투명 그대로 유지
export const RESERVATION_PURPOSE: Record<string, StatusConfig> = {
  VIP: {
    label: { ko: "VIP", en: "VIP" },
    color: "bg-lime-500/5 text-lime-600 border-lime-500/30 dark:bg-lime-500/15 dark:text-lime-400 dark:border-lime-500/30",
  },
  MEDICAL: {
    label: { ko: "의료", en: "MEDICAL" },
    color: "bg-pink-500/5 text-pink-600 border-pink-500/30 dark:bg-pink-500/15 dark:text-pink-400 dark:border-pink-500/30",
  },
  CARGO: {
    label: { ko: "화물", en: "CARGO" },
    color: "bg-amber-500/5 text-amber-600 border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30",
  },
  SURVEY: {
    label: { ko: "측량", en: "SURVEY" },
    color: "bg-green-500/5 text-green-600 border-green-500/30 dark:bg-green-500/15 dark:text-green-400 dark:border-green-500/30",
  },
  TRAINING: {
    label: { ko: "훈련", en: "TRAINING" },
    color: "bg-blue-500/5 text-blue-600 border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30",
  },
  CHARTER: {
    label: { ko: "전세", en: "CHARTER" },
    color: "bg-purple-500/5 text-purple-600 border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-400 dark:border-purple-500/30",
  },
  EMERGENCY: {
    label: { ko: "긴급", en: "EMERGENCY" },
    // 운항 목적 카테고리 분류 — 유지
    color: "bg-red-500/5 text-red-600 border-red-500/30 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30",
  },
};

// Passenger: UPPERCASE (ACTIVE/INACTIVE 는 색만으로 구분 — 아이콘 없이 status 배지 톤 통일)
export const PASSENGER_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    // 활성=정상
    color: "bg-success/10 text-success border-success/20",
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    // 비활성=중립
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// SchedulePassengerEntry.boardingStatus: 운항 직전 ~ 진행 중 탑승 상태 (5단계).
// BE OpenAPI 의 boardingStatus enum 과 일치 — BOOKED / CHECKED_IN / BOARDED / NO_SHOW / CANCELED.
export const PASSENGER_BOARDING_STATUS: Record<string, StatusConfig> = {
  BOOKED: {
    label: { ko: "예약", en: "BOOKED" },
    // 중립·대기
    color: "bg-muted text-muted-foreground border-muted",
  },
  CHECKED_IN: {
    label: { ko: "체크인", en: "CHECKED IN" },
    // 탑승 진행 단계 카테고리 — 파란색 유지
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  BOARDED: {
    label: { ko: "탑승", en: "BOARDED" },
    // 탑승 완료=정상
    color: "bg-success/10 text-success border-success/20",
  },
  NO_SHOW: {
    label: { ko: "미탑승", en: "NO SHOW" },
    // 미탑승=오류·위험
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
  CANCELED: {
    label: { ko: "취소", en: "CANCELED" },
    // 취소·중립
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// Heliport: UPPERCASE
export const HELIPORT_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    // 활성=정상
    color: "bg-success/10 text-success border-success/20",
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    // 비활성=중립
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// Crew: UPPERCASE (ACTIVE/INACTIVE 는 색만으로 구분 — 아이콘 없이 status 배지 톤 통일)
export const CREW_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    // 활성=정상
    color: "bg-success/10 text-success border-success/20",
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    // 비활성=중립
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// Company: UPPERCASE
export const COMPANY_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    // 활성=정상
    color: "bg-success/10 text-success border-success/20",
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    // 비활성=중립
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// Event log severity: UPPERCASE
export const EVENT_SEVERITY: Record<string, StatusConfig> = {
  INFO: {
    label: { ko: "정보", en: "INFO" },
    // 정보 의미
    color: "bg-info/10 text-info border-info/20",
  },
  WARNING: {
    label: { ko: "경고", en: "WARNING" },
    // 경고 의미
    color: "bg-warning/10 text-warning border-warning/20",
  },
  ERROR: {
    label: { ko: "오류", en: "ERROR" },
    // 오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
  CRITICAL: {
    label: { ko: "심각", en: "CRITICAL" },
    // 심각=오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
  DEBUG: {
    label: { ko: "디버그", en: "DEBUG" },
    // 중립·디버그
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// === 도메인 옵션 통합 (B부류) — 이전엔 각 컴포넌트 내부 const 로 분산되어 있던 것을 한곳에 모음. ===
// 색상: 분류성 항목(category/type/gender 등)은 neutral 또는 약한 톤, 상태성 항목(status/risk)은 의미 색.

// Company.category — BE enum 미확정 (자유 string). ComboboxHybrid 에서 자유 입력도 허용.
export const COMPANY_CATEGORY: Record<string, StatusConfig> = {
  CHARTER: {
    label: { ko: "전세", en: "Charter" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  MAINTENANCE: {
    label: { ko: "정비", en: "Maintenance" },
    color: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
  },
  FUEL: {
    label: { ko: "연료", en: "Fuel" },
    color: "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30",
  },
  GOVERNMENT: {
    label: { ko: "정부", en: "Government" },
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
  MEDICAL: {
    label: { ko: "의료", en: "Medical" },
    color: "bg-pink-500/10 text-pink-600 border-pink-500/20 dark:bg-pink-500/20 dark:text-pink-400 dark:border-pink-500/30",
  },
  OTHER: {
    label: { ko: "기타", en: "Other" },
    // 기타·fallback=중립
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// Aircraft.aircraftType — BE enum 미확정
export const AIRCRAFT_TYPE: Record<string, StatusConfig> = {
  HELICOPTER: {
    label: { ko: "헬리콥터", en: "Helicopter" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  FIXED_WING: {
    label: { ko: "고정익", en: "Fixed Wing" },
    // 항공기 유형 분류 — 카테고리 green 유지
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  UAV: {
    label: { ko: "무인기", en: "UAV" },
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
};

// Passenger.gender
// BE customer_passenger.gender 는 단일 문자 코드 "M" / "F" 자연키.
export const PASSENGER_GENDER: Record<string, StatusConfig> = {
  M: {
    label: { ko: "남성", en: "Male" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  F: {
    label: { ko: "여성", en: "Female" },
    color: "bg-pink-500/10 text-pink-600 border-pink-500/20 dark:bg-pink-500/20 dark:text-pink-400 dark:border-pink-500/30",
  },
};

// Passenger.internalExternal
export const PASSENGER_INTERNAL_EXTERNAL: Record<string, StatusConfig> = {
  INTERNAL: {
    label: { ko: "내부", en: "Internal" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  EXTERNAL: {
    label: { ko: "외부", en: "External" },
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
};

// Passenger.idType
export const PASSENGER_ID_TYPE: Record<string, StatusConfig> = {
  RRN: {
    label: { ko: "주민등록번호", en: "RRN" },
    // ID 유형 중립 분류
    color: "bg-muted text-muted-foreground border-muted",
  },
  PASSPORT: {
    label: { ko: "여권", en: "Passport" },
    color: "bg-muted text-muted-foreground border-muted",
  },
  DRIVER_LICENSE: {
    label: { ko: "운전면허", en: "Driver License" },
    color: "bg-muted text-muted-foreground border-muted",
  },
  OTHER: {
    label: { ko: "기타", en: "Other" },
    color: "bg-muted text-muted-foreground border-muted",
  },
};

// 승무원 역할 (crewRole / CrewAssignRequest.role) — C(기장)/F(부기장)/DISP(운항관리사).
// v0.104: 이전 PIC/SIC/MECHANIC 폐기. role 은 이 3종만 운영 (S/T/H/O 는 역할이 아니라 MISSION_TYPE).
export const CREW_ROLE: Record<string, StatusConfig> = {
  C: {
    label: { ko: "기장", en: "Captain" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  F: {
    label: { ko: "부기장", en: "First Officer" },
    // 역할 분류 — 카테고리 green 유지
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  DISP: {
    label: { ko: "운항관리사", en: "Dispatcher" },
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
};

// 승무원 임무 (mission / ScheduleCrewEntry.mission) — 7종 전체.
// crew_member.availableMission 은 이 코드들 중에서 선택, 배정 시 mission 은 해당 승무원 availableMission 으로 제한.
export const MISSION_TYPE: Record<string, StatusConfig> = {
  C: {
    label: { ko: "기장", en: "Captain" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  F: {
    label: { ko: "부기장", en: "First Officer" },
    // 역할 분류 — 카테고리 green 유지
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  S: {
    label: { ko: "학생", en: "Student" },
    color: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
  },
  T: {
    label: { ko: "교관", en: "Instructor" },
    color: "bg-violet-500/10 text-violet-600 border-violet-500/20 dark:bg-violet-500/20 dark:text-violet-400 dark:border-violet-500/30",
  },
  H: {
    label: { ko: "심사관", en: "Examiner" },
    // 역할 분류 — 카테고리 rose 유지
    color: "bg-rose-500/10 text-rose-600 border-rose-500/20 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30",
  },
  O: {
    label: { ko: "관찰자", en: "Observer" },
    // 역할 분류 — 카테고리 slate 유지
    color: "bg-slate-500/10 text-slate-600 border-slate-500/20 dark:bg-slate-500/20 dark:text-slate-400 dark:border-slate-500/30",
  },
  DISP: {
    label: { ko: "운항관리사", en: "Dispatcher" },
    color: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20 dark:bg-cyan-500/20 dark:text-cyan-400 dark:border-cyan-500/30",
  },
};

// BriefingSheet.riskLevel — BE enum 미확정 (sync 시점 추정값).
export const RISK_LEVEL: Record<string, StatusConfig> = {
  LOW: {
    label: { ko: "낮음", en: "Low" },
    // 낮음=정상·안전
    color: "bg-success/10 text-success border-success/20",
  },
  MEDIUM: {
    label: { ko: "보통", en: "Medium" },
    // 보통 위험=경고
    color: "bg-warning/10 text-warning border-warning/20",
  },
  HIGH: {
    label: { ko: "높음", en: "High" },
    // 높음 위험 — 카테고리 orange 유지
    color: "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:bg-orange-500/20 dark:text-orange-400 dark:border-orange-500/30",
  },
  CRITICAL: {
    label: { ko: "심각", en: "Critical" },
    // 심각=위험·오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

// MilitaryPermit.status — en 은 status 컨벤션(UPPERCASE), 만료=Warning 톤(amber, §3) 통일.
// ko 는 허가 도메인 어휘(유효/만료/취소) 유지 — 엔티티 활성/비활성과 다른 세트.
export const MILITARY_PERMIT_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "유효", en: "ACTIVE" },
    // 유효=정상
    color: "bg-success/10 text-success border-success/20",
  },
  EXPIRED: {
    label: { ko: "만료", en: "EXPIRED" },
    // 만료=경고
    color: "bg-warning/10 text-warning border-warning/20",
  },
  REVOKED: {
    label: { ko: "취소", en: "REVOKED" },
    // 취소=오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

// 문서 첨부 유무 — 기단 서류 탭처럼 "무엇이 있고 무엇이 빠졌는지" 를 나열할 때 쓴다.
// 만료(amber)가 아니라 단순 존재 유무라 없음은 중립 톤. 아이콘 없음(활성/비활성 계열 관례).
export const DOCUMENT_ATTACHMENT_STATUS: Record<string, StatusConfig> = {
  ATTACHED: {
    label: { ko: "첨부", en: "ATTACHED" },
    color: "bg-success/10 text-success border-success/20",
  },
  MISSING: {
    label: { ko: "없음", en: "MISSING" },
    color: FALLBACK_COLOR,
  },
};

// AipSourceHealthResponse.status — 외부 수집원(KMA/NOAA) 헬스. en 은 status 컨벤션(UPPERCASE).
// UNKNOWN 은 장애가 아니라 "기동 후 아직 시도 기록 없음" 이라 중립 톤을 쓴다.
export const AIP_SOURCE_STATUS: Record<string, StatusConfig> = {
  UP: {
    label: { ko: "정상", en: "UP" },
    color: "bg-success/10 text-success border-success/20",
  },
  DOWN: {
    label: { ko: "장애", en: "DOWN" },
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
  UNKNOWN: {
    label: { ko: "미확인", en: "UNKNOWN" },
    color: FALLBACK_COLOR,
  },
};

// OpsClearance.status — BE swagger OpsClearanceRequest.status enum: ACTIVE | EXPIRED | SUSPENDED
// OpsClearanceResponse.status 는 string 자유형식 (example: APPROVED). fallback 은 getStatusConfig 가 처리.
export const OPS_CLEARANCE_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "유효", en: "ACTIVE" },
    // 유효=정상
    color: "bg-success/10 text-success border-success/20",
  },
  EXPIRED: {
    label: { ko: "만료", en: "EXPIRED" },
    // 만료=경고
    color: "bg-warning/10 text-warning border-warning/20",
  },
  SUSPENDED: {
    label: { ko: "정지", en: "SUSPENDED" },
    // 정지=위험·오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

// Cabin zone(객실 존) — 승객 탑승 스테이션 FWD/MID/AFT. W&B CG 계산용. 분류성 항목이라 약한 톤.
// 타입·집계는 src/lib/cabin-zone.ts. BE cabinZone 필드는 docs/wb-cabin-zone-be-fields.md (미반영).
// 존 코드(FWD/MID/AFT)는 항공 표준 약어라 양 언어 동일 표기(PAX 약어와 같은 정책).
export const CABIN_ZONE: Record<string, StatusConfig> = {
  FWD: {
    label: { ko: "FWD", en: "FWD" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  MID: {
    label: { ko: "MID", en: "MID" },
    color: "bg-teal-500/10 text-teal-600 border-teal-500/20 dark:bg-teal-500/20 dark:text-teal-400 dark:border-teal-500/30",
  },
  AFT: {
    label: { ko: "AFT", en: "AFT" },
    color: "bg-violet-500/10 text-violet-600 border-violet-500/20 dark:bg-violet-500/20 dark:text-violet-400 dark:border-violet-500/30",
  },
};

// Crew currency(자격유지) 신호등 — FE 파생 상태(met·currentUntil 원자료 → VALID/WARNING/EXPIRED).
// 면허·신검 만료 D-N 패턴과 동일 색계. 파생 로직은 src/lib/crew-currency.ts.
export const CURRENCY_STATUS: Record<string, StatusConfig> = {
  VALID: {
    label: { ko: "정상", en: "Current" },
    // 정상=성공
    color: "bg-success/10 text-success border-success/20",
    icon: CheckCircle,
  },
  WARNING: {
    label: { ko: "임박", en: "Expiring" },
    // 임박=경고
    color: "bg-warning/10 text-warning border-warning/20",
    icon: AlertTriangle,
  },
  EXPIRED: {
    label: { ko: "만료", en: "Expired" },
    // 만료=오류
    color: "bg-destructive/10 text-destructive border-destructive/20",
    icon: ShieldAlert,
  },
};

// LangMap | string 라벨을 현재 언어 텍스트로 풀어주는 헬퍼. SelectItem 등 raw 텍스트 필요 시 사용.
// (t 는 useLanguage().t — 컴포넌트에서 직접 전달)
type LangMap_ = { ko: string; en: string };
export function statusLabel(
  t: (m: LangMap_) => string,
  label: string | LangMap_,
): string {
  return typeof label === "string" ? label : t(label);
}

// TransactionLog.action — HTTP method 기반 (POST/PUT/PATCH/DELETE)
export const TRANSACTION_ACTION: Record<string, StatusConfig> = {
  POST: {
    label: { ko: "생성", en: "POST" },
    // 생성=성공·diff추가
    color: "bg-success/10 text-success border-success/20",
  },
  PUT: {
    label: { ko: "전체수정", en: "PUT" },
    // HTTP method 카테고리 — 파란색 유지
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  PATCH: {
    label: { ko: "부분수정", en: "PATCH" },
    // HTTP method 카테고리 — amber 유지
    color: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
  },
  DELETE: {
    label: { ko: "삭제", en: "DELETE" },
    // 삭제=오류·diff제거
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};
