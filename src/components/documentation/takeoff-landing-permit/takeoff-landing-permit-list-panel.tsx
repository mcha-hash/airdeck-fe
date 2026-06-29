"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTakeoffLandingPermitStore } from "@/store/use-takeoff-landing-permit-store";
import {
  useDocumentGlobalList,
  useDeleteDocument,
} from "@/services/documents";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { TakeoffLandingPermitCard } from "./takeoff-landing-permit-card";
import { TakeoffLandingPermitFilters } from "./takeoff-landing-permit-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Stamp, LayoutList, TableOfContents, Trash2 } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/common/data-table";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import type { Document } from "@/services/documents";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { isWithinInterval, parseISO } from "date-fns";

type DocWithId = Document & { id: string };

const buildColumns = (
  scheduleById: Map<string, Schedule>,
  t: (m: { ko: string; en: string }) => string
): ColumnDef<DocWithId>[] => [
  {
    header: t({ ko: "스케줄", en: "Schedule" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.scheduleNo ?? doc.scheduleId?.slice(0, 8) ?? "-";
    },
    cellClassName: "font-medium text-xs",
  },
  {
    header: t({ ko: "날짜", en: "Date" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.flightDate ?? doc.docDate ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t({ ko: "등록기호", en: "Reg Mark" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.aircraftId ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t({ ko: "노선", en: "Route" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      if (!s) return "-";
      return `${s.departureHeliportId ?? "?"} → ${s.arrivalHeliportId ?? "?"}`;
    },
    cellClassName: "text-xs",
  },
  {
    header: t({ ko: "버전", en: "Version" }),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
];

const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function TakeoffLandingPermitListPanel() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { selectedDoc, setSelectedDoc } = useTakeoffLandingPermitStore();
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const { data: docs = [], isLoading } = useDocumentGlobalList("takeoff-landing-permit");
  const { data: schedules = [] } = useScheduleList({});
  const deleteMutation = useDeleteDocument("takeoff-landing-permit");

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.scheduleId) {
      toast.error(t({ ko: "삭제 대상 정보 부족", en: "Missing target info" }));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: target.scheduleId,
        version: target.version ?? undefined,
      });
      toast.success(t({ ko: "삭제 완료", en: "Deleted" }));
      const selectedMatch =
        selectedDoc &&
        selectedDoc.scheduleId === target.scheduleId &&
        (selectedDoc.version ?? 0) === (target.version ?? 0);
      if (selectedMatch) setSelectedDoc(null);
    } catch (err) {
      toast.error(t({ ko: "삭제 실패", en: "Delete failed" }));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

  const scheduleById = new Map<string, Schedule>();
  for (const s of schedules) {
    if (s.id) scheduleById.set(s.id, s);
  }

  // 기본 컬럼 + 액션(삭제) 컬럼.
  const columns: ColumnDef<DocWithId>[] = [
    ...buildColumns(scheduleById, t),
    {
      header: "",
      cell: (doc) => (
        <div className="text-right">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            disabled={!canWrite("documentation")}
            onClick={(e) => {
              e.stopPropagation();
              requestDelete(doc);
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

  const filteredDocs = docs.filter((doc) => {
    const schedule = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;

    if (isDateRangeObj(filters.dateRange)) {
      const from = filters.dateRange.from;
      const to = filters.dateRange.to ?? from;
      const dateStr = schedule?.flightDate ?? doc.docDate;
      if (from && dateStr) {
        const date = parseISO(dateStr);
        if (!isWithinInterval(date, { start: from, end: to ?? from })) {
          return false;
        }
      }
    }

    if (typeof filters.scheduleNo === "string" && filters.scheduleNo) {
      const q = filters.scheduleNo.toLowerCase();
      if (!schedule?.scheduleNo?.toLowerCase().includes(q)) return false;
    }

    if (typeof filters.aerodrome === "string" && filters.aerodrome) {
      const q = filters.aerodrome.toLowerCase();
      const dep = schedule?.departureHeliportId?.toLowerCase() ?? "";
      const arr = schedule?.arrivalHeliportId?.toLowerCase() ?? "";
      if (!dep.includes(q) && !arr.includes(q)) return false;
    }

    if (typeof filters.filename === "string" && filters.filename) {
      const q = filters.filename.toLowerCase();
      if (!doc.originalFilename?.toLowerCase().includes(q)) return false;
    }

    return true;
  });

  const selectedKey = selectedDoc
    ? `${selectedDoc.scheduleId ?? selectedDoc.id ?? ""}-${selectedDoc.version ?? 0}`
    : null;

  const docsWithId: DocWithId[] = filteredDocs.map((d) => ({
    ...d,
    id: d.scheduleId ?? d.id ?? "",
  }));

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t({ ko: "이착륙 허가", en: "Takeoff/Landing Permit" })}
          </h2>
        </div>

        <TakeoffLandingPermitFilters onFilter={setFilters} />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("card")}
              aria-label={t({ ko: "카드 보기", en: "Card view" })}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("grid")}
              aria-label={t({ ko: "그리드 보기", en: "Grid view" })}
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
                <Stamp className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "이착륙 허가 없음", en: "No takeoff/landing permits found" })}
                </p>
                <p className="text-xs">
                  {t({ ko: "필터를 조정해보세요", en: "Try adjusting your filters" })}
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
                  <TakeoffLandingPermitCard
                    key={key}
                    doc={doc}
                    schedule={schedule}
                    isSelected={selectedKey === key}
                    onClick={() => setSelectedDoc(doc)}
                    onDelete={() => requestDelete(doc)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="bg-background rounded-lg">
              <DataTable
                data={docsWithId}
                columns={columns}
                selectedId={
                  selectedDoc?.scheduleId ?? selectedDoc?.id ?? null
                }
                onRowClick={(row) => {
                  const doc = filteredDocs.find(
                    (d) => (d.scheduleId ?? d.id ?? "") === row.id
                  );
                  if (doc) setSelectedDoc(doc);
                }}
                mobileCards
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
        title={t({ ko: "이착륙 허가 삭제", en: "Delete Takeoff/Landing Permit" })}
        description={
          deleteTarget ? (
            <>
              {t({
                ko: "다음 문서를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
                en: "Delete the following document? This action cannot be undone.",
              })}
              <div className="mt-3 rounded-md border bg-muted/30 p-2 text-sm space-y-0.5">
                <div className="font-mono font-semibold">
                  {deleteTarget.scheduleId ?? "-"}{" "}
                  <span className="text-muted-foreground font-normal">
                    v{deleteTarget.version ?? "-"}
                  </span>
                </div>
                {deleteTarget.originalFilename && (
                  <div className="font-mono text-xs text-muted-foreground truncate">
                    {deleteTarget.originalFilename}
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
