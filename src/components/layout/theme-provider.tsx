"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
};

type ThemeContextType = {
  theme: Theme;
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

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    localStorage.setItem("theme", newTheme);
    document.documentElement.classList.toggle("dark", newTheme === "dark");
  };

  // (Hydration Mismatch 방지는 UI 컴포넌트 단에서 처리하거나, suppressHydrationWarning 사용)
  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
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
