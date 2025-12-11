import { clsx, type ClassValue } from "clsx";
import { twMerge, extendTailwindMerge } from "tailwind-merge";

// export function cn(...inputs: ClassValue[]) {
//   return twMerge(clsx(inputs))
// }

// 1. tailwind-merge 설정을 확장
const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": ["text-xxs", "text-xxxs"], // 여기에 커스텀 클래스 등록
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  // 2. 기본 twMerge 대신 customTwMerge를 사용
  return customTwMerge(clsx(inputs));
}
