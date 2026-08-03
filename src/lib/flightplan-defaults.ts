import type { FlightplanRequest } from "@/services/flightplan";

// 운영자 표준 기본값 (C 분류). 자동 채우기 시 빈 필드에만 적용됨.
// 향후 frontend_setting 테이블로 마이그레이션 시 이 모듈의 import 만 교체.
export const FLIGHTPLAN_DEFAULTS = {
  flightRules: "V",            // VFR (헬기 일반 운항)
  flightType: "G",             // General aviation
  cruisingLevel: "A025",       // 2,500 ft (헬기 표준 순항 고도)
  route: "DCT",                // 직항 (헬기 단거리 표준)
  emergencyEquipment: "R/VE S/J", // 무선(R/)·생존장비(S/) ICAO 지시자 포함 표기
  operator: "AIRDECK",         // K-Aviation 운영사
  otherInfo: "NWCBP",          // NOTAM & Weather Checked by Pilot — 항상 포함되는 고정 문구
  sarTime: "0030",             // 30분 SAR 발동 대기
} as const satisfies Partial<FlightplanRequest>;
