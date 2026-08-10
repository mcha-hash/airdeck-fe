"use client";

import { useLayoutEffect } from "react";

/**
 * /login 화면은 사용자 글자 크기 설정과 무관하게 항상 기본(1) 크기로 고정한다.
 * (.dark 고정은 ThemeProvider 가 pathname 을 인지해 단일 권위로 처리한다 —
 * src/components/layout/theme-provider.tsx 참조.)
 *
 * FontScaleApplier 는 (main) 레이아웃에만 마운트되고 언마운트 시 정리(cleanup)가 없어,
 * (main) → /login 클라이언트 네비게이션(로그아웃 등) 시 <html> 에 이미 적용된
 * --font-scale 인라인 스타일이 그대로 남는다. 진입 전 값을 기억해두었다가 제거하고,
 * /login 이탈(언마운트) 시 정확히 복원한다.
 */
export function LoginFontScaleReset() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const prevFontScale = root.style.getPropertyValue("--font-scale");

    root.style.removeProperty("--font-scale");

    return () => {
      if (prevFontScale) root.style.setProperty("--font-scale", prevFontScale);
    };
  }, []);

  return null;
}
