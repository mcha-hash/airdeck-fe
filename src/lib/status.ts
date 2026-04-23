import type { ElementType } from "react";
import { CheckCircle, Plane, Wrench, ShieldAlert, Ban } from "lucide-react";

export interface StatusConfig {
  label: string;
  color: string;
  icon?: ElementType;
}

const FALLBACK_COLOR = "bg-gray-500/10 text-gray-600 border-gray-500/20";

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
export const SCHEDULE_STATUS = {
  PENDING: {
    label: "PENDING",
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  },
  PLANNED: {
    label: "PLANNED",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  },
  CONFIRMED: {
    label: "CONFIRMED",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  },
  IN_FLIGHT: {
    label: "IN_FLIGHT",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
  },
  FINISHED: {
    label: "FINISHED",
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  },
  CANCELED: {
    label: "CANCELED",
    color: "bg-red-500/10 text-red-600 border-red-500/20",
  },
} as const satisfies Record<string, StatusConfig>;

// Fleet: UPPERCASE_SNAKE 키 + icon
export const FLEET_STATUS = {
  AVAILABLE: {
    label: "AVAILABLE",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  IN_FLIGHT: {
    label: "IN_FLIGHT",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    icon: Plane,
  },
  MAINTENANCE: {
    label: "MAINTENANCE",
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    icon: Wrench,
  },
  GROUNDED: {
    label: "GROUNDED",
    color: "bg-red-500/10 text-red-600 border-red-500/20",
    icon: ShieldAlert,
  },
} as const satisfies Record<string, StatusConfig>;

// Reservation Status: UPPERCASE 키 — ERD v2.0.0 5단계 (style-guide §3 기준)
export const RESERVATION_STATUS = {
  DRAFT: {
    label: "DRAFT",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  },
  CONFIRMED: {
    label: "CONFIRMED",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
  },
  EXECUTING: {
    label: "EXECUTING",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  },
  COMPLETED: {
    label: "COMPLETED",
    color: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  },
  CANCELED: {
    label: "CANCELED",
    color: "bg-red-500/10 text-red-600 border-red-500/20",
  },
} as const satisfies Record<string, StatusConfig>;

// Reservation Purpose: UPPERCASE 키 — 기존 반투명 그대로 유지
export const RESERVATION_PURPOSE = {
  VIP: {
    label: "VIP",
    color: "bg-lime-500/5 text-lime-600 border-lime-500/30",
  },
  MEDICAL: {
    label: "MEDICAL",
    color: "bg-pink-500/5 text-pink-600 border-pink-500/30",
  },
  CARGO: {
    label: "CARGO",
    color: "bg-amber-500/5 text-amber-600 border-amber-500/30",
  },
  SURVEY: {
    label: "SURVEY",
    color: "bg-green-500/5 text-green-600 border-green-500/30",
  },
  TRAINING: {
    label: "TRAINING",
    color: "bg-blue-500/5 text-blue-600 border-blue-500/30",
  },
  CHARTER: {
    label: "CHARTER",
    color: "bg-purple-500/5 text-purple-600 border-purple-500/30",
  },
  EMERGENCY: {
    label: "EMERGENCY",
    color: "bg-red-500/5 text-red-600 border-red-500/30",
  },
} as const satisfies Record<string, StatusConfig>;

// Passenger: UPPERCASE + icon
export const PASSENGER_STATUS = {
  ACTIVE: {
    label: "ACTIVE",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  INACTIVE: {
    label: "INACTIVE",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
    icon: Ban,
  },
} as const satisfies Record<string, StatusConfig>;

// Heliport: UPPERCASE
export const HELIPORT_STATUS = {
  ACTIVE: {
    label: "ACTIVE",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
  },
  INACTIVE: {
    label: "INACTIVE",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  },
} as const satisfies Record<string, StatusConfig>;

// Crew: UPPERCASE + icon
export const CREW_STATUS = {
  ACTIVE: {
    label: "ACTIVE",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  INACTIVE: {
    label: "INACTIVE",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
    icon: Ban,
  },
} as const satisfies Record<string, StatusConfig>;

// Company: UPPERCASE
export const COMPANY_STATUS = {
  ACTIVE: {
    label: "ACTIVE",
    color: "bg-green-500/10 text-green-600 border-green-500/20",
  },
  INACTIVE: {
    label: "INACTIVE",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  },
} as const satisfies Record<string, StatusConfig>;

// Event log severity: UPPERCASE
export const EVENT_SEVERITY = {
  INFO: {
    label: "INFO",
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  },
  WARNING: {
    label: "WARNING",
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  },
  ERROR: {
    label: "ERROR",
    color: "bg-red-500/10 text-red-600 border-red-500/20",
  },
  CRITICAL: {
    label: "CRITICAL",
    color: "bg-red-600/10 text-red-700 border-red-600/20",
  },
  DEBUG: {
    label: "DEBUG",
    color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  },
} as const satisfies Record<string, StatusConfig>;
