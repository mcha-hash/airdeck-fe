"use client";
/* eslint-disable react-compiler/react-compiler -- AuthProvider 는 mount-once 패턴으로 exhaustive-deps 를 의도적으로 비활성화하며, React Compiler 최적화 대상에서 제외됨 */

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
    // /login 경로에선 비로그인이 정상 상태이므로 fetchMe 자체를 스킵.
    // 불필요한 401 노이즈를 콘솔/네트워크 탭에서 제거하기 위함.
    if (pathname === "/login") {
      setIsReady(true);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        // 세션 여부는 HttpOnly 쿠키 소지 여부를 BE 가 판정 (GET /auth/me).
        // 실패(401) 시 로그인 페이지로 유도.
        const me = await fetchMe().catch(() => null);
        if (cancelled) return;

        if (!me) {
          router.replace("/login");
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
    // 초기 마운트 1회만 실행. pathname 변경에는 반응하지 않음 (라우팅 이동 시 컴포넌트 트리는 유지됨).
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
