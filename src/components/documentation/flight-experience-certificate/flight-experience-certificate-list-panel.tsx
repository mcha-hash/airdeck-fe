"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { useFlightExperienceCertificateStore } from "@/store/use-flight-experience-certificate-store";
import {
  useDocumentGlobalList,
  useDeleteDocument,
  type Document,
} from "@/services/documents";
import { useCrewList, type Crew } from "@/services/crew";
import { FlightExperienceCertificateCard } from "./flight-experience-certificate-card";
import { FlightExperienceCertificateFilters } from "./flight-experience-certificate-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LayoutList, TableOfContents, Award, Trash2 } from "lucide-react";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { type ColumnDef } from "@/components/common/data-table";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { isWithinInterval, parseISO } from "date-fns";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { useIsMobileView } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { L } from "@/lib/i18n/common";

type DocRow = Document & { id: string };

type DocGroup = {
  employeeNo: string;
  crewName: string;
  docs: Document[];
};

function groupByCrew(
  docs: Document[],
  crewByEmpNo: Map<string, Crew>,
  t: TFn,
): DocGroup[] {
  const map = new Map<string, Document[]>();
  for (const doc of docs) {
    const key = doc.employeeNo ?? "__orphan__";
    const arr = map.get(key) ?? [];
    arr.push(doc);
    map.set(key, arr);
  }
  const groups: DocGroup[] = [];
  for (const [employeeNo, list] of map) {
    list.sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    const crew = crewByEmpNo.get(employeeNo);
    const crewName =
      employeeNo === "__orphan__"
        ? t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.others")
        : (crew?.crewName ?? employeeNo);
    groups.push({ employeeNo, crewName, docs: list });
  }
  groups.sort((a, b) => {
    if (a.employeeNo === "__orphan__") return 1;
    if (b.employeeNo === "__orphan__") return -1;
    return a.crewName.localeCompare(b.crewName);
  });
  return groups;
}

