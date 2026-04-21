"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  fetchMe,
  logout as authLogout,
  getAccessToken,
  type AuthUser,
} from "@/services/auth";

export type { AuthUser };

interface AuthContextValue {
  user: AuthUser | null;
  isReady: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const token = getAccessToken();

        if (!token) {
          if (pathname !== "/login") {
            router.replace("/login");
          }
          return;
        }

        const me = await fetchMe().catch(() => null);
        if (cancelled) return;

        if (!me) {
          if (pathname !== "/login") {
            router.replace("/login");
          }
          return;
        }

        setUser(me);
      } finally {
        if (!cancelled) setIsReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
    // 초기 마운트 1회만 실행 (pathname 변경 시엔 /login 페이지 내부에서 처리)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isReady,
      isAuthenticated: Boolean(user),
      logout: async () => {
        await authLogout();
        router.replace("/login");
      },
    }),
    [user, isReady, router]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }
  return ctx;
}

export { AuthContext };
