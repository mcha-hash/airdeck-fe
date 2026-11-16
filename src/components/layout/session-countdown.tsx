"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/lib/navigation";
import { Clock, LogIn, RotateCw } from "lucide-react";
import { toast } from "sonner";
import {
  clearSessionExpiresAt,
  getSessionExpiresAt,
} from "@/lib/auth/token-expiry";
import { redirectToLogin } from "@/lib/api/client";
import { refresh as refreshSession } from "@/services/auth";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 만료 1분 전부터 백그라운드 자동 갱신 시도. 같은 만료 시각에 대해 1회만 호출.
const PROACTIVE_REFRESH_THRESHOLD_MS = 60_000;

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatExpiresAt(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString("ko-KR");
}

export function SessionCountdown() {
  const { t } = useLanguage();
  const router = useRouter();
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const lastAutoTriedExpRef = useRef<number | null>(null);

  useEffect(() => {
    function tick() {
      const exp = getSessionExpiresAt();
      if (exp == null) {
        setRemainingMs(null);
        setExpiresAt(null);
        return;
      }
      const remaining = Math.max(0, exp - Date.now());
      setRemainingMs(remaining);
      setExpiresAt(exp);

      if (
        remaining > 0 &&
        remaining <= PROACTIVE_REFRESH_THRESHOLD_MS &&
        lastAutoTriedExpRef.current !== exp
      ) {
        lastAutoTriedExpRef.current = exp;
        // 실패해도 client.ts 의 401 → refresh → redirect 흐름이 후속 처리.
        void refreshSession().catch(() => {});
      }
    }

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  async function handleRefresh() {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshSession();
      toast.success(t({ ko: "세션이 연장되었습니다.", en: "Session extended." }));
    } catch {
      toast.error(t({ ko: "세션이 만료되었습니다. 다시 로그인해 주세요.", en: "Session expired. Please log in again." }));
      clearSessionExpiresAt();
      router.replace("/login");
    } finally {
      setIsRefreshing(false);
    }
  }

  function handleReLogin() {
    clearSessionExpiresAt();
    redirectToLogin();
  }

  if (remainingMs == null || expiresAt == null) return null;

  const isWarning = remainingMs <= PROACTIVE_REFRESH_THRESHOLD_MS;
  const isExpired = remainingMs <= 0;

  // 만료(destructive)·임박(warning) — 시맨틱 토큰, dark: 팔레트 제거
  const toneClass = isExpired
    ? "text-destructive border-destructive/20 bg-destructive/10 hover:bg-destructive/15"
    : isWarning
      ? "text-warning border-warning/20 bg-warning/10 hover:bg-warning/15"
      : "text-muted-foreground border-border bg-background hover:bg-accent";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={isExpired ? handleReLogin : handleRefresh}
          disabled={isRefreshing}
          aria-label={
            isExpired
              ? t({ ko: "세션 만료 — 클릭하면 로그인 페이지로 이동", en: "Session expired — click to go to the login page" })
              : t({ ko: "세션 남은 시간 (클릭하면 연장)", en: "Session time remaining (click to extend)" })
          }
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 h-9 text-xs font-mono tabular-nums transition-colors",
            "disabled:opacity-60",
            toneClass
          )}
          data-testid="session-countdown"
        >
          {isRefreshing ? (
            <RotateCw className="h-4 w-4 shrink-0 animate-spin" />
          ) : isExpired ? (
            <LogIn className="h-4 w-4 shrink-0" />
          ) : (
            <Clock className="h-4 w-4 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {isExpired ? t({ ko: "재로그인", en: "Re-login" }) : formatRemaining(remainingMs)}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        hideArrow
        className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
      >
        <div className="space-y-1">
          <p className="font-semibold">
            {isExpired
              ? t({ ko: "세션이 만료되었습니다", en: "Session expired" })
              : isWarning
                ? t({ ko: "세션 만료 임박", en: "Session expiring soon" })
                : t({ ko: "세션 활성", en: "Session active" })}
          </p>
          {!isExpired && (
            <p className="text-xs opacity-80">
              {t({ ko: "남은 시간", en: "Time remaining" })}: {formatRemaining(remainingMs)}
            </p>
          )}
          <p className="text-xs opacity-70">
            {t({ ko: "만료 시각", en: "Expires at" })}: {formatExpiresAt(expiresAt)}
          </p>
          <p className="text-xs opacity-70">
            {isExpired
              ? t({ ko: "클릭 시 로그인 페이지로 이동", en: "Click to go to the login page" })
              : t({ ko: "만료 1분 전 자동 갱신 / 클릭 시 즉시 연장", en: "Auto-refresh 1 min before expiry / click to extend now" })}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
