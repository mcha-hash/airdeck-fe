import type { Msg } from "@/lib/i18n";
// ICAO Doc 4444 비행계획서 고정 코드 옵션 정의.
// Select 콤보박스용 옵션 상수 — FPL 도메인 전용.
// status.ts 의 StatusConfig(배지 렌더용) 와는 별개 자료구조임.

type LangMap = Msg;

export interface FlightplanCodeOption {
  /** ICAO 코드 (단일 알파벳 또는 짧은 코드) — SelectItem 좌측에 font-mono 로 노출 */
  value: string;
  /** 한국어/영어 의미 — SelectItem 우측에 muted 로 노출 */
  label: LangMap;
}

// Flight Rules
export const FLIGHT_RULES_OPTIONS: readonly FlightplanCodeOption[] = [
  { value: "I", label: { key: "lib.flightplan-options.label" } },
  { value: "V", label: { key: "lib.flightplan-options.label_2" } },
  { value: "Y", label: { key: "lib.flightplan-options.label_3" } },
  { value: "Z", label: { key: "lib.flightplan-options.label_4" } },
] as const;

// Type of Flight
export const FLIGHT_TYPE_OPTIONS: readonly FlightplanCodeOption[] = [
  { value: "S", label: { key: "lib.flightplan-options.label_5" } },
  { value: "N", label: { key: "lib.flightplan-options.label_6" } },
  { value: "G", label: { key: "lib.flightplan-options.label_7" } },
  { value: "M", label: { key: "lib.flightplan-options.label_8" } },
  { value: "X", label: { key: "lib.flightplan-options.label_9" } },
] as const;
