"use client";

// React Compiler 최적화 skip — mount-only useEffect + 의도적 set-state-in-effect 패턴 사용.
// LanguageProvider 는 단순 컨텍스트 컴포넌트라 compiler 최적화 손실 영향 적음.
/* eslint-disable react-compiler/react-compiler */

import { createContext, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";

// 지원 언어 타입
type Lang = "ko" | "en";

// 번역 맵 타입 — 호출부에서 객체 리터럴로 직접 전달
type LangMap = { ko: string; en: string };

type LanguageProviderProps = {
  children: React.ReactNode;
  defaultLang?: Lang;
};

type LanguageContextType = {
  lang: Lang;
  toggleLang: () => void;
  t: (map: LangMap) => string;
};

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

export function LanguageProvider({
  children,
  defaultLang = "en",
}: LanguageProviderProps) {
  // SSR/CSR 동일하게 항상 defaultLang 으로 시작 → hydration mismatch 방지.
  // localStorage 동기화는 mount 후 useEffect 에서 처리 (Next.js 권장 패턴).
  const [lang, setLang] = useState<Lang>(defaultLang);

  // mount 1회만: localStorage 의 저장 값으로 lang 보정. deps=[] 로 mount 만 실행.
  // 과거 deps=[lang] 일 때 toggleLang 의 flushSync 직후 effect 가 동기 발화하는데
  // localStorage.setItem 이 아직 실행 전이라 saved(stale) 가 newLang 과 달라 보여
  // setLang(saved) 로 *방금 토글한 값을 이전 값으로 복원* 하는 race 가 있었음.
  // → mount 1회로 제한해 race 원천 차단.
  useEffect(() => {
    const saved = localStorage.getItem("lang") as Lang | null;
    if ((saved === "ko" || saved === "en") && saved !== lang) {
      setLang(saved);
    }
    // mount 만 실행 — deps 의도적 누락 (saved 가 lang 과 다를 때만 setLang).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // lang 변경 시 document attribute 만 동기화. localStorage 는 toggleLang 이 직접 set.
  useEffect(() => {
    document.documentElement.setAttribute("lang", lang);
  }, [lang]);

  const toggleLang = () => {
    const newLang: Lang = lang === "ko" ? "en" : "ko";
    // flushSync 로 React batching 을 강제 종료해 view-transition snapshot 이
    // 새 DOM 을 반영하도록 보장. 미지원 브라우저(Firefox stable 등)는 즉시 전환으로 fallback.
    const apply = () => {
      flushSync(() => {
        setLang(newLang);
      });
      localStorage.setItem("lang", newLang);
      document.documentElement.setAttribute("lang", newLang);
    };
    if (typeof document !== "undefined" && "startViewTransition" in document) {
      (
        document as Document & {
          startViewTransition: (cb: () => void) => unknown;
        }
      ).startViewTransition(apply);
    } else {
      apply();
    }
  };

  // 인라인 번역 헬퍼 — 카탈로그 없이 호출부에서 직접 맵 전달
  const t = (map: LangMap): string => map[lang];

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage 는 LanguageProvider 내부에서만 사용 가능합니다");
  }
  return context;
}
