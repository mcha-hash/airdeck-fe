import * as React from "react";

// LNB(사이드바) 자동 축소 임계값. 이 폭 미만에서는 사이드바가 모바일 시트(햄버거) 형태로 전환된다.
// (이 훅의 유일한 소비자는 ui/sidebar.tsx 이므로 값 조정은 사이드바 동작에만 영향)
const MOBILE_BREAKPOINT = 1740;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(
    undefined
  );

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}

// 콘텐츠 영역 모바일 판별용 브레이크포인트 (Tailwind md = 768px).
// 사이드바 기준(MOBILE_BREAKPOINT)과 독립적으로 동작하며, 이 상수는 사이드바에 영향을 주지 않는다.
const CONTENT_MOBILE_BREAKPOINT = 768;

/**
 * 콘텐츠 영역 전용 모바일 판별 훅.
 * - 기준: max-width 767px (Tailwind md 미만)
 * - 초기값 undefined → 마운트 후 실제 값으로 결정 (SSR hydration mismatch 방지)
 * - Phase 2 List-Detail → 단일패널+Sheet 전환에서 사용 예정. 현재는 미사용 상태.
 * - useIsMobile(사이드바용, 1740px)과 완전히 독립적임.
 */
export function useIsMobileView(): boolean | undefined {
  const [isMobileView, setIsMobileView] = React.useState<boolean | undefined>(
    undefined
  );

  React.useEffect(() => {
    const mql = window.matchMedia(
      `(max-width: ${CONTENT_MOBILE_BREAKPOINT - 1}px)`
    );
    const onChange = () => {
      setIsMobileView(window.innerWidth < CONTENT_MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobileView(window.innerWidth < CONTENT_MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobileView;
}
