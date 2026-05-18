"use client";

import * as React from "react";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { TransactionLogListPanel } from "@/components/transaction-logs/transaction-log-list-panel";
import { TransactionLogDetailPanel } from "@/components/transaction-logs/transaction-log-detail-panel";
import type { TransactionLog } from "@/services/transaction-logs";
import {
  useTransactionLogList,
  useTransactionLogEndpoints,
  useTransactionLogActions,
  type TransactionLogSearchParams,
  type TransactionAction,
} from "@/services/transaction-logs";
import type { TransactionLogFilterValues } from "@/components/transaction-logs/transaction-log-filters";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2, Globe } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";

function toIsoDate(d: Date | undefined): string | undefined {
  if (!d) return undefined;
  return d.toISOString();
}

const TRANSACTION_ACTIONS: TransactionAction[] = [
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
];

function isTransactionAction(v: unknown): v is TransactionAction {
  return (
    typeof v === "string" &&
    (TRANSACTION_ACTIONS as string[]).includes(v as string)
  );
}

export default function TransactionLogsPageClient() {
  const { t } = useLanguage();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(55);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [selectedLog, setSelectedLog] = React.useState<TransactionLog | null>(
    null,
  );
  const [filters, setFilters] = React.useState<TransactionLogFilterValues>({});

  const queryParams: TransactionLogSearchParams = {
    endpoint: filters.endpoint || undefined,
    action: isTransactionAction(filters.action) ? filters.action : undefined,
    from: toIsoDate(filters.range?.from),
    to: toIsoDate(filters.range?.to),
  };

  const {
    data: logs = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTransactionLogList(queryParams);
  const { data: endpoints = [] } = useTransactionLogEndpoints();
  const { data: actions = TRANSACTION_ACTIONS } = useTransactionLogActions();

  // 키워드 필터 — BE 미지원, 클라이언트 사이드
  let filtered = [...logs];
  if (filters.keyword) {
    const q = filters.keyword.toLowerCase();
    filtered = filtered.filter((l) => {
      return (
        (l.endpoint ?? "").toLowerCase().includes(q) ||
        (l.targetId ?? "").toLowerCase().includes(q) ||
        (l.userId ?? "").toLowerCase().includes(q)
      );
    });
  }
  // 최신순 정렬
  filtered.sort((a, b) => {
    const aT = a.time ? new Date(a.time).getTime() : 0;
    const bT = b.time ? new Date(b.time).getTime() : 0;
    return bT - aT;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-muted-foreground">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-3">Failed to load transaction logs</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            {t({ ko: "다시 시도", en: "Retry" })}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={35}
          maxWidth={70}
          leftPanel={
            <TransactionLogListPanel
              logs={filtered}
              selectedId={selectedLog?.id ?? null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={setFilters}
              endpoints={endpoints}
              actions={actions as string[]}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => refetch()}
              onSelect={setSelectedLog}
              onRefresh={() => refetch()}
              isFetching={isFetching}
              refetchIntervalMs={30_000}
            />
          }
          rightPanel={
            selectedLog ? (
              <TransactionLogDetailPanel
                log={selectedLog}
                onClose={() => setSelectedLog(null)}
                onSelectLog={setSelectedLog}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <Globe className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">
                    {t({
                      ko: "선택된 트랜잭션 없음",
                      en: "No Transaction Selected",
                    })}
                  </p>
                  <p className="text-xs">
                    {t({
                      ko: "리스트에서 로그를 선택하면 상세 정보가 표시됩니다",
                      en: "Select a log from the list to view details",
                    })}
                  </p>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}
