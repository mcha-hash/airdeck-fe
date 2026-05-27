"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useDailyFlightLogStore } from "@/store/use-daily-flight-log-store";
import {
  useDailyFlightLogList,
  useDeleteDailyFlightLog,
  DailyFlightLog,
  DailyFlightLogListParams,
} from "@/services/daily-flight-log";
import { DailyFlightLogCard } from "./daily-flight-log-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { LayoutList, TableOfContents, FileText, Trash2 } from "lucide-react";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { isWithinInterval, parseISO } from "date-fns";
import { useLanguage } from "@/components/layout/language-provider";
import { DailyFlightLogFilters } from "./daily-flight-log-filters";
import { cn } from "@/lib/utils";

export function DailyFlightLogListPanel() {
  const { t } = useLanguage();
  const { selectedLog, setSelectedLog } = useDailyFlightLogStore();
  const [deleteTarget, setDeleteTarget] = useState<DailyFlightLog | null>(null);
  const deleteMutation = useDeleteDailyFlightLog();

  const requestDelete = (log: DailyFlightLog) => setDeleteTarget(log);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.id) {
      toast.error(t({ ko: "삭제 대상 정보 부족", en: "Missing target info" }));
      return;
    }
    try {
      await deleteMutation.mutateAsync(target.id);
      toast.success(t({ ko: "삭제 완료", en: "Deleted" }));
      if (selectedLog?.id === target.id) setSelectedLog(null);
    } catch (err) {
      toast.error(t({ ko: "삭제 실패", en: "Delete failed" }));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

  const columns: ColumnDef<DailyFlightLog>[] = [
    {
      header: t({ ko: "날짜", en: "Date" }),
      accessorKey: "logDate",
      cellClassName: "font-mono font-medium",
    },
    {
      header: t({ ko: "ID", en: "ID" }),
      accessorKey: "id",
      cellClassName: "text-xs font-mono text-muted-foreground",
    },
    {
      header: t({ ko: "전체 편수", en: "Total Flights" }),
      accessorKey: "totalFlights",
    },
    {
      header: t({ ko: "완료", en: "Completed" }),
      accessorKey: "completedFlights",
    },
    {
      header: t({ ko: "취소", en: "Cancelled" }),
      cell: (log) => {
        const v = log.cancelledFlights ?? 0;
        return (
          <span className={cn("font-mono text-xs", v > 0 ? "text-destructive font-semibold" : "text-muted-foreground")}>
            {v}
          </span>
        );
      },
    },
    {
      header: t({ ko: "지연", en: "Delayed" }),
      cell: (log) => {
        const v = log.delayedFlights ?? 0;
        return (
          <span className={cn("font-mono text-xs", v > 0 ? "text-warning font-semibold" : "text-muted-foreground")}>
            {v}
          </span>
        );
      },
    },
    {
      header: t({ ko: "당직 디스패처", en: "Duty Dispatcher" }),
      accessorKey: "dutyDispatcher",
    },
    {
      header: t({ ko: "수정일", en: "Updated At" }),
      cell: (log) =>
        log.updatedAt ? new Date(log.updatedAt).toLocaleDateString() : "-",
    },
    {
      header: "",
      cell: (log) => (
        <div className="text-right">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={(e) => {
              e.stopPropagation();
              requestDelete(log);
            }}
            title={t({ ko: "삭제", en: "Delete" })}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
      headerClassName: "w-12",
    },
  ];
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});

  // BE query params — 날짜 범위 필터는 클라이언트 사이드 처리 (dateRange 객체)
  const listParams: DailyFlightLogListParams = {};
  const { data: logs = [], isLoading } = useDailyFlightLogList(listParams);

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const dateRange = filters.dateRange;
  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
  const dispatcherSearch =
    typeof filters.modifier === "string" ? filters.modifier : undefined;

  const filteredLogs = logs.filter((log) => {
    if ((drFrom || drTo) && log.logDate) {
      const logDate = parseISO(log.logDate);
      const from = drFrom;
      const to = drTo ?? from;
      if (from && to) {
        if (!isWithinInterval(logDate, { start: from, end: to })) {
          return false;
        }
      }
    }

    if (dispatcherSearch) {
      const search = dispatcherSearch.toLowerCase();
      if (
        !log.dutyDispatcher?.toLowerCase().includes(search) &&
        !log.dutyManager?.toLowerCase().includes(search)
      ) {
        return false;
      }
    }

    return true;
  });

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t({ ko: "일간 비행 일지", en: "Daily Flight Log" })}
          </h2>
        </div>

        <DailyFlightLogFilters onFilter={setFilters} />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-1">
        <div className="space-y-3 pb-4">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "비행 일지 없음", en: "No flight logs found" })}
                </p>
                <p className="text-xs">
                  {t({
                    ko: "필터를 조정해보세요",
                    en: "Try adjusting your filters",
                  })}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {filteredLogs.map((log) => (
                <DailyFlightLogCard
                  key={log.id}
                  log={log}
                  isSelected={selectedLog?.id === log.id}
                  onClick={() => setSelectedLog(log)}
                  onDelete={() => requestDelete(log)}
                />
              ))}
            </div>
          ) : (
            <div className="bg-background rounded-lg">
              <DataTable
                data={filteredLogs.map((l) => ({ ...l, id: l.id ?? "" }))}
                columns={columns as ColumnDef<DailyFlightLog & { id: string }>[]}
                selectedId={selectedLog?.id ?? null}
                onRowClick={(row) => {
                  const found = filteredLogs.find((l) => l.id === row.id);
                  if (found) setSelectedLog(found);
                }}
              />
            </div>
          )}
        </div>
      </ScrollArea>

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        type="danger"
        title={t({ ko: "일간 비행 일지 삭제", en: "Delete Daily Flight Log" })}
        description={
          deleteTarget ? (
            <>
              {t({
                ko: "다음 일지를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
                en: "Delete the following daily flight log? This action cannot be undone.",
              })}
              <div className="mt-3 rounded-md border bg-muted/30 p-2 text-sm space-y-0.5">
                <div className="font-mono font-semibold">
                  {deleteTarget.logDate ?? "-"}
                </div>
                {deleteTarget.dutyDispatcher && (
                  <div className="font-mono text-xs text-muted-foreground truncate">
                    {deleteTarget.dutyDispatcher}
                  </div>
                )}
              </div>
            </>
          ) : (
            ""
          )
        }
        confirmText={t({ ko: "삭제", en: "Delete" })}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
