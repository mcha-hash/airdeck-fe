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

// 쿠키: SSR(루트 레이아웃)이 첫 렌더부터 올바른 언어를 내려보내 FOUC 를 없애기 위한 출처.
// localStorage 는 클라이언트 전용이라 SSR 이 못 읽음 → 쿠키를 병행 기록.
const LANG_COOKIE = "lang";
const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1년

export function readLangCookie(): Lang | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)lang=(ko|en)(?:;|$)/);
  return m ? (m[1] as Lang) : null;
}

function writeLangCookie(lang: Lang) {
  if (typeof document === "undefined") return;
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${LANG_COOKIE_MAX_AGE}; samesite=lax`;
}

export function LanguageProvider({
  children,
  defaultLang = "en",
}: LanguageProviderProps) {
  // SSR/CSR 동일하게 항상 defaultLang 으로 시작 → hydration mismatch 방지.
  // localStorage 동기화는 mount 후 useEffect 에서 처리 (Next.js 권장 패턴).
  const [lang, setLang] = useState<Lang>(defaultLang);

  // mount 1회만 실행.
  // 쿠키가 있으면 루트 레이아웃 SSR 이 이미 그 값을 defaultLang 으로 주입했으므로
  // 서버·클라이언트 첫 렌더가 동일 → 보정도 깜빡임도 없음.
  // 쿠키가 없는 레거시 사용자(localStorage 만 보유)만 여기서 보정하고 쿠키로 migrate →
  // 다음 새로고침부터는 SSR 이 올바른 언어를 내려보내 깜빡임 제거.
  useEffect(() => {
    if (readLangCookie()) return; // 쿠키 기반 SSR 값 신뢰
    const saved = localStorage.getItem("lang") as Lang | null;
    if (saved === "ko" || saved === "en") {
      if (saved !== lang) setLang(saved);
      writeLangCookie(saved);
    }
    // mount 만 실행 — deps 의도적 누락.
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
      writeLangCookie(newLang);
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
