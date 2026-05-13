"use client";

import * as React from "react";

interface Options {
  /** intersection 임계값. 기본 0 = 1px 이라도 보이면 트리거. */
  threshold?: number;
  /** rootMargin — 뷰포트 밖에서도 prefetch 가능. 기본 "200px" (스크롤 중 미리 로드). */
  rootMargin?: string;
  /** 한번 보인 뒤에는 다시 hide 해도 visible 유지 (사진처럼 한번 받으면 캐시되는 자원에 적합). 기본 true. */
  once?: boolean;
}

/**
 * IntersectionObserver 로 요소 가시성 추적. 리스트의 카드처럼 N개를 동시에 렌더할 때
 * 처음부터 모두 fetch 하지 않고 viewport 에 진입한 카드만 enabled 처리하는 용도.
 *
 * 사용:
 *   const { ref, visible } = useLazyVisible();
 *   const query = useXxxPhoto(visible ? id : null);
 *   <Card ref={ref}>...</Card>
 */
export function useLazyVisible<T extends Element>(
  options: Options = {}
): { ref: React.RefObject<T | null>; visible: boolean } {
  const { threshold = 0, rootMargin = "200px", once = true } = options;
  const ref = React.useRef<T | null>(null);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      // SSR / 미지원 환경 → 즉시 visible 로 fallback (점진적 향상)
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setVisible(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setVisible(false);
        }
      },
      { threshold, rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);

  return { ref, visible };
}
