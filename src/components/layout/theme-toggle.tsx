"use client";

import { Button } from "@/components/ui/button";
import { useTheme } from "./theme-provider";
import { useLanguage } from "./language-provider";

export function ThemeToggle() {
  const { toggleTheme } = useTheme();
  const { t } = useLanguage();

  // 아이콘 분기를 React theme state 가 아니라 <html>.dark 클래스(=인라인 스크립트가
  // 페인트 전 확정)에 위임한다. 두 svg 를 모두 렌더하고 dark: 변형으로 표시 전환 →
  // 서버·클라이언트 첫 렌더 마크업이 동일해 hydration mismatch 가 없다.
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={t({ ko: "테마 전환", en: "Toggle theme" })}
    >
      {/* light: 다크로 전환 → 달 아이콘 */}
      <svg
        className="w-5 h-5 block dark:hidden"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
        />
      </svg>
      {/* dark: 라이트로 전환 → 해 아이콘 */}
      <svg
        className="w-5 h-5 hidden dark:block"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
        />
      </svg>
    </Button>
  );
}