const buildColumns = (
  crewByEmpNo: Map<string, Crew>,
  t: TFn,
): ColumnDef<DocRow>[] => [
  {
    header: t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.empNo"),
    cell: (doc) => doc.employeeNo ?? "-",
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.name"),
    cell: (doc) => {
      const c = doc.employeeNo ? crewByEmpNo.get(doc.employeeNo) : undefined;
      return c?.crewName ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.version"),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.role"),
    cell: (doc) => {
      const c = doc.employeeNo ? crewByEmpNo.get(doc.employeeNo) : undefined;
      return c?.crewRole ?? "-";
    },
    cellClassName: "text-xs",
  },
  {
    header: t(L.createdAt),
    cell: (doc) => (doc.createdAt ? doc.createdAt.slice(0, 10) : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.filename"),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName:
      "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
  },
];

export function FlightExperienceCertificateListPanel() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const isMobileView = useIsMobileView();
  const { selectedDoc, setSelectedDoc } = useFlightExperienceCertificateStore();
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const effectiveViewMode = isMobileView === true ? "card" : viewMode;
  const [filters, setFilters] = useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const { data: docs = [], isLoading } = useDocumentGlobalList(
    "flight-experience-certificate",
  );
  const { data: crews = [] } = useCrewList({});
  const deleteMutation = useDeleteDocument("flight-experience-certificate");

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.employeeNo) {
      toast.error(t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.missingTargetInfo"));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: target.employeeNo,
        version: target.version ?? undefined,
      });
      toast.success(t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.deleted"));
      const selectedMatch =
        selectedDoc &&
        selectedDoc.employeeNo === target.employeeNo &&
        (selectedDoc.version ?? 0) === (target.version ?? 0);
      if (selectedMatch) setSelectedDoc(null);
    } catch (err) {
      toast.error(t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.deleteFailed"));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

  const crewByEmpNo = new Map<string, Crew>();
  for (const c of crews) {
    if (c.employeeNo) crewByEmpNo.set(c.employeeNo, c);
  }

  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const dateRange = filters.dateRange;
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
  const crewSearch =
    typeof filters.crew === "string" ? filters.crew : undefined;
  const filenameSearch =
    typeof filters.filename === "string" ? filters.filename : undefined;

  const filteredDocs = docs.filter((doc) => {
    const crew = doc.employeeNo ? crewByEmpNo.get(doc.employeeNo) : undefined;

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

    if (crewSearch) {
      const search = crewSearch.toLowerCase();
      const empNo = (doc.employeeNo ?? "").toLowerCase();
      const name = (crew?.crewName ?? "").toLowerCase();
      const nameEn = (crew?.nameEn ?? "").toLowerCase();
      if (
        !empNo.includes(search) &&
        !name.includes(search) &&
        !nameEn.includes(search)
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

  const columns = buildColumns(crewByEmpNo, t);

  const selectedKey = selectedDoc
    ? `${selectedDoc.employeeNo ?? selectedDoc.id ?? ""}-${selectedDoc.version ?? 0}`
    : null;

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.flightExperienceCertificate")}
          </h2>
        </div>

        <FlightExperienceCertificateFilters onFilter={setFilters} />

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
                <Award className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.noFlightExperienceCertificates")}
                </p>
                <p className="text-xs">
                  {t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.tryAdjustingYourFilters")}
                </p>
              </div>
            </Card>
          ) : effectiveViewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const key = `${doc.employeeNo ?? doc.id ?? ""}-${doc.version ?? 0}`;
                const crew = doc.employeeNo
                  ? crewByEmpNo.get(doc.employeeNo)
                  : undefined;
                return (
                  <FlightExperienceCertificateCard
                    key={key}
                    doc={doc}
                    crew={crew}
                    isSelected={selectedKey === key}
                    onClick={() => setSelectedDoc(doc)}
                    onDelete={() => requestDelete(doc)}
                  />
                );
              })}
            </div>
          ) : (
            (() => {
              const groups = groupByCrew(filteredDocs, crewByEmpNo, t);
              if (groups.length === 0) {
                return (
                  <Card className="p-8 bg-background/50">
                    <div className="text-center text-muted-foreground">
                      <Award className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm font-medium">
                        {t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.noFlightExperienceCertificates")}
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
                        const groupCrew = crewByEmpNo.get(group.employeeNo);
                        return (
                          <React.Fragment key={group.employeeNo}>
                            <tr className="bg-muted/40 border-t-2 border-primary/30">
                              <td
                                colSpan={columns.length + 1}
                                className="px-3 py-2"
                              >
                                <div className="flex items-center gap-2 text-sm font-semibold">
                                  <Award className="h-3.5 w-3.5 text-primary" />
                                  <span>{group.crewName}</span>
                                  {groupCrew?.employeeNo && (
                                    <span className="font-mono text-xs text-muted-foreground font-normal">
                                      {groupCrew.employeeNo}
                                    </span>
                                  )}
                                  {groupCrew?.crewRole && (
                                    <span className="text-xs text-muted-foreground font-normal">
                                      · {groupCrew.crewRole}
                                    </span>
                                  )}
                                  <span className="text-muted-foreground">
                                    ·
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-xs"
                                  >
                                    {group.docs.length}{" "}
                                    {t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.revisions")}
                                  </Badge>
                                </div>
                              </td>
                            </tr>
                            {group.docs.map((doc) => {
                              const key = `${doc.employeeNo ?? doc.id ?? ""}-${doc.version ?? 0}`;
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
        title={t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.deleteFlightExperienceCertificate")}
        description={
          deleteTarget ? (
            <>
              {t("documentation.flight-experience-certificate.flight-experience-certificate-list-panel.deleteTheFollowingDocument")}
              <div className="mt-3 rounded-md border bg-muted/30 p-2 text-sm space-y-0.5">
                <div className="font-mono font-semibold">
                  {deleteTarget.employeeNo ?? "-"}{" "}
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
