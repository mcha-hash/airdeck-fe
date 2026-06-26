import type { SVGProps } from "react";

/**
 * AirDeck 브랜드 마크 — "A"(Airdeck)의 가로획을 위로 볼록한 호로 처리해
 * 데크(상판)와 이륙·상승 궤적을 함께 암시한다. lucide 아이콘과 같은 규격
 * (24x24, stroke=currentColor, width 2, round cap)이라 헤더의 다른 아이콘과
 * 자연스럽게 어울리고, 단색 currentColor 라 다크/라이트/primary 틴트에 자동 대응한다.
 * 크기·색은 className(`w-6 h-6 text-primary-foreground` 등)으로 제어한다.
 */
export function BrandMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M6 19 12 5l6 14" />
      <path d="M2 14.5Q12 9 22 14.5" />
    </svg>
  );
}
