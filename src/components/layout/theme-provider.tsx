"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
};

type ThemeContextType = {
  theme: Theme;
  /**
   * 테마를 직접 지정한다. 사용자 설정(displayTheme)을 해석한 결과를 반영하는 통로로
   * ThemeApplier 가 쓰고, 헤더 토글도 낙관적 반영에 쓴다.
   * localStorage 는 저장소가 아니라 **FOUC 방지용 캐시** 다 — 다음 로드의 페인트 직전
   * 인라인 스크립트가 이 값을 읽어 깜빡임을 막는다. 권위값은 사용자 설정이다.
   */
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({
  children,
  defaultTheme = "light",
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(() => {
    // SSR 안전: window 없으면 defaultTheme 사용
    if (typeof window === "undefined") return defaultTheme;
    const saved = localStorage.getItem("theme") as Theme | null;
    return saved === "light" || saved === "dark" ? saved : defaultTheme;
  });

  // DOM 클래스 동기화 (사이드이펙트만 처리)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const applyTheme = (next: Theme) => {
    setTheme(next);
    localStorage.setItem("theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const toggleTheme = () => {
    applyTheme(theme === "light" ? "dark" : "light");
  };

  // (Hydration Mismatch 방지는 UI 컴포넌트 단에서 처리하거나, suppressHydrationWarning 사용)
  return (
    <ThemeContext.Provider value={{ theme, setTheme: applyTheme, toggleTheme }}>
      {/* mounted가 false일 때 깜빡임 방지를 위해 visibility를 조정할 수도 있지만, 
          지금은 기능 작동이 우선이므로 그대로 렌더링*/}
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
