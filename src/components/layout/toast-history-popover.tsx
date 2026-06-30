"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Bell, Trash2, Info } from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useToastHistoryStore,
  type ToastLevel,
} from "@/store/use-toast-history-store";

// 레벨별 색 설정 — 좌측 컬러 바 금지, dot + 좌측 보더 틴트 패턴. 시맨틱 토큰 사용
const LEVEL_CONFIG: Record<
  ToastLevel,
  { dot: string; border: string; bg: string }
> = {
  success: {
    dot: "bg-success",
    border: "border-l-success/40",
    bg: "hover:bg-success/5",
  },
  error: {
    dot: "bg-destructive",
    border: "border-l-destructive/40",
    bg: "hover:bg-destructive/5",
  },
  warning: {
    dot: "bg-warning",
    border: "border-l-warning/40",
    bg: "hover:bg-warning/5",
  },
  info: {
    dot: "bg-info",
    border: "border-l-info/40",
    bg: "hover:bg-info/5",
  },
  message: {
    // 중립 메시지 — muted-foreground dot
    dot: "bg-muted-foreground",
    border: "border-l-muted-foreground/40",
    bg: "hover:bg-muted/40",
  },
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export function ToastHistoryPopover() {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);

  // SSR/hydration mismatch 방지 — sessionStorage는 서버에서 비어있음
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const entries = useToastHistoryStore((s) => s.entries);
  const lastSeenAt = useToastHistoryStore((s) => s.lastSeenAt);
  const markSeen = useToastHistoryStore((s) => s.markSeen);
  const clear = useToastHistoryStore((s) => s.clear);

  // 새 알림 개수: lastSeenAt 이후에 들어온 항목
  const newCount = mounted
    ? entries.filter((e) => e.ts > lastSeenAt).length
    : 0;

  const total = entries.length;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      markSeen();
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t({ ko: "알림 기록", en: "Notification history" })}
          className={cn(
            "relative",
            open && "bg-primary/10 text-primary hover:bg-primary/15"
          )}
          data-testid="toast-history-popover-trigger"
        >
          <Bell className="w-5 h-5" />
          {mounted && newCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs font-bold min-w-[18px] h-[18px] px-1 ring-2 ring-background"
              aria-label={`${newCount} new`}
              data-testid="toast-history-popover-badge"
            >
              {newCount > 99 ? "99+" : newCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[380px] p-0"
        data-testid="toast-history-popover-content"
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">
              {t({ ko: "알림 기록", en: "Notifications" })}
            </h3>
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className="text-muted-foreground hover:text-foreground cursor-help"
                  data-testid="toast-history-popover-info"
                >
                  <Info className="h-3.5 w-3.5" />
                </span>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
              >
                <div className="space-y-1">
                  <p className="font-semibold">
                    {t({ ko: "알림 보관 정책", en: "Retention policy" })}
                  </p>
                  <p className="text-xs opacity-80">
                    {t({
                      ko: "사용자별 최근 50개까지 보관",
                      en: "Keeps up to 50 recent entries per user",
                    })}
                  </p>
                  <p className="text-xs opacity-70">
                    {t({
                      ko: "탭을 닫으면 모두 삭제됩니다",
                      en: "Cleared when the tab is closed",
                    })}
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
          {total > 0 && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={clear}
              aria-label={t({ ko: "알림 기록 비우기", en: "Clear notifications" })}
              title={t({ ko: "비우기", en: "Clear" })}
              data-testid="toast-history-popover-clear"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        {/* 본문 */}
        <div className="max-h-[420px]">
          {total === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-10 text-muted-foreground"
              data-testid="toast-history-popover-empty"
            >
              <Bell className="h-8 w-8 opacity-40 mb-2" />
              <p className="text-xs">
                {t({
                  ko: "최근 알림이 없습니다.",
                  en: "No recent notifications.",
                })}
              </p>
            </div>
          ) : (
            <ScrollArea className="h-[420px]">
              <ul className="divide-y divide-border">
                {entries.map((entry) => {
                  const cfg = LEVEL_CONFIG[entry.level] ?? LEVEL_CONFIG.message;
                  const isNew = entry.ts > lastSeenAt;
                  return (
                    <li
                      key={entry.id}
                      className={cn(
                        "pl-3 pr-4 py-2.5 border-l-2 transition-colors",
                        cfg.border,
                        cfg.bg,
                        isNew && "bg-primary/5 dark:bg-primary/10"
                      )}
                      data-testid={`toast-history-popover-row-${entry.id}`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {/* 레벨 dot */}
                        <span
                          className={cn(
                            "mt-1 h-2 w-2 rounded-full flex-none",
                            cfg.dot
                          )}
                          aria-hidden
                        />
                        {/* 메시지 + 시각 */}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs leading-snug break-words line-clamp-2">
                            {entry.message}
                          </p>
                          <p className="text-xs font-mono text-muted-foreground">
                            {formatTime(entry.ts)}
                          </p>
                        </div>
                        {/* 새 알림 표시 dot — info 토큰 */}
                        {isNew && (
                          <span
                            className="mt-1 h-1.5 w-1.5 rounded-full bg-info flex-none"
                            aria-label="new"
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </div>

        {/* 푸터 */}
        {total > 0 && (
          <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            {t({
              ko: `전체 ${total}건 · 스크롤로 전체 알림 확인`,
              en: `${total} total · scroll to view all`,
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
