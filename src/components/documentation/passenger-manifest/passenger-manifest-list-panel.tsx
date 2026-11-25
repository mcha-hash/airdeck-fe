"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { usePassengerManifestStore } from "@/store/use-passenger-manifest-store";
import {
  useDocumentGlobalList,
  useDeleteDocument,
  type Document,
} from "@/services/documents";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { PassengerManifestCard } from "./passenger-manifest-card";
import { PassengerManifestFilters } from "./passenger-manifest-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  UsersRound,
  LayoutList,
  TableOfContents,
  Trash2,
} from "lucide-react";
import { type ColumnDef } from "@/components/common/data-table";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { useIsMobileView } from "@/hooks/use-mobile";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { isWithinInterval, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { L } from "@/lib/i18n/common";

// DataTable 컬럼 타입 — { id: string } 제약을 만족시키는 wrapper 타입
type DocRow = Document & { id: string };

// scheduleId 기반 그룹 타입
type DocGroup = {
  scheduleId: string;
  scheduleNo: string;
  docs: Document[];
};

// filteredDocs 를 scheduleId 별로 묶어 그룹 배열로 변환
function groupBySchedule(
  docs: Document[],
  scheduleById: Map<string, Schedule>,
  t: TFn
): DocGroup[] {
  const map = new Map<string, Document[]>();
  for (const doc of docs) {
    const key = doc.scheduleId ?? "__orphan__";
    const arr = map.get(key) ?? [];
    arr.push(doc);
    map.set(key, arr);
  }
  const groups: DocGroup[] = [];
  for (const [scheduleId, list] of map) {
    // 그룹 내 정렬: version desc
    list.sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    const schedule = scheduleById.get(scheduleId);
    const scheduleNo =
      scheduleId === "__orphan__"
        ? t("documentation.passenger-manifest.passenger-manifest-list-panel.others")
        : (schedule?.scheduleNo ?? scheduleId.slice(0, 8));
    groups.push({ scheduleId, scheduleNo, docs: list });
  }
  // 그룹 정렬: scheduleNo asc, orphan 은 맨 뒤
  groups.sort((a, b) => {
    if (a.scheduleId === "__orphan__") return 1;
    if (b.scheduleId === "__orphan__") return -1;
    return a.scheduleNo.localeCompare(b.scheduleNo);
  });
  return groups;
}

const buildColumns = (
  scheduleById: Map<string, Schedule>,
  t: TFn
): ColumnDef<DocRow>[] => [
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.scheduleNo"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.scheduleNo ?? doc.scheduleId?.slice(0, 8) ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.version"),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.date"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.flightDate ?? doc.docDate ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.regMark"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.aircraftId ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.route"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      if (!s) return "-";
      return `${s.departureHeliportId ?? "?"} → ${s.arrivalHeliportId ?? "?"}`;
    },
    cellClassName: "text-xs",
  },
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.pax"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.passengerCount ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t(L.createdAt),
    cell: (doc) => (doc.createdAt ? doc.createdAt.slice(0, 10) : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t("documentation.passenger-manifest.passenger-manifest-list-panel.filename"),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName:
      "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
  },
];

