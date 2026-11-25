"use client";

import { LOCALE_BY_LANG } from "@/lib/i18n";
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
import { useLanguage, type Lang } from "@/components/layout/language-provider";

// 만료 1분 전부터 백그라운드 자동 갱신 시도. 같은 만료 시각에 대해 1회만 호출.
const PROACTIVE_REFRESH_THRESHOLD_MS = 60_000;

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatExpiresAt(epochMs: number, lang: Lang): string {
  return new Date(epochMs).toLocaleTimeString(LOCALE_BY_LANG[lang]);
}

export function SessionCountdown() {
  const { t, lang } = useLanguage();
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
      toast.success(t("layout.session-countdown.sessionExtended"));
    } catch {
      toast.error(t("layout.session-countdown.sessionExpiredPleaseLog"));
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
              ? t("layout.session-countdown.sessionExpiredClickTo")
              : t("layout.session-countdown.sessionTimeRemainingClick")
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
            {isExpired ? t("layout.session-countdown.reLogin") : formatRemaining(remainingMs)}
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
              ? t("layout.session-countdown.sessionExpired")
              : isWarning
                ? t("layout.session-countdown.sessionExpiringSoon")
                : t("layout.session-countdown.sessionActive")}
          </p>
          {!isExpired && (
            <p className="text-xs opacity-80">
              {t("layout.session-countdown.timeRemaining")}: {formatRemaining(remainingMs)}
            </p>
          )}
          <p className="text-xs opacity-70">
            {t("layout.session-countdown.expiresAt")}: {formatExpiresAt(expiresAt, lang)}
          </p>
          <p className="text-xs opacity-70">
            {isExpired
              ? t("layout.session-countdown.clickToGoTo")
              : t("layout.session-countdown.autoRefresh1Min")}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
