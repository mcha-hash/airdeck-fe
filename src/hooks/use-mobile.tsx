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
