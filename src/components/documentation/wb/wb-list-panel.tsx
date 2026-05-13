"use client";

import { useState } from "react";
import { useWbStore } from "@/store/use-wb-store";
import { useDocumentGlobalList, type Document } from "@/services/documents";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { WbCard } from "./wb-card";
import { WbFilters } from "./wb-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { LayoutList, TableOfContents, FileText } from "lucide-react";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { isWithinInterval, parseISO } from "date-fns";
import { useLanguage } from "@/components/layout/language-provider";

type DocWithId = Document & { id: string };

const buildColumns = (
  scheduleById: Map<string, Schedule>,
  t: (m: { ko: string; en: string }) => string
): ColumnDef<DocWithId>[] => [
  {
    header: t({ ko: "날짜", en: "Date" }),
    cell: (doc) => {
      const schedule = doc.scheduleId
        ? scheduleById.get(doc.scheduleId)
        : undefined;
      return schedule?.flightDate ?? doc.docDate ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t({ ko: "등록기호", en: "Reg Mark" }),
    cell: (doc) => {
      const schedule = doc.scheduleId
        ? scheduleById.get(doc.scheduleId)
        : undefined;
      return schedule?.aircraftId ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t({ ko: "스케줄", en: "Schedule" }),
    cell: (doc) => {
      const schedule = doc.scheduleId
        ? scheduleById.get(doc.scheduleId)
        : undefined;
      return schedule?.scheduleNo ?? doc.scheduleId?.slice(0, 8) ?? "-";
    },
    cellClassName: "text-xs",
  },
  {
    header: t({ ko: "버전", en: "Version" }),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t({ ko: "등록일시", en: "Created At" }),
    cell: (doc) =>
      doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : "-",
  },
];

export function WbListPanel() {
  const { t } = useLanguage();
  const { selectedDoc, setSelectedDoc } = useWbStore();
  const [viewMode, setViewMode] = useState<"card" | "grid">("card");
  const [filters, setFilters] = useState<FilterRecord>({});

  const { data: docs = [], isLoading } = useDocumentGlobalList("wb");
  const { data: schedules = [] } = useScheduleList({});

  // scheduleId → Schedule 빠른 조회 맵 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const scheduleById = new Map<string, Schedule>();
  for (const s of schedules) {
    if (s.id) scheduleById.set(s.id, s);
  }

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const dateRange = filters.dateRange;
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
  const regMarkSearch =
    typeof filters.regMark === "string" ? filters.regMark : undefined;
  const statusSearch =
    typeof filters.status === "string" ? filters.status : undefined;

  const filteredDocs = docs.filter((doc) => {
    const schedule = doc.scheduleId
      ? scheduleById.get(doc.scheduleId)
      : undefined;

    if ((drFrom || drTo) && (schedule?.flightDate ?? doc.docDate)) {
      const dateStr = schedule?.flightDate ?? doc.docDate;
      if (dateStr) {
        const date = parseISO(dateStr);
        const from = drFrom;
        const to = drTo ?? from;
        if (from && to) {
          if (!isWithinInterval(date, { start: from, end: to })) {
            return false;
          }
        }
      }
    }

    if (regMarkSearch) {
      const search = regMarkSearch.toLowerCase();
      if (!schedule?.aircraftId?.toLowerCase().includes(search)) {
        return false;
      }
    }

    if (statusSearch) {
      const search = statusSearch.toLowerCase();
      if (!doc.originalFilename?.toLowerCase().includes(search)) {
        return false;
      }
    }

    return true;
  });

  const columns = buildColumns(scheduleById, t);

  const docsWithId: DocWithId[] = filteredDocs.map((d) => ({
    ...d,
    id: d.scheduleId ?? d.id ?? "",
  }));

  const selectedKey = selectedDoc
    ? `${selectedDoc.scheduleId ?? selectedDoc.id ?? ""}-${selectedDoc.version ?? 0}`
    : null;

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t({ ko: "Weight & Balance", en: "Weight & Balance" })}
          </h2>
        </div>

        <WbFilters onFilter={setFilters} />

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
          ) : filteredDocs.length === 0 ? (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "W&B 문서가 없습니다", en: "No W&B documents found" })}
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
              {filteredDocs.map((doc) => {
                const key = `${doc.scheduleId ?? doc.id ?? ""}-${doc.version ?? 0}`;
                const schedule = doc.scheduleId
                  ? scheduleById.get(doc.scheduleId)
                  : undefined;
                return (
                  <WbCard
                    key={key}
                    doc={doc}
                    schedule={schedule}
                    isSelected={selectedKey === key}
                    onClick={() => setSelectedDoc(doc)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="bg-background rounded-lg">
              <DataTable
                data={docsWithId}
                columns={columns}
                selectedId={selectedDoc?.scheduleId ?? selectedDoc?.id ?? null}
                onRowClick={(row) => {
                  const doc = filteredDocs.find(
                    (d) => (d.scheduleId ?? d.id ?? "") === row.id
                  );
                  if (doc) setSelectedDoc(doc);
                }}
              />
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
