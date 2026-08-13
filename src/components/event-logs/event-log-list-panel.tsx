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
  LayoutList,
  TableOfContents,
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
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import { EVENT_SEVERITY } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { formatDateTimeByLang } from "@/lib/tz";
import { useIsMobileView } from "@/hooks/use-mobile";
import { L } from "@/lib/i18n/common";

interface EventLogListPanelProps {
  logs: SystemEventLog[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: EventLogFilterValues) => void;
  onSelect: (log: SystemEventLog) => void;
  categories: string[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

function buildColumns(
  lang: "ko" | "en",
  t: (m: { ko: string; en: string }) => string
): ColumnDef<SystemEventLog & { id: string }>[] {
  return [
  {
    header: t({ ko: "수행일시", en: "Time" }),
    cell: (log) => (
      <span className="font-mono text-xs whitespace-nowrap">
        {formatDateTimeByLang(log.actionAt, lang)}
      </span>
    ),
    cellClassName: "text-muted-foreground",
  },
  {
    header: t({ ko: "심각도", en: "Severity" }),
    cell: (log) =>
      log.severity ? (
        <StatusBadge
          config={EVENT_SEVERITY}
          value={(log.severity ?? "").toUpperCase()}
        />
      ) : null,
  },
  {
    header: t({ ko: "카테고리", en: "Category" }),
    cell: (log) =>
      log.eventCategory ? (
        <Badge variant="secondary" className="text-xs h-5">
          {log.eventCategory}
        </Badge>
      ) : (
        "-"
      ),
  },
  {
    header: t({ ko: "제목", en: "Title" }),
    cell: (log) => (
      <div className="flex items-center gap-1.5 min-w-0">
        {log.isRead === false && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-info flex-none"
            aria-label="unread"
          />
        )}
        <span className="truncate">{log.title ?? "-"}</span>
      </div>
    ),
    cellClassName: "max-w-[280px] truncate",
  },
  {
    header: t({ ko: "수행자", en: "By" }),
    cell: (log) => log.actionBy ?? "-",
    cellClassName: "text-xs text-muted-foreground whitespace-nowrap",
  },
  ];
}

export function EventLogListPanel({
  logs,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  categories,
  isLoading,
  isError,
  onRetry,
}: EventLogListPanelProps) {
  const { t, lang } = useLanguage();
  const isMobileView = useIsMobileView();
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;
  const columns = buildColumns(lang, t);
  const markAllRead = useMarkAllEventLogsRead();
  const unreadIds = logs
    .filter((l) => l.isRead === false && typeof l.id === "string")
    .map((l) => l.id as string);

  const gridRows = logs.filter(
    (l): l is SystemEventLog & { id: string } => Boolean(l.id)
  );

  const handleMarkAllRead = () => {
    if (unreadIds.length === 0) return;
    markAllRead.mutate(unreadIds, {
      onSuccess: () =>
        toast.success(t({ ko: `${unreadIds.length}건 읽음 처리되었습니다.`, en: `${unreadIds.length} item(s) marked as read.` })),
    });
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <EventLogFilters onFilter={onFilter} categories={categories} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t({ ko: `총 ${logs.length}건`, en: `${logs.length} total` })
              : ""}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
              <Button
                variant={effectiveViewMode === "card" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 max-md:h-10 max-md:w-10"
                onClick={() => onViewModeChange("card")}
                aria-label="Card view"
                data-testid="event-log-view-card"
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={effectiveViewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 max-md:h-10 max-md:w-10"
                onClick={() => onViewModeChange("grid")}
                aria-label="Grid view"
                data-testid="event-log-view-grid"
              >
                <TableOfContents className="h-3.5 w-3.5" />
              </Button>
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
              {t({ ko: "모두 읽음", en: "Mark all as read" })}{unreadIds.length > 0 ? ` (${unreadIds.length})` : ""}
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {isLoading ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="event-log-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">{t({ ko: "이벤트 로그 불러오는 중…", en: "Loading event logs…" })}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="event-log-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t({ ko: "로그를 불러오지 못했습니다.", en: "Failed to load logs." })}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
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
                <ScrollText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm">{t({ ko: "등록된 이벤트 로그가 없습니다", en: "No event logs found" })}</p>
              </div>
            </Card>
          ) : effectiveViewMode === "card" ? (
            <PaginatedList
              items={logs}
              pageSize={20}
              renderItem={(log) => (
                <EventLogCard
                  key={log.id}
                  log={log}
                  isSelected={selectedId === log.id}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={gridRows}
              columns={columns}
              selectedId={selectedId}
              onRowClick={onSelect}
              pageSize={20}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
