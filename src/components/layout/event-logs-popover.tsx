"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  ScrollText,
  ArrowRight,
  Loader2,
  AlertTriangle,
  Check,
  CheckCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  useEventLogList,
  useMarkEventLogRead,
  useMarkAllEventLogsRead,
} from "@/services/event-logs";
import { StatusBadge } from "@/components/common/status-badge";
import { EVENT_SEVERITY } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

function formatTime(iso: string | undefined): string {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    const h = String(d.getHours()).padStart(2, "0");
    const m = String(d.getMinutes()).padStart(2, "0");
    return `${h}:${m}`;
  } catch {
    return "-";
  }
}

export function EventLogsPopover() {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);
  const { data, isLoading, isError } = useEventLogList();
  const markRead = useMarkEventLogRead();

  const arr = [...(data ?? [])];
  arr.sort((a, b) => {
    const aT = a.actionAt ? new Date(a.actionAt).getTime() : 0;
    const bT = b.actionAt ? new Date(b.actionAt).getTime() : 0;
    return bT - aT;
  });
  const sorted = arr;

  const total = sorted.length;
  const unreadIds = (data ?? [])
    .filter((l) => l.isRead === false && typeof l.id === "string")
    .map((l) => l.id as string);
  const unread = unreadIds.length;
  const markAllRead = useMarkAllEventLogsRead();

  const handleMarkRead = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    markRead.mutate(
      { id, isRead: true },
      {
        onSuccess: () => toast.success(t({ ko: "읽음 처리되었습니다.", en: "Marked as read." })),
      }
    );
  };

  const handleMarkAllRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (unreadIds.length === 0) return;
    markAllRead.mutate(unreadIds, {
      onSuccess: () =>
        toast.success(t({ ko: `${unreadIds.length}건 읽음 처리되었습니다.`, en: `${unreadIds.length} item(s) marked as read.` })),
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Event Logs"
          className={cn(
            "relative",
            open && "bg-primary/10 text-primary hover:bg-primary/15"
          )}
          data-testid="event-logs-popover-trigger"
        >
          <ScrollText className="w-5 h-5" />
          {unread > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs font-bold min-w-[18px] h-[18px] px-1 ring-2 ring-background"
              aria-label={`${unread} unread`}
              data-testid="event-logs-popover-badge"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[380px] p-0"
        data-testid="event-logs-popover-content"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Event Logs</h3>
            {unread > 0 && (
              <Badge
                variant="outline"
                className="text-xs h-5 bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30"
              >
                {unread} unread
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unread > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleMarkAllRead}
                disabled={markAllRead.isPending}
                aria-label={t({ ko: "모두 읽음", en: "Mark all as read" })}
                title={t({ ko: "모두 읽음", en: "Mark all as read" })}
                data-testid="event-logs-popover-mark-all-read"
              >
                {markAllRead.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
              </Button>
            )}
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => setOpen(false)}
              data-testid="event-logs-popover-view-all"
            >
              <Link href="/event-logs">
                View All
                <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="max-h-[420px]">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <AlertTriangle className="h-6 w-6 text-destructive mb-2" />
              <p className="text-xs">{t({ ko: "로그를 불러오지 못했습니다.", en: "Failed to load logs." })}</p>
            </div>
          ) : sorted.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-10 text-muted-foreground"
              data-testid="event-logs-popover-empty"
            >
              <ScrollText className="h-8 w-8 opacity-40 mb-2" />
              <p className="text-xs">{t({ ko: "최근 이벤트가 없습니다.", en: "No recent events." })}</p>
            </div>
          ) : (
            <ScrollArea className="h-[420px]">
              <ul className="divide-y divide-border">
                {sorted.map((log) => {
                  const isUnread = log.isRead === false;
                  return (
                    <li
                      key={log.id}
                      className={cn(
                        "pl-4 pr-5 py-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 hover:bg-muted/40 transition-colors",
                        isUnread && "bg-blue-500/5 dark:bg-blue-500/15"
                      )}
                      data-testid={`event-logs-popover-row-${log.id}`}
                    >
                      <div className="mt-0.5">
                        {log.severity ? (
                          <StatusBadge
                            config={EVENT_SEVERITY}
                            value={(log.severity ?? "").toUpperCase()}
                          />
                        ) : (
                          <Badge variant="outline" className="text-xs h-5">
                            -
                          </Badge>
                        )}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-xs font-medium truncate min-w-0">
                            {log.title ?? log.eventType ?? "(no title)"}
                          </p>
                          {isUnread && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-blue-500 flex-none"
                              aria-label="unread"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
                          {log.actionBy && (
                            <span className="truncate">by {log.actionBy}</span>
                          )}
                          <span className="font-mono ml-auto flex-none">
                            {formatTime(log.actionAt)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center">
                        {isUnread && log.id ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-blue-600 hover:bg-blue-500/10 dark:hover:text-blue-400 dark:hover:bg-blue-500/20"
                            onClick={(e) => handleMarkRead(e, log.id!)}
                            disabled={markRead.isPending}
                            aria-label={t({ ko: "읽음 처리", en: "Mark as read" })}
                            title={t({ ko: "읽음 처리", en: "Mark as read" })}
                            data-testid={`event-logs-popover-mark-read-${log.id}`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </div>

        {total > 0 && (
          <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            {t({
              ko: `전체 ${total}건 · 스크롤로 전체 로그 확인`,
              en: `${total} total · scroll to view all logs`,
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
