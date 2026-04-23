"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ScrollText,
  Loader2,
  AlertTriangle,
  CheckCheck,
} from "lucide-react";
import {
  EventLogFilters,
  type EventLogFilterValues,
} from "./event-log-filters";
import {
  useMarkAllEventLogsRead,
  type SystemEventLog,
} from "@/services/event-logs";
import { EventLogCard } from "./event-log-card";

interface EventLogListPanelProps {
  logs: SystemEventLog[];
  selectedId: string | null;
  onFilter: (filters: EventLogFilterValues) => void;
  onSelect: (log: SystemEventLog) => void;
  categories: string[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function EventLogListPanel({
  logs,
  selectedId,
  onFilter,
  onSelect,
  categories,
  isLoading,
  isError,
  onRetry,
}: EventLogListPanelProps) {
  const markAllRead = useMarkAllEventLogsRead();
  const unreadIds = React.useMemo(
    () =>
      logs
        .filter((l) => l.isRead === false && typeof l.id === "string")
        .map((l) => l.id as string),
    [logs]
  );

  const handleMarkAllRead = () => {
    if (unreadIds.length === 0) return;
    markAllRead.mutate(unreadIds, {
      onSuccess: () =>
        toast.success(`${unreadIds.length}건 읽음 처리되었습니다.`),
    });
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <EventLogFilters onFilter={onFilter} categories={categories} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError ? `총 ${logs.length}건` : ""}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleMarkAllRead}
            disabled={unreadIds.length === 0 || markAllRead.isPending}
            data-testid="event-log-mark-all-read"
          >
            {markAllRead.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
            )}
            모두 읽음{unreadIds.length > 0 ? ` (${unreadIds.length})` : ""}
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2">
          {isLoading ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="event-log-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">Loading event logs…</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="event-log-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">로그를 불러오지 못했습니다.</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    다시 시도
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : logs.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="event-log-empty"
              >
                <ScrollText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No event logs found</p>
              </div>
            </Card>
          ) : (
            logs.map((log) => (
              <EventLogCard
                key={log.id}
                log={log}
                isSelected={selectedId === log.id}
                onSelect={onSelect}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
