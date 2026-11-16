"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "@/lib/navigation";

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

  // /login 은 사용자 테마 설정과 무관하게 항상 라이트로 고정된다. theme state 자체는
  // 그대로 두고(로그인 후 원래 테마로 복귀해야 하므로) DOM 클래스 적용만 이 경로에서 건너뛴다.
  // 이 컴포넌트가 테마 클래스의 단일 권위이므로 여기서 경로를 인지해야 하드 로드 시에도
  // (마운트 시 실행되는 이 effect 가) /login 전용 클래스 초기화를 덮어쓰지 않는다.
  const pathname = usePathname();
  const isLoginRoute = pathname === "/login";

  // DOM 클래스 동기화 (사이드이펙트만 처리)
  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      !isLoginRoute && theme === "dark",
    );
  }, [theme, isLoginRoute]);

  const applyTheme = (next: Theme) => {
    setTheme(next);
    localStorage.setItem("theme", next);
    document.documentElement.classList.toggle(
      "dark",
      !isLoginRoute && next === "dark",
    );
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
