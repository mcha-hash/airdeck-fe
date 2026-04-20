"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getKeycloak,
  getToken,
  initKeycloak,
  login,
  logout as keycloakLogout,
} from "@/lib/keycloak";
import { apiClient } from "@/lib/api/client";

export interface AuthUser {
  id: string;
  username: string;
  email?: string;
  name?: string;
  roles?: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | undefined;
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
  const [token, setToken] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    // BE/Keycloak 미연동 구간에서는 NEXT_PUBLIC_AUTH_DISABLED=true 로 두어
    // Keycloak init 을 통째로 건너뛴다. (3rd party iframe timeout 방지)
    if (process.env.NEXT_PUBLIC_AUTH_DISABLED === "true") {
      setIsReady(true);
      return;
    }

    (async () => {
      try {
        const authenticated = await initKeycloak();
        if (cancelled) return;

        if (!authenticated) {
          await login();
          return;
        }

        const me = await apiClient
          .get<AuthUser>("/api/v1/auth/me")
          .catch(() => null);
        if (cancelled) return;

        setUser(me);
        setToken(getToken());
      } finally {
        if (!cancelled) setIsReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isReady,
      isAuthenticated: Boolean(user),
      logout: async () => {
        try {
          await apiClient.post("/api/v1/auth/logout").catch(() => undefined);
        } finally {
          await keycloakLogout(
            typeof window !== "undefined" ? window.location.origin : undefined
          );
        }
      },
    }),
    [user, token, isReady]
  );

  if (!isReady) {
    return null;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }
  return ctx;
}

export function __setAuthContextForTest(value: AuthContextValue | null) {
  // test helper — allow stubbing context without full provider
  return value;
}

export { AuthContext, getKeycloak };
