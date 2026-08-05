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

// 콘텐츠 영역 모바일 판별용 브레이크포인트 (Tailwind lg = 1024px).
// 사이드바 기준(MOBILE_BREAKPOINT)과 독립적으로 동작하며, 이 상수는 사이드바에 영향을 주지 않는다.
// 768(Tailwind md)이 아닌 1024인 이유: 이 앱의 List-Detail 2분할 레이아웃은 1280px에서도
// 실측상 깨진다(예: resource/crew·heliports·passengers 테이블 헤더가 좁은 우측 패널 안에서
// "연/락/처"처럼 한 글자씩 세로로 분해). iPad 세로 폭이 정확히 768px이라, 768 기준으로는
// 이미 깨진 2분할 데스크톱 뷰에 그대로 걸린다. 1024로 올려 그 구간을 단일패널로 전환시킨다.
const CONTENT_MOBILE_BREAKPOINT = 1024;

/**
 * 콘텐츠 영역 전용 모바일 판별 훅.
 * - 기준: max-width 1023px (Tailwind lg 미만)
 * - 초기값 undefined → 마운트 후 실제 값으로 결정 (SSR hydration mismatch 방지)
 * - List-Detail 2분할 → 단일패널(+오버레이) 전환에 사용 중 (ResizablePanel mobileShow 등 14곳).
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
