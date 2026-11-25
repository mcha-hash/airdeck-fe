"use client";

// React Compiler 최적화 skip — mount-only useEffect + 의도적 set-state-in-effect 패턴 사용.
// LanguageProvider 는 단순 컨텍스트 컴포넌트라 compiler 최적화 손실 영향 적음.
/* eslint-disable react-compiler/react-compiler */

import { createContext, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { type Lang, type TFn, translate } from "@/lib/i18n";

export type { Lang };

type LanguageProviderProps = {
  children: React.ReactNode;
  defaultLang?: Lang;
};

type LanguageContextType = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: TFn;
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
  const m = document.cookie.match(/(?:^|;\s*)lang=(ko|en|ja)(?:;|$)/);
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
  const [lang, setLangState] = useState<Lang>(defaultLang);

  // mount 1회만 실행.
  // 쿠키가 있으면 루트 레이아웃 SSR 이 이미 그 값을 defaultLang 으로 주입했으므로
  // 서버·클라이언트 첫 렌더가 동일 → 보정도 깜빡임도 없음.
  // 쿠키가 없는 레거시 사용자(localStorage 만 보유)만 여기서 보정하고 쿠키로 migrate →
  // 다음 새로고침부터는 SSR 이 올바른 언어를 내려보내 깜빡임 제거.
  useEffect(() => {
    if (readLangCookie()) return; // 쿠키 기반 SSR 값 신뢰
    const saved = localStorage.getItem("lang") as Lang | null;
    if (saved === "ko" || saved === "en" || saved === "ja") {
      if (saved !== lang) setLangState(saved);
      writeLangCookie(saved);
    }
    // mount 만 실행 — deps 의도적 누락.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // lang 변경 시 document attribute 만 동기화. localStorage 는 setLang 이 직접 set.
  useEffect(() => {
    document.documentElement.setAttribute("lang", lang);
  }, [lang]);

  const setLang = (newLang: Lang) => {
    if (newLang === lang) return;
    // flushSync 로 React batching 을 강제 종료해 view-transition snapshot 이
    // 새 DOM 을 반영하도록 보장. 미지원 브라우저(Firefox stable 등)는 즉시 전환으로 fallback.
    const apply = () => {
      flushSync(() => {
        setLangState(newLang);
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

  // 문구 조회 — 본문은 src/locales/{ko,en,ja}.ts
  const t: TFn = (msg, params) => translate(lang, msg, params);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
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
