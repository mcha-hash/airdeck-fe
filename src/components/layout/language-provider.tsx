"use client";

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

  // mount 시 localStorage 의 저장 값으로 보정 + document.lang 속성 동기화.
  // SSR/CSR 초기값이 항상 defaultLang 이라야 hydration mismatch 없음 → mount 후
  // localStorage 반영하는 의도적 setState. cascading render 1회는 의도된 트레이드오프.
  useEffect(() => {
    const saved = localStorage.getItem("lang") as Lang | null;
    if ((saved === "ko" || saved === "en") && saved !== lang) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLang(saved);
      document.documentElement.setAttribute("lang", saved);
      return;
    }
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
