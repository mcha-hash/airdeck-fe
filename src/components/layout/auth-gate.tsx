"use client";

import { type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

// 인증이 확정(isReady)되기 전, 혹은 비로그인 상태에서는 보호 영역을 렌더하지 않는다.
// AuthProvider 의 fetchMe 가 비동기로 끝나기 전 (main) 트리가 먼저 그려지면
// 대시보드가 잠깐 보였다가 자식들의 API 401 로 로그인으로 튕기는 깜빡임이 생긴다.
// 인증 확정까지 스플래시만 보여 → 세션 있으면 대시보드로, 없으면(AuthProvider 가
// /login 으로 replace) 바로 로그인으로 전환된다.
export function AuthGate({ children }: { children: ReactNode }) {
  const { isReady, isAuthenticated } = useAuth();

  if (!isReady || !isAuthenticated) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <>{children}</>;
}
