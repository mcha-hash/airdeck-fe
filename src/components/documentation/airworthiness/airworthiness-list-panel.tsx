"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { useAirworthinessStore } from "@/store/use-airworthiness-store";
import {
  useDocumentGlobalList,
  useDeleteDocument,
  type Document,
} from "@/services/documents";
import { useAircraftList, type Aircraft } from "@/services/aircraft";
import { AirworthinessCard } from "./airworthiness-card";
import { AirworthinessFilters } from "./airworthiness-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutList,
  TableOfContents,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { type ColumnDef } from "@/components/common/data-table";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { isWithinInterval, parseISO } from "date-fns";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import { L } from "@/lib/i18n/common";

// DataTable 컬럼 타입 — { id: string } 제약을 만족시키는 wrapper 타입
type DocRow = Document & { id: string };

// registrationNo 기반 그룹 타입 — 감항증명서는 aircraft(기단) 단위.
type DocGroup = {
  registrationNo: string;
  aircraftLabel: string;
  docs: Document[];
};

// filteredDocs 를 registrationNo 별로 묶어 그룹 배열로 변환.
function groupByAircraft(
  docs: Document[],
  aircraftByRegNo: Map<string, Aircraft>,
  t: TFn,
): DocGroup[] {
  const map = new Map<string, Document[]>();
  for (const doc of docs) {
    const key = doc.registrationNo ?? "__orphan__";
    const arr = map.get(key) ?? [];
    arr.push(doc);
    map.set(key, arr);
  }
  const groups: DocGroup[] = [];
  for (const [registrationNo, list] of map) {
    list.sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    const aircraft = aircraftByRegNo.get(registrationNo);
    const aircraftLabel =
      registrationNo === "__orphan__"
        ? t("documentation.airworthiness.airworthiness-list-panel.others")
        : aircraft?.aircraftModel
          ? `${registrationNo} (${aircraft.aircraftModel})`
          : registrationNo;
    groups.push({ registrationNo, aircraftLabel, docs: list });
  }
  // 그룹 정렬: 등록번호 asc, orphan 은 맨 뒤
  groups.sort((a, b) => {
    if (a.registrationNo === "__orphan__") return 1;
    if (b.registrationNo === "__orphan__") return -1;
    return a.registrationNo.localeCompare(b.registrationNo);
  });
  return groups;
}

