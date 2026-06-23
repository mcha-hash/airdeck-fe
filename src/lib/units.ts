// 속도·고도 표시 단위 변환·포맷.
// 시스템 표준은 Knots/Feet (국제 항공 표준) 이며, 온스크린 UI 에서 km/h·m 를
// 병기(또는 마우스오버 툴팁)해 직관성을 높인다. (운항관리사 피드백)
// 데이터 자체는 이미 kt/ft 로 저장되므로 여기서는 "표시용 변환" 만 담당한다.

export const KT_TO_KMH = 1.852;
export const FT_TO_M = 0.3048;

/** 노트(kt) → km/h, 정수 반올림. */
export function ktToKmh(kt: number): number {
  return Math.round(kt * KT_TO_KMH);
}

/** 피트(ft) → m, 정수 반올림. */
export function ftToM(ft: number): number {
  return Math.round(ft * FT_TO_M);
}

/** 정수에 천단위 콤마 (locale 비의존). 예: 2500 → "2,500". */
function withThousands(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 표준 단위(primary) + 변환 단위(secondary) 쌍. 호출부가 병기/툴팁 중 선택. */
export interface DualParts {
  /** 표준 단위 표기 — 예: "150 kt" / "2,500 ft" */
  primary: string;
  /** 변환 단위 표기 — 예: "278 km/h" / "762 m" */
  secondary: string;
}

/** 속도(kt) → { "150 kt", "278 km/h" }. */
export function formatSpeedKt(kt: number): DualParts {
  return {
    primary: `${withThousands(kt)} kt`,
    secondary: `${withThousands(ktToKmh(kt))} km/h`,
  };
}

/** 고도(ft) → { "2,500 ft", "762 m" }. */
export function formatAltitudeFt(ft: number): DualParts {
  return {
    primary: `${withThousands(ft)} ft`,
    secondary: `${withThousands(ftToM(ft))} m`,
  };
}
