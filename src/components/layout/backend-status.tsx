"use client";

import { LOCALE_BY_LANG } from "@/lib/i18n";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Wifi, WifiOff, Loader2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getBaseUrl } from "@/lib/api/base-url";
import { useLanguage } from "@/components/layout/language-provider";

type HealthStatus = "online" | "offline" | "checking";

interface PingResult {
  ok: boolean;
  status?: number;
  error?: string;
}

async function pingBackend(): Promise<PingResult> {
  try {
    // 가벼운 live check — 인증 불필요 공개 메타 엔드포인트(systeminfo, 200) 를 핑.
    // dev 프록시 모드(base=FE 출처)에서도 /api/* 프록시를 타고 실제 클라우드 BE 로 중계되며,
    // 200 응답이라 브라우저 콘솔에 4xx/5xx 에러가 남지 않는다.
    // status code 자체는 무관하고 5xx 만 "BE 죽음" 으로 간주, 네트워크/DNS/TLS 실패만 catch → offline.
    const res = await fetch(`${getBaseUrl()}/api/v1/systeminfo`, {
      method: "GET",
      cache: "no-store",
    });
    return { ok: res.status < 500, status: res.status };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export function BackendStatus() {
  const { t, lang } = useLanguage();
  const query = useQuery({
    queryKey: ["backend-health"],
    queryFn: pingBackend,
    // 온라인이면 60초 간격(스테디 트래픽 완화), 오프라인이면 15초로 좁혀 복구를 빨리 감지.
    // refetchIntervalInBackground 기본 false → 숨은 탭에서는 폴링하지 않음.
    refetchInterval: (query) =>
      query.state.data?.ok === false ? 15_000 : 60_000,
    refetchOnWindowFocus: true,
    retry: 0,
    staleTime: 0,
  });

  const hasResult = query.data !== undefined;
  const isOnline = query.data?.ok === true;
  const status: HealthStatus = !hasResult
    ? "checking"
    : isOnline
      ? "online"
      : "offline";

  const lastChecked = query.dataUpdatedAt
    ? new Date(query.dataUpdatedAt).toLocaleTimeString(LOCALE_BY_LANG[lang])
    : null;

  // 표시용 API base. getBaseUrl() 은 env 미설정 시 window.location.origin 으로 폴백하므로
  // SSR 중에는 확정할 수 없다 → 마운트 후 채운다(툴팁은 클릭해야 열리므로 사용자에겐 항상 채워진 값).
  const [base, setBase] = React.useState("");
  React.useEffect(() => setBase(getBaseUrl()), []);

  const Icon =
    status === "checking" ? Loader2 : status === "online" ? Wifi : WifiOff;

  // 시맨틱 토큰 — online=success, offline=destructive. dark: 팔레트 제거
  const toneClass = {
    online:
      "text-success border-success/20 bg-success/10 hover:bg-success/15",
    offline:
      "text-destructive border-destructive/20 bg-destructive/10 hover:bg-destructive/15",
    checking:
      "text-primary border-primary/20 bg-primary/10 hover:bg-primary/15",
  }[status];

  const label = {
    online: "ONLINE",
    offline: "OFFLINE",
    checking: "CHECKING",
  }[status];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={t("layout.backend-status.backendServerStatus", { status })}
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-md border px-2.5 h-9 text-xs font-mono transition-colors",
            "disabled:opacity-60",
            toneClass
          )}
        >
          <Icon
            className={cn(
              "h-4 w-4 shrink-0",
              (status === "checking" || query.isFetching) && "animate-spin"
            )}
          />
          <span className="hidden sm:inline">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        hideArrow
        className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
      >
        <div className="space-y-1">
          <p className="font-semibold">
            {status === "online"
              ? t("layout.backend-status.backendServerOnline")
              : status === "offline"
                ? t("layout.backend-status.backendServerNotResponding")
                : t("layout.backend-status.checkingBackendStatus")}
          </p>
          <p className="font-mono text-xs opacity-80">{base}</p>
          {query.data?.status ? (
            <p className="text-xs">HTTP {query.data.status}</p>
          ) : null}
          {query.data?.error ? (
            <p className="text-xs text-destructive">{query.data.error}</p>
          ) : null}
          {lastChecked ? (
            <p className="text-xs opacity-70">
              {t("layout.backend-status.lastChecked")}: {lastChecked}
            </p>
          ) : null}
          <p className="text-xs opacity-70">
            {t("layout.backend-status.clickToReCheck")}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
