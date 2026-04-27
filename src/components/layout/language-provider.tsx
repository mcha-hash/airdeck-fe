"use client";

import { createContext, useContext, useEffect, useState } from "react";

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
  defaultLang = "ko",
}: LanguageProviderProps) {
  const [lang, setLang] = useState<Lang>(defaultLang);

  // mount 시 localStorage 에서 저장된 언어를 복원
  useEffect(() => {
    const saved = localStorage.getItem("lang") as Lang | null;
    if (saved === "ko" || saved === "en") {
      setLang(saved);
      document.documentElement.setAttribute("lang", saved);
    }
  }, []);

  const toggleLang = () => {
    const newLang: Lang = lang === "ko" ? "en" : "ko";
    setLang(newLang);
    localStorage.setItem("lang", newLang);
    // 접근성 및 브라우저 lang 속성 동기화
    document.documentElement.setAttribute("lang", newLang);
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
