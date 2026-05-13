import type { ElementType } from "react";
import { CheckCircle, Plane, Wrench, ShieldAlert, Ban } from "lucide-react";

// 한영 번역 맵 타입
type LangMap = { ko: string; en: string };

export interface StatusConfig {
  label: string | LangMap;
  color: string;
  icon?: ElementType;
}

const FALLBACK_COLOR = "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30";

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
  const bg = parts.find((p) => p.startsWith("bg-")) ?? "bg-gray-500/10";
  const border = parts.find((p) => p.startsWith("border-")) ?? "border-gray-500/20";
  return { bg, border };
}

// Schedule: UPPERCASE 키 (사용처는 .toUpperCase() 로 정규화하여 조회)
export const SCHEDULE_STATUS: Record<string, StatusConfig> = {
  PENDING: {
    label: { ko: "대기", en: "PENDING" },
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30",
  },
  PLANNED: {
    label: { ko: "계획", en: "PLANNED" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
  CONFIRMED: {
    label: { ko: "확정", en: "CONFIRMED" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  IN_FLIGHT: {
    label: { ko: "운항 중", en: "IN FLIGHT" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  FINISHED: {
    label: { ko: "완료", en: "FINISHED" },
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
  CANCELED: {
    label: { ko: "취소", en: "CANCELED" },
    color: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
  },
};

// Fleet: UPPERCASE_SNAKE 키 + icon
export const FLEET_STATUS: Record<string, StatusConfig> = {
  AVAILABLE: {
    label: { ko: "가용", en: "AVAILABLE" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
    icon: CheckCircle,
  },
  IN_FLIGHT: {
    label: { ko: "운항 중", en: "IN FLIGHT" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
    icon: Plane,
  },
  MAINTENANCE: {
    label: { ko: "정비", en: "MAINTENANCE" },
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30",
    icon: Wrench,
  },
  GROUNDED: {
    label: { ko: "운항정지", en: "GROUNDED" },
    color: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
    icon: ShieldAlert,
  },
};

// Reservation Status: UPPERCASE 키 — ERD v2.0.0 5단계 (style-guide §3 기준)
export const RESERVATION_STATUS: Record<string, StatusConfig> = {
  DRAFT: {
    label: { ko: "작성 중", en: "DRAFT" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
  CONFIRMED: {
    label: { ko: "확정", en: "CONFIRMED" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  EXECUTING: {
    label: { ko: "실행 중", en: "EXECUTING" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  COMPLETED: {
    label: { ko: "완료", en: "COMPLETED" },
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30",
  },
  CANCELED: {
    label: { ko: "취소", en: "CANCELED" },
    color: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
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
    color: "bg-red-500/5 text-red-600 border-red-500/30 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30",
  },
};

// Passenger: UPPERCASE + icon
export const PASSENGER_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
    icon: CheckCircle,
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
    icon: Ban,
  },
};

// SchedulePassengerEntry.boardingStatus: 운항 직전 ~ 진행 중 탑승 상태 (5단계).
// BE OpenAPI 의 boardingStatus enum 과 일치 — BOOKED / CHECKED_IN / BOARDED / NO_SHOW / CANCELED.
export const PASSENGER_BOARDING_STATUS: Record<string, StatusConfig> = {
  BOOKED: {
    label: { ko: "예약", en: "BOOKED" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
  CHECKED_IN: {
    label: { ko: "체크인", en: "CHECKED IN" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  BOARDED: {
    label: { ko: "탑승", en: "BOARDED" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  NO_SHOW: {
    label: { ko: "미탑승", en: "NO SHOW" },
    color: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
  },
  CANCELED: {
    label: { ko: "취소", en: "CANCELED" },
    color: "bg-gray-500/10 text-gray-500 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
};

// Heliport: UPPERCASE
export const HELIPORT_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
};

// Crew: UPPERCASE + icon
export const CREW_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
    icon: CheckCircle,
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
    icon: Ban,
  },
};

// Company: UPPERCASE
export const COMPANY_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    color: "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30",
  },
  INACTIVE: {
    label: { ko: "비활성", en: "INACTIVE" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
};

// Event log severity: UPPERCASE
export const EVENT_SEVERITY: Record<string, StatusConfig> = {
  INFO: {
    label: { ko: "정보", en: "INFO" },
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30",
  },
  WARNING: {
    label: { ko: "경고", en: "WARNING" },
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30",
  },
  ERROR: {
    label: { ko: "오류", en: "ERROR" },
    color: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
  },
  CRITICAL: {
    label: { ko: "심각", en: "CRITICAL" },
    color: "bg-red-600/10 text-red-700 border-red-600/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30",
  },
  DEBUG: {
    label: { ko: "디버그", en: "DEBUG" },
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30",
  },
};
