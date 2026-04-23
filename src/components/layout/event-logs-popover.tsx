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
} from "lucide-react";
import { useEventLogList } from "@/services/event-logs";
import { StatusBadge } from "@/components/common/status-badge";
import { EVENT_SEVERITY } from "@/lib/status";
import { cn } from "@/lib/utils";

const MAX_PREVIEW = 8;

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
  const [open, setOpen] = React.useState(false);
  const { data, isLoading, isError } = useEventLogList();

  const sorted = React.useMemo(() => {
    const arr = [...(data ?? [])];
    arr.sort((a, b) => {
      const aT = a.actionAt ? new Date(a.actionAt).getTime() : 0;
      const bT = b.actionAt ? new Date(b.actionAt).getTime() : 0;
      return bT - aT;
    });
    return arr;
  }, [data]);

  const preview = sorted.slice(0, MAX_PREVIEW);
  const total = data?.length ?? 0;
  const unread = (data ?? []).filter((l) => l.isRead === false).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Event Logs"
          className="relative"
          data-testid="event-logs-popover-trigger"
        >
          <ScrollText className="w-5 h-5" />
          {unread > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[11px] font-bold min-w-[18px] h-[18px] px-1 ring-2 ring-background"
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
                className="text-[10px] h-5 bg-blue-500/10 text-blue-600 border-blue-500/20"
              >
                {unread} unread
              </Badge>
            )}
          </div>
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

        <div className="max-h-[420px]">
          {isLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <AlertTriangle className="h-6 w-6 text-destructive mb-2" />
              <p className="text-xs">로그를 불러오지 못했습니다.</p>
            </div>
          ) : preview.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-10 text-muted-foreground"
              data-testid="event-logs-popover-empty"
            >
              <ScrollText className="h-8 w-8 opacity-40 mb-2" />
              <p className="text-xs">최근 이벤트가 없습니다.</p>
            </div>
          ) : (
            <ScrollArea className="h-[320px]">
              <ul className="divide-y divide-border">
                {preview.map((log) => {
                  const isUnread = log.isRead === false;
                  return (
                    <li
                      key={log.id}
                      className={cn(
                        "px-4 py-2.5 flex items-start gap-2 hover:bg-muted/40 transition-colors",
                        isUnread && "bg-blue-500/5"
                      )}
                      data-testid={`event-logs-popover-row-${log.id}`}
                    >
                      <div className="flex-none mt-0.5">
                        {log.severity ? (
                          <StatusBadge
                            config={EVENT_SEVERITY}
                            value={(log.severity ?? "").toUpperCase()}
                          />
                        ) : (
                          <Badge variant="outline" className="text-[10px] h-5">
                            -
                          </Badge>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-medium truncate">
                            {log.title ?? log.eventType ?? "(no title)"}
                          </p>
                          {isUnread && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-blue-500 flex-none"
                              aria-label="unread"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          {log.actionBy && (
                            <span className="truncate">by {log.actionBy}</span>
                          )}
                          <span className="font-mono ml-auto flex-none">
                            {formatTime(log.actionAt)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </div>

        {total > MAX_PREVIEW && (
          <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
            최신순 {MAX_PREVIEW}건 표시 · 전체 {total}건 (View All 에서 확인)
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
