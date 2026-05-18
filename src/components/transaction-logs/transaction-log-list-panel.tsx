"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Globe,
  Loader2,
  AlertTriangle,
  LayoutList,
  TableOfContents,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TransactionLogFilters,
  type TransactionLogFilterValues,
} from "./transaction-log-filters";
import type { TransactionLog } from "@/services/transaction-logs";
import { TransactionLogCard } from "./transaction-log-card";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { StatusBadge } from "@/components/common/status-badge";
import { TRANSACTION_ACTION } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface TransactionLogListPanelProps {
  logs: TransactionLog[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: TransactionLogFilterValues) => void;
  endpoints: string[];
  actions: string[];
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  onSelect: (log: TransactionLog) => void;
  onRefresh?: () => void;
  isFetching?: boolean;
  /** 자동 갱신 주기(밀리초). 0/undefined 이면 표시 안 함. */
  refetchIntervalMs?: number;
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

const columns: ColumnDef<TransactionLog & { id: string }>[] = [
  {
    header: "Time",
    cell: (log) => (
      <span className="font-mono text-xs whitespace-nowrap">
        {formatDateTime(log.time)}
      </span>
    ),
    cellClassName: "text-muted-foreground",
  },
  {
    header: "Action",
    cell: (log) =>
      log.action ? (
        <StatusBadge config={TRANSACTION_ACTION} value={log.action} />
      ) : null,
  },
  {
    header: "Endpoint",
    cell: (log) => (
      <span className="font-mono text-xs truncate">{log.endpoint ?? "-"}</span>
    ),
    cellClassName: "max-w-[320px] truncate",
  },
  {
    header: "Target",
    cell: (log) => (
      <span className="font-mono text-xs truncate">{log.targetId ?? "-"}</span>
    ),
    cellClassName: "max-w-[200px] truncate",
  },
  {
    header: "User",
    cell: (log) => log.userId ?? "-",
    cellClassName: "text-xs text-muted-foreground whitespace-nowrap",
  },
];

export function TransactionLogListPanel({
  logs,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  endpoints,
  actions,
  isLoading,
  isError,
  onRetry,
  onSelect,
  onRefresh,
  isFetching,
  refetchIntervalMs,
}: TransactionLogListPanelProps) {
  const { t } = useLanguage();
  const gridRows = logs.filter(
    (l): l is TransactionLog & { id: string } => Boolean(l.id),
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <TransactionLogFilters
          onFilter={onFilter}
          endpoints={endpoints}
          actions={actions}
        />
        <div className="flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>
              {!isLoading && !isError
                ? t({ ko: `총 ${logs.length}건`, en: `${logs.length} total` })
                : ""}
            </span>
            {typeof refetchIntervalMs === "number" && refetchIntervalMs > 0 && (
              <span className="text-[11px]" title={t({
                ko: `${Math.round(refetchIntervalMs / 1000)}초 마다 자동 갱신`,
                en: `Auto-refresh every ${Math.round(refetchIntervalMs / 1000)}s`,
              })}>
                · {t({
                  ko: `${Math.round(refetchIntervalMs / 1000)}초 자동 갱신`,
                  en: `auto ${Math.round(refetchIntervalMs / 1000)}s`,
                })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={onRefresh}
                disabled={isFetching}
                aria-label={t({ ko: "새로고침", en: "Refresh" })}
                title={t({ ko: "새로고침", en: "Refresh" })}
                data-testid="transaction-log-refresh"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
                />
              </Button>
            )}
            <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
              <Button
                variant={viewMode === "card" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => onViewModeChange("card")}
                aria-label="Card view"
                data-testid="transaction-log-view-card"
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => onViewModeChange("grid")}
                aria-label="Grid view"
                data-testid="transaction-log-view-grid"
              >
                <TableOfContents className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {isLoading ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="transaction-log-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">Loading transaction logs…</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="transaction-log-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t({
                    ko: "로그를 불러오지 못했습니다.",
                    en: "Failed to load logs.",
                  })}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t({ ko: "다시 시도", en: "Retry" })}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : logs.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="transaction-log-empty"
              >
                <Globe className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm">No transaction logs found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={logs}
              pageSize={20}
              renderItem={(log) => (
                <TransactionLogCard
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