export function PassengerManifestListPanel() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const isMobileView = useIsMobileView();
  const { selectedDoc, setSelectedDoc } = usePassengerManifestStore();
  // 기본 grid 뷰 — 운항 list 컨텍스트에서 컬럼 표가 더 효율적
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;
  const [filters, setFilters] = useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const { data: docs = [], isLoading } =
    useDocumentGlobalList("passenger-manifest");
  const { data: schedules = [] } = useScheduleList({});
  const deleteMutation = useDeleteDocument("passenger-manifest");

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.scheduleId) {
      toast.error(t("documentation.passenger-manifest.passenger-manifest-list-panel.missingTargetInfo"));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: target.scheduleId,
        version: target.version ?? undefined,
      });
      toast.success(t("documentation.passenger-manifest.passenger-manifest-list-panel.deleted"));
      const selectedMatch =
        selectedDoc &&
        selectedDoc.scheduleId === target.scheduleId &&
        (selectedDoc.version ?? 0) === (target.version ?? 0);
      if (selectedMatch) setSelectedDoc(null);
    } catch (err) {
      toast.error(t("documentation.passenger-manifest.passenger-manifest-list-panel.deleteFailed"));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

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
  const scheduleNoSearch =
    typeof filters.scheduleNo === "string" ? filters.scheduleNo : undefined;
  const aerodromeSearch =
    typeof filters.aerodrome === "string" ? filters.aerodrome : undefined;
  const filenameSearch =
    typeof filters.filename === "string" ? filters.filename : undefined;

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

    if (scheduleNoSearch) {
      const search = scheduleNoSearch.toLowerCase();
      if (!schedule?.scheduleNo?.toLowerCase().includes(search)) {
        return false;
      }
    }

    if (aerodromeSearch) {
      const search = aerodromeSearch.toLowerCase();
      const dep = schedule?.departureHeliportId?.toLowerCase() ?? "";
      const arr = schedule?.arrivalHeliportId?.toLowerCase() ?? "";
      if (!dep.includes(search) && !arr.includes(search)) {
        return false;
      }
    }

    if (filenameSearch) {
      const search = filenameSearch.toLowerCase();
      if (!doc.originalFilename?.toLowerCase().includes(search)) {
        return false;
      }
    }

    return true;
  });

  const columns = buildColumns(scheduleById, t);

  const selectedKey = selectedDoc
    ? `${selectedDoc.scheduleId ?? selectedDoc.id ?? ""}-${selectedDoc.version ?? 0}`
    : null;

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t("documentation.passenger-manifest.passenger-manifest-list-panel.passengerManifest")}
          </h2>
        </div>

        <PassengerManifestFilters onFilter={setFilters} />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
            <Button
              variant={effectiveViewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => setViewMode("card")}
              aria-label={t(L.cardView)}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={effectiveViewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 max-md:h-10 max-md:w-10"
              onClick={() => setViewMode("grid")}
              aria-label={t(L.gridView)}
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
                <UsersRound className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t("documentation.passenger-manifest.passenger-manifest-list-panel.noPassengerManifestsFound")}
                </p>
                <p className="text-xs">
                  {t("documentation.passenger-manifest.passenger-manifest-list-panel.tryAdjustingYourFilters")}
                </p>
              </div>
            </Card>
          ) : effectiveViewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const key = `${doc.scheduleId ?? doc.id ?? ""}-${doc.version ?? 0}`;
                const schedule = doc.scheduleId
                  ? scheduleById.get(doc.scheduleId)
                  : undefined;
                return (
                  <PassengerManifestCard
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
            // 그리드뷰 — scheduleId 기반 섹션 헤더 그룹핑 (옵션 B: 자체 table)
            (() => {
              const groups = groupBySchedule(filteredDocs, scheduleById, t);
              if (groups.length === 0) {
                return (
                  <Card className="p-8 bg-background/50">
                    <div className="text-center text-muted-foreground">
                      <UsersRound className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm font-medium">
                        {t("documentation.passenger-manifest.passenger-manifest-list-panel.noPassengerManifestsFound")}
                      </p>
                    </div>
                  </Card>
                );
              }
              return (
                <div className="bg-background rounded-lg overflow-x-auto border border-border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b border-border">
                      <tr>
                        {columns.map((col) => (
                          <th
                            key={col.header}
                            className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs"
                          >
                            {col.header}
                          </th>
                        ))}
                        <th
                          className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs w-12"
                          aria-label={t(L.delete)}
                        />
                      </tr>
                    </thead>
                    <tbody>
                      {groups.map((group) => {
                        const groupSchedule = scheduleById.get(group.scheduleId);
                        return (
                          <React.Fragment key={group.scheduleId}>
                            {/* 섹션 헤더 row */}
                            <tr className="bg-muted/40 border-t-2 border-primary/30">
                              <td colSpan={columns.length + 1} className="px-3 py-2">
                                <div className="flex items-center gap-2 text-sm font-semibold">
                                  <UsersRound className="h-3.5 w-3.5 text-primary" />
                                  <span>{group.scheduleNo}</span>
                                  {groupSchedule?.callsign && (
                                    <span className="font-mono text-xs text-muted-foreground font-normal">
                                      {groupSchedule.callsign}
                                    </span>
                                  )}
                                  <span className="text-muted-foreground">·</span>
                                  <Badge variant="outline" className="font-mono text-xs">
                                    {group.docs.length}{" "}
                                    {t("documentation.passenger-manifest.passenger-manifest-list-panel.manifests")}
                                  </Badge>
                                </div>
                              </td>
                            </tr>
                            {/* manifest rows */}
                            {group.docs.map((doc) => {
                              const key = `${doc.scheduleId ?? doc.id ?? ""}-${doc.version ?? 0}`;
                              const isSelected = selectedKey === key;
                              return (
                                <tr
                                  key={key}
                                  className={cn(
                                    "border-b cursor-pointer transition-colors",
                                    isSelected
                                      ? "bg-primary/15 dark:bg-primary/30 border-primary/40 dark:border-primary/50 font-medium"
                                      : "border-border hover:bg-muted/50 dark:hover:bg-muted/70"
                                  )}
                                  onClick={() => setSelectedDoc(doc)}
                                >
                                  {columns.map((col, idx) => (
                                    <td
                                      key={idx}
                                      className={cn("px-3 py-2 text-center", col.cellClassName)}
                                    >
                                      {col.cell ? col.cell(doc as DocRow) : "-"}
                                    </td>
                                  ))}
                                  <td className="px-3 py-2 text-center">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      disabled={!canWrite("documentation")}
                                      className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        requestDelete(doc);
                                      }}
                                      title={t(L.delete)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()
          )}
        </div>
      </ScrollArea>

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        type="danger"
        title={t("documentation.passenger-manifest.passenger-manifest-list-panel.deletePassengerManifest")}
        description={
          deleteTarget ? (
            <>
              {t("documentation.passenger-manifest.passenger-manifest-list-panel.deleteTheFollowingPassenger")}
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
        confirmText={t(L.delete)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
