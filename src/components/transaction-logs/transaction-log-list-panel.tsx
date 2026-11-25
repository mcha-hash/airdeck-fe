"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Globe,
  Loader2,
  AlertTriangle,
  LayoutList,
  TableOfContents,
  RefreshCw,
  ChevronDown,
  Check,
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
import { type Lang, useLanguage } from "@/components/layout/language-provider";
import { formatDateTimeByLang } from "@/lib/tz";
import { useIsMobileView } from "@/hooks/use-mobile";
import { L } from "@/lib/i18n/common";

// 탭으로 노출할 최대 사용자 수 (초과분은 더보기 팝오버로)
const MAX_VISIBLE_USER_TABS = 8;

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
  /** 현재 선택된 사용자 탭 (null = 전체) */
  activeUser?: string | null;
  /** 기간 내 활성 사용자 목록 (건수 포함) */
  activeUsers?: { userId: string; count: number }[];
  /** 탭 필터 적용 전 전체 건수 (탭 배지용) */
  totalCount?: number;
  /** 사용자 탭 변경 콜백 */
  onUserTabChange?: (userId: string | null) => void;
}

function buildColumns(
  lang: Lang,
  t: TFn
): ColumnDef<TransactionLog & { id: string }>[] {
  return [
  {
    header: t("transaction-logs.transaction-log-list-panel.time"),
    cell: (log) => (
      <span className="font-mono text-xs whitespace-nowrap">
        {formatDateTimeByLang(log.time, lang)}
      </span>
    ),
    cellClassName: "text-muted-foreground",
  },
  {
    header: t("transaction-logs.transaction-log-list-panel.action"),
    cell: (log) =>
      log.action ? (
        <StatusBadge config={TRANSACTION_ACTION} value={log.action} />
      ) : null,
  },
  {
    header: t("transaction-logs.transaction-log-list-panel.endpoint"),
    cell: (log) => (
      <span className="font-mono text-xs truncate">{log.endpoint ?? "-"}</span>
    ),
    cellClassName: "max-w-[320px] truncate",
  },
  {
    header: t("transaction-logs.transaction-log-list-panel.target"),
    cell: (log) => (
      <span className="font-mono text-xs truncate">{log.targetId ?? "-"}</span>
    ),
    cellClassName: "max-w-[200px] truncate",
  },
  {
    header: t("transaction-logs.transaction-log-list-panel.user"),
    cell: (log) => log.userId ?? "-",
    cellClassName: "text-xs text-muted-foreground whitespace-nowrap",
  },
  ];
}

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
  activeUser = null,
  activeUsers = [],
  totalCount,
  onUserTabChange,
}: TransactionLogListPanelProps) {
  const { t, lang } = useLanguage();
  const isMobileView = useIsMobileView();
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;
  const columns = buildColumns(lang, t);
  const gridRows = logs.filter(
    (l): l is TransactionLog & { id: string } => Boolean(l.id),
  );

  // 팝오버 열림 상태 + 검색어 상태
  const [overflowOpen, setOverflowOpen] = React.useState(false);
  const [overflowSearch, setOverflowSearch] = React.useState("");

  // 전체 탭에 표시할 건수: 탭 필터 전 기준(totalCount) 또는 현재 logs 길이
  const allCount = totalCount ?? logs.length;
  // 탭 strip 표시 여부: 활성 사용자가 1명 이상일 때
  const showUserTabs = activeUsers.length > 0;

  // 상위 N명 visible + 나머지 overflow 분할.
  // activeUser 가 overflow 에 있으면 visible 마지막 자리와 교체해 항상 화면에 표시(승격).
  const visibleUsers = activeUsers.slice(0, MAX_VISIBLE_USER_TABS);
  const overflowUsers = activeUsers.slice(MAX_VISIBLE_USER_TABS);
  const activeIsInOverflow =
    activeUser !== null && overflowUsers.some((u) => u.userId === activeUser);
  if (activeIsInOverflow && visibleUsers.length === MAX_VISIBLE_USER_TABS) {
    // 마지막 visible 을 overflow 맨 앞으로 밀고, activeUser 항목을 승격
    const promoted = overflowUsers.find((u) => u.userId === activeUser)!;
    const demoted = visibleUsers[MAX_VISIBLE_USER_TABS - 1];
    visibleUsers[MAX_VISIBLE_USER_TABS - 1] = promoted;
    // overflow 에서 promoted 제거, demoted 추가(앞)
    const newOverflow = overflowUsers.filter((u) => u.userId !== activeUser);
    newOverflow.unshift(demoted);
    overflowUsers.length = 0;
    overflowUsers.push(...newOverflow);
  }

  // 팝오버 목록: 검색어 substring 필터(소문자)
  const filteredOverflow = overflowSearch
    ? overflowUsers.filter((u) =>
        u.userId.toLowerCase().includes(overflowSearch.toLowerCase()),
      )
    : overflowUsers;

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <TransactionLogFilters
          onFilter={onFilter}
          endpoints={endpoints}
          actions={actions}
        />

        {/* 사용자 탭 strip — 기간 내 활성 사용자가 있을 때만 표시 */}
        {showUserTabs && (
          <div className="border-b border-border">
            <nav
              className="flex gap-1 overflow-x-auto scrollbar-thin-themed"
              aria-label={t("transaction-logs.transaction-log-list-panel.userFilterTabs")}
            >
              {/* 전체 탭 */}
              <button
                type="button"
                onClick={() => onUserTabChange?.(null)}
                className={
                  activeUser === null
                    ? "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-primary text-primary bg-primary/10 dark:bg-primary/20 dark:text-primary-foreground whitespace-nowrap"
                    : "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/40 whitespace-nowrap"
                }
                data-testid="user-tab-all"
              >
                {t("transaction-logs.transaction-log-list-panel.all")}
                <span
                  className={cn(
                    "text-xs px-1.5 py-0.5 rounded-full",
                    activeUser === null
                      ? "bg-primary/20 text-primary dark:bg-primary/40 dark:text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {allCount}
                </span>
              </button>

              {/* 상위 N 사용자 탭 (승격 포함) */}
              {visibleUsers.map(({ userId, count }) => (
                <button
                  key={userId}
                  type="button"
                  onClick={() => onUserTabChange?.(userId)}
                  className={
                    activeUser === userId
                      ? "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-primary text-primary bg-primary/10 dark:bg-primary/20 dark:text-primary-foreground whitespace-nowrap"
                      : "flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/40 whitespace-nowrap"
                  }
                  data-testid={`user-tab-${userId}`}
                >
                  {userId}
                  <span
                    className={cn(
                      "text-xs px-1.5 py-0.5 rounded-full",
                      activeUser === userId
                        ? "bg-primary/20 text-primary dark:bg-primary/40 dark:text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                </button>
              ))}

              {/* 더보기 버튼 — overflow 가 있을 때만 */}
              {overflowUsers.length > 0 && (
                <Popover open={overflowOpen} onOpenChange={setOverflowOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/40 whitespace-nowrap"
                      data-testid="user-tab-overflow-trigger"
                    >
                      {t("transaction-logs.transaction-log-list-panel.more")}
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                        +{overflowUsers.length}
                      </span>
                      <ChevronDown className="h-3 w-3 opacity-60" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-56 p-2"
                    data-testid="user-tab-overflow-popover"
                  >
                    {/* 검색 Input */}
                    <Input
                      placeholder={t("transaction-logs.transaction-log-list-panel.searchUsers")}
                      value={overflowSearch}
                      onChange={(e) => setOverflowSearch(e.target.value)}
                      className="h-7 text-xs mb-2"
                      data-testid="user-tab-overflow-search"
                    />
                    {/* 스크롤 목록 */}
                    <div className="max-h-60 overflow-y-auto">
                      {filteredOverflow.length === 0 ? (
                        <p className="py-4 text-center text-xs text-muted-foreground">
                          {t("transaction-logs.transaction-log-list-panel.noMatches")}
                        </p>
                      ) : (
                        filteredOverflow.map(({ userId, count }) => (
                          <button
                            key={userId}
                            type="button"
                            onClick={() => {
                              onUserTabChange?.(userId);
                              setOverflowOpen(false);
                              setOverflowSearch("");
                            }}
                            className="flex items-center justify-between w-full px-2 py-1.5 rounded text-sm text-left hover:bg-muted/60 gap-2"
                            data-testid={`user-overflow-item-${userId}`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              {activeUser === userId && (
                                <Check className="h-3 w-3 text-primary shrink-0" />
                              )}
                              <span className="truncate">{userId}</span>
                            </span>
                            <span className="text-xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                              {count}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </nav>
          </div>
        )}

        <div className="flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>
              {!isLoading && !isError
                ? t("transaction-logs.transaction-log-list-panel.logscountTotal", { logsCount: logs.length })
                : ""}
            </span>
            {typeof refetchIntervalMs === "number" && refetchIntervalMs > 0 && (
              <span className="text-xs" title={t("transaction-logs.transaction-log-list-panel.autoRefreshEveryP", { p: Math.round(refetchIntervalMs / 1000) })}>
                · {t("transaction-logs.transaction-log-list-panel.autoPS", { p: Math.round(refetchIntervalMs / 1000) })}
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
                aria-label={t("transaction-logs.transaction-log-list-panel.refresh")}
                title={t("transaction-logs.transaction-log-list-panel.refresh")}
                data-testid="transaction-log-refresh"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isFetching && "animate-spin")}
                />
              </Button>
            )}
            <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
              <Button
                variant={effectiveViewMode === "card" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 max-md:h-10 max-md:w-10"
                onClick={() => onViewModeChange("card")}
                aria-label={t(L.cardView)}
                data-testid="transaction-log-view-card"
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={effectiveViewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2 max-md:h-10 max-md:w-10"
                onClick={() => onViewModeChange("grid")}
                aria-label={t(L.gridView)}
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
                <p className="text-sm">{t("transaction-logs.transaction-log-list-panel.loadingTransactionLogs")}</p>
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
                  {t("transaction-logs.transaction-log-list-panel.failedToLoadLogs")}
                </p>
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
                data-testid="transaction-log-empty"
              >
                <Globe className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm">{t("transaction-logs.transaction-log-list-panel.noTransactionLogsFound")}</p>
              </div>
            </Card>
          ) : effectiveViewMode === "card" ? (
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
