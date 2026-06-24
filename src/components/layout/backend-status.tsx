"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Wifi, WifiOff, Loader2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

type HealthStatus = "online" | "offline" | "checking";

interface PingResult {
  ok: boolean;
  status?: number;
  error?: string;
}

async function pingBackend(): Promise<PingResult> {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) return { ok: false, error: "NEXT_PUBLIC_API_BASE_URL 미설정" };
  try {
    // 가벼운 live check — 인증 불필요 공개 메타 엔드포인트(systeminfo, 200) 를 핑.
    // dev 프록시 모드(base=FE 출처)에서도 /api/* 프록시를 타고 실제 클라우드 BE 로 중계되며,
    // 200 응답이라 브라우저 콘솔에 4xx/5xx 에러가 남지 않는다.
    // status code 자체는 무관하고 5xx 만 "BE 죽음" 으로 간주, 네트워크/DNS/TLS 실패만 catch → offline.
    const res = await fetch(`${base.replace(/\/$/, "")}/api/v1/systeminfo`, {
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
  const { t } = useLanguage();
  const query = useQuery({
    queryKey: ["backend-health"],
    queryFn: pingBackend,
    refetchInterval: 30_000, // 30초마다 자동 체크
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
    ? new Date(query.dataUpdatedAt).toLocaleTimeString("ko-KR")
    : null;

  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "(NEXT_PUBLIC_API_BASE_URL 미설정)";

  const Icon =
    status === "checking" ? Loader2 : status === "online" ? Wifi : WifiOff;

  // style-guide §3 시맨틱 색상 — CONFIRMED(green-600) / CANCELED(red-600) / In Progress(primary)
  const toneClass = {
    online:
      "text-green-600 border-green-500/20 bg-green-500/10 hover:bg-green-500/15 dark:text-green-400 dark:border-green-500/30 dark:bg-green-500/20 dark:hover:bg-green-500/25",
    offline:
      "text-red-600 border-red-500/20 bg-red-500/10 hover:bg-red-500/15 dark:text-red-400 dark:border-red-500/30 dark:bg-red-500/20 dark:hover:bg-red-500/25",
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
          aria-label={`백엔드 서버 상태: ${status}`}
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
              ? "백엔드 서버 정상"
              : status === "offline"
                ? "백엔드 서버 응답 없음"
                : "백엔드 상태 확인 중..."}
          </p>
          <p className="font-mono text-xs opacity-80">{base}</p>
          {query.data?.status ? (
            <p className="text-xs">HTTP {query.data.status}</p>
          ) : null}
          {query.data?.error ? (
            <p className="text-xs text-red-300">{query.data.error}</p>
          ) : null}
          {lastChecked ? (
            <p className="text-xs opacity-70">
              {t({ ko: "마지막 체크", en: "Last checked" })}: {lastChecked}
            </p>
          ) : null}
          <p className="text-xs opacity-70">
            {t({ ko: "클릭 시 즉시 재확인 (자동 30초)", en: "Click to re-check now (auto every 30s)" })}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