const buildColumns = (
  aircraftByRegNo: Map<string, Aircraft>,
  t: TFn,
): ColumnDef<DocRow>[] => [
  {
    header: t("documentation.airworthiness.airworthiness-list-panel.regNo"),
    cell: (doc) => doc.registrationNo ?? "-",
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t("documentation.airworthiness.airworthiness-list-panel.model"),
    cell: (doc) => {
      const a = doc.registrationNo
        ? aircraftByRegNo.get(doc.registrationNo)
        : undefined;
      return a?.aircraftModel ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t("documentation.airworthiness.airworthiness-list-panel.version"),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t("documentation.airworthiness.airworthiness-list-panel.manufacturer"),
    cell: (doc) => {
      const a = doc.registrationNo
        ? aircraftByRegNo.get(doc.registrationNo)
        : undefined;
      return a?.manufacturer ?? "-";
    },
    cellClassName: "text-xs",
  },
  {
    header: t(L.createdAt),
    cell: (doc) => (doc.createdAt ? doc.createdAt.slice(0, 10) : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t("documentation.airworthiness.airworthiness-list-panel.filename"),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName:
      "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
  },
];

export function AirworthinessListPanel() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { selectedDoc, setSelectedDoc } = useAirworthinessStore();
  // 기본 grid 뷰 — aircraft 단위 grouping 에서 컬럼 표가 더 효율적 (logbook 컨벤션 동일)
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const { data: docs = [], isLoading } = useDocumentGlobalList(
    "airworthiness-certificate",
  );
  const { data: aircrafts = [] } = useAircraftList({});
  const deleteMutation = useDeleteDocument("airworthiness-certificate");

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.registrationNo) {
      toast.error(t("documentation.airworthiness.airworthiness-list-panel.missingTargetInfo"));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: target.registrationNo,
        version: target.version ?? undefined,
      });
      toast.success(t("documentation.airworthiness.airworthiness-list-panel.deleted"));
      // 삭제한 항목이 현재 선택 중이면 선택 해제
      const selectedKeyMatch =
        selectedDoc &&
        selectedDoc.registrationNo === target.registrationNo &&
        (selectedDoc.version ?? 0) === (target.version ?? 0);
      if (selectedKeyMatch) setSelectedDoc(null);
    } catch (err) {
      toast.error(t("documentation.airworthiness.airworthiness-list-panel.deleteFailed"));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

  // registrationNo → Aircraft 빠른 조회 맵 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const aircraftByRegNo = new Map<string, Aircraft>();
  for (const a of aircrafts) {
    if (a.registrationNo) aircraftByRegNo.set(a.registrationNo, a);
  }

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const dateRange = filters.dateRange;
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
  const aircraftSearch =
    typeof filters.aircraft === "string" ? filters.aircraft : undefined;
  const filenameSearch =
    typeof filters.filename === "string" ? filters.filename : undefined;

  const filteredDocs = docs.filter((doc) => {
    const aircraft = doc.registrationNo
      ? aircraftByRegNo.get(doc.registrationNo)
      : undefined;

    if ((drFrom || drTo) && doc.createdAt) {
      const dateStr = doc.createdAt.slice(0, 10);
      const date = parseISO(dateStr);
      const from = drFrom;
      const to = drTo ?? from;
      if (from && to) {
        if (!isWithinInterval(date, { start: from, end: to })) {
          return false;
        }
      }
    }

    if (aircraftSearch) {
      const search = aircraftSearch.toLowerCase();
      const regNo = (doc.registrationNo ?? "").toLowerCase();
      const model = (aircraft?.aircraftModel ?? "").toLowerCase();
      const mfg = (aircraft?.manufacturer ?? "").toLowerCase();
      if (
        !regNo.includes(search) &&
        !model.includes(search) &&
        !mfg.includes(search)
      ) {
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

  const columns = buildColumns(aircraftByRegNo, t);

  const selectedKey = selectedDoc
    ? `${selectedDoc.registrationNo ?? selectedDoc.id ?? ""}-${selectedDoc.version ?? 0}`
    : null;

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t("documentation.airworthiness.airworthiness-list-panel.airworthinessCertificate")}
          </h2>
        </div>

        <AirworthinessFilters onFilter={setFilters} />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("card")}
              aria-label={t(L.cardView)}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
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
                <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t("documentation.airworthiness.airworthiness-list-panel.noAirworthinessCertificatesFound")}
                </p>
                <p className="text-xs">
                  {t("documentation.airworthiness.airworthiness-list-panel.tryAdjustingYourFilters")}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const key = `${doc.registrationNo ?? doc.id ?? ""}-${doc.version ?? 0}`;
                const aircraft = doc.registrationNo
                  ? aircraftByRegNo.get(doc.registrationNo)
                  : undefined;
                return (
                  <AirworthinessCard
                    key={key}
                    doc={doc}
                    aircraft={aircraft}
                    isSelected={selectedKey === key}
                    onClick={() => setSelectedDoc(doc)}
                    onDelete={() => requestDelete(doc)}
                  />
                );
              })}
            </div>
          ) : (
            // 그리드뷰 — registrationNo(aircraft) 기반 섹션 헤더 그룹핑
            (() => {
              const groups = groupByAircraft(filteredDocs, aircraftByRegNo, t);
              if (groups.length === 0) {
                return (
                  <Card className="p-8 bg-background/50">
                    <div className="text-center text-muted-foreground">
                      <ShieldCheck className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm font-medium">
                        {t("documentation.airworthiness.airworthiness-list-panel.noAirworthinessCertificatesFound")}
                      </p>
                    </div>
                  </Card>
                );
              }
              return (
                <div className="bg-background rounded-lg overflow-hidden border border-border">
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
                        const groupAircraft = aircraftByRegNo.get(
                          group.registrationNo,
                        );
                        return (
                          <React.Fragment key={group.registrationNo}>
                            {/* 섹션 헤더 row */}
                            <tr className="bg-muted/40 border-t-2 border-primary/30">
                              <td
                                colSpan={columns.length + 1}
                                className="px-3 py-2"
                              >
                                <div className="flex items-center gap-2 text-sm font-semibold">
                                  <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                                  <span className="font-mono">
                                    {group.registrationNo}
                                  </span>
                                  {groupAircraft?.aircraftModel && (
                                    <span className="text-xs text-muted-foreground font-normal">
                                      {groupAircraft.aircraftModel}
                                    </span>
                                  )}
                                  {groupAircraft?.manufacturer && (
                                    <span className="text-xs text-muted-foreground font-normal">
                                      · {groupAircraft.manufacturer}
                                    </span>
                                  )}
                                  <span className="text-muted-foreground">
                                    ·
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-xs"
                                  >
                                    {/* 수량 표현은 언어별 어순이 달라 숫자를 t() 안으로 흡수한다
                                        (ko "개정본 2건" / en "2 revisions"). */}
                                    {t("documentation.airworthiness.airworthiness-list-panel.docscountRevisionP", { docsCount: group.docs.length, p: group.docs.length === 1 ? "" : "s" })}
                                  </Badge>
                                </div>
                              </td>
                            </tr>
                            {/* revision rows */}
                            {group.docs.map((doc) => {
                              const key = `${doc.registrationNo ?? doc.id ?? ""}-${doc.version ?? 0}`;
                              const isSelected = selectedKey === key;
                              return (
                                <tr
                                  key={key}
                                  className={cn(
                                    "border-b cursor-pointer transition-colors",
                                    isSelected
                                      ? "bg-primary/15 dark:bg-primary/30 border-primary/40 dark:border-primary/50 font-medium"
                                      : "border-border hover:bg-muted/50 dark:hover:bg-muted/70",
                                  )}
                                  onClick={() => setSelectedDoc(doc)}
                                >
                                  {columns.map((col, idx) => (
                                    <td
                                      key={idx}
                                      className={cn(
                                        "px-3 py-2 text-center align-middle",
                                        col.cellClassName,
                                      )}
                                    >
                                      {col.cell ? col.cell(doc as DocRow) : "-"}
                                    </td>
                                  ))}
                                  <td className="px-3 py-2 text-center align-middle">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                      disabled={!canWrite("documentation")}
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
        title={t("documentation.airworthiness.airworthiness-list-panel.deleteAirworthinessCertificate")}
        description={
          deleteTarget ? (
            <>
              {t("documentation.airworthiness.airworthiness-list-panel.deleteTheFollowingAirworthiness")}
              <div className="mt-3 rounded-md border bg-muted/30 p-2 text-sm space-y-0.5">
                <div className="font-mono font-semibold">
                  {deleteTarget.registrationNo ?? "-"}{" "}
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
