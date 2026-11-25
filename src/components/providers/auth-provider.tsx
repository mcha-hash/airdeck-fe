"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "@/lib/navigation";
import { toast } from "sonner";
import {
  fetchMe,
  logout as authLogout,
  type AuthUser,
} from "@/services/auth";
import { useLanguage } from "@/components/layout/language-provider";
import { translate } from "@/lib/i18n";
import { useToastHistoryStore } from "@/store/use-toast-history-store";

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
  // lang 은 primitive(토글 시에만 변경)라 effect deps 에 안전하게 넣을 수 있다. (t 는 매
  // 렌더 새로 생성되어 deps 부적합 → 접속 토스트는 lang 으로 translate 를 직접 부른다.)
  const { lang } = useLanguage();

  // 최신 user 를 deps 에 넣지 않고 effect 에서 읽기 위한 ref.
  // (user 를 deps 에 넣으면 로그아웃의 setUser(null) 이 옛 authed 경로에서 effect 를
  //  재실행시켜 fetchMe→401 을 유발한다. ref 읽기는 deps 규칙에서 제외되어 컴파일러도 안전.)
  const userRef = useRef<AuthUser | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    // /login 경로에선 비로그인이 정상 상태이므로 fetchMe 자체를 스킵.
    // 불필요한 401 노이즈를 콘솔/네트워크 탭에서 제거하기 위함.
    if (pathname === "/login") {
      setIsReady(true);
      return;
    }

    // 이미 로드된 사용자가 있으면 재조회하지 않음 (일반 라우팅 이동 시 트리는 유지되므로
    // 매 이동마다 fetchMe 하지 않는다). 비어있을 때만 조회 — 최초 진입 및
    // 로그아웃→재로그인 시 새 사용자/권한 갱신. 재조회 트리거는 pathname 전환.
    if (userRef.current) {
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
        // 알림 히스토리 활성 사용자를 전환 — 계정별 버킷으로 보관되어 다른 계정에 갔다
        // 돌아와도 각 계정 알림이 복원된다(접속 토스트 추가 전에 전환해야 올바른 버킷에 쌓임).
        useToastHistoryStore
          .getState()
          .setActiveUser(me.loginId ?? me.keycloakUserId ?? null);
        // 접속 알림 — 초기 진입 및 (로그아웃 후) 재로그인 시 1회. 일반 네비게이션에서는
        // fetchMe 가 실행되지 않으므로 반복 노출되지 않는다.
        const name = me.fullName ?? me.loginId ?? "";
        toast.success(
          translate(lang, "providers.auth-provider.nameSignedIn", { name })
        );
      } finally {
        if (!cancelled) setIsReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, router, lang]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isReady,
      isAuthenticated: Boolean(user),
      logout: async () => {
        // 로그아웃 알림 — 아직 ownerId 전환 전이라 현재(로그아웃하는) 사용자 버킷에 기록된다.
        const name = user?.fullName ?? user?.loginId ?? "";
        toast.success(
          translate(lang, "providers.auth-provider.nameSignedOut", { name })
        );
        await authLogout();
        // 이전 사용자/권한이 남아 다음 로그인에 누수되지 않도록 즉시 비운다.
        setUser(null);
        router.replace("/login");
      },
    }),
    [user, isReady, router, lang]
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
