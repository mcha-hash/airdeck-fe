// ICAO Doc 4444 비행계획서 고정 코드 옵션 정의.
// Select 콤보박스용 옵션 상수 — FPL 도메인 전용.
// status.ts 의 StatusConfig(배지 렌더용) 와는 별개 자료구조임.

type LangMap = { ko: string; en: string };

export interface FlightplanCodeOption {
  /** ICAO 코드 (단일 알파벳 또는 짧은 코드) — SelectItem 좌측에 font-mono 로 노출 */
  value: string;
  /** 한국어/영어 의미 — SelectItem 우측에 muted 로 노출 */
  label: LangMap;
}

// Flight Rules
export const FLIGHT_RULES_OPTIONS: readonly FlightplanCodeOption[] = [
  { value: "I", label: { ko: "계기 (IFR)", en: "IFR" } },
  { value: "V", label: { ko: "시계 (VFR)", en: "VFR" } },
  { value: "Y", label: { ko: "IFR → VFR", en: "IFR → VFR" } },
  { value: "Z", label: { ko: "VFR → IFR", en: "VFR → IFR" } },
] as const;

// Type of Flight
export const FLIGHT_TYPE_OPTIONS: readonly FlightplanCodeOption[] = [
  { value: "S", label: { ko: "정기 운송", en: "Scheduled" } },
  { value: "N", label: { ko: "비정기 운송", en: "Non-scheduled" } },
  { value: "G", label: { ko: "일반항공", en: "General aviation" } },
  { value: "M", label: { ko: "군용", en: "Military" } },
  { value: "X", label: { ko: "기타", en: "Other" } },
] as const;
