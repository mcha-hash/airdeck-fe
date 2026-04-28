"use client";

import * as React from "react";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { EventLogListPanel } from "@/components/event-logs/event-log-list-panel";
import { EventLogDetailPanel } from "@/components/event-logs/event-log-detail-panel";
import type { SystemEventLog } from "@/services/event-logs";
import { useEventLogList } from "@/services/event-logs";
import type { EventLogFilterValues } from "@/components/event-logs/event-log-filters";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2, ScrollText } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";

export default function EventLogsPageClient() {
  const { t } = useLanguage();
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(55);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");
  const [selectedLog, setSelectedLog] = React.useState<SystemEventLog | null>(
    null
  );
  const [filters, setFilters] = React.useState<EventLogFilterValues>({});

  const { data: logs = [], isLoading, isError, refetch } = useEventLogList();

  // 클라이언트 사이드 필터링 — BE 는 필터 파라미터 미지원
  const filtered = React.useMemo(() => {
    let result = [...logs];
    if (filters.keyword) {
      const q = filters.keyword.toLowerCase();
      result = result.filter((l) => {
        return (
          (l.title ?? "").toLowerCase().includes(q) ||
          (l.description ?? "").toLowerCase().includes(q) ||
          (l.sourceTable ?? "").toLowerCase().includes(q) ||
          (l.actionBy ?? "").toLowerCase().includes(q)
        );
      });
    }
    if (filters.severity && filters.severity !== "All") {
      result = result.filter(
        (l) => (l.severity ?? "").toUpperCase() === filters.severity
      );
    }
    if (filters.eventCategory && filters.eventCategory !== "All") {
      result = result.filter(
        (l) => l.eventCategory === filters.eventCategory
      );
    }
    // 최신순 정렬
    result.sort((a, b) => {
      const aT = a.actionAt ? new Date(a.actionAt).getTime() : 0;
      const bT = b.actionAt ? new Date(b.actionAt).getTime() : 0;
      return bT - aT;
    });
    return result;
  }, [logs, filters]);

  const categories = React.useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.eventCategory) set.add(l.eventCategory);
    }
    return Array.from(set).sort();
  }, [logs]);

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
          <p className="text-sm mb-3">Failed to load event logs</p>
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
            <EventLogListPanel
              logs={filtered}
              selectedId={selectedLog?.id ?? null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={setFilters}
              onSelect={setSelectedLog}
              categories={categories}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => refetch()}
            />
          }
          rightPanel={
            selectedLog ? (
              <EventLogDetailPanel
                logId={selectedLog.id ?? null}
                initialLog={selectedLog}
                onClose={() => setSelectedLog(null)}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 opacity-50">
                    <ScrollText className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium mb-2">{t({ ko: "선택된 이벤트 없음", en: "No Event Selected" })}</p>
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
