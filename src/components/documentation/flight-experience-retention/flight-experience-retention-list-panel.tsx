"use client";

import { useState } from "react";
import { useFlightExperienceRetentionStore } from "@/store/use-flight-experience-retention-store";
import { useDocumentGlobalList } from "@/services/documents";
import { useCrewList, type Crew } from "@/services/crew";
import { FlightExperienceRetentionCard } from "./flight-experience-retention-card";
import { FlightExperienceRetentionFilters } from "./flight-experience-retention-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Briefcase, LayoutList, TableOfContents } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/common/data-table";
import { useLanguage } from "@/components/layout/language-provider";
import type { Document } from "@/services/documents";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { isWithinInterval, parseISO } from "date-fns";

type DocWithId = Document & { id: string };

const buildColumns = (
  crewByEmployeeNo: Map<string, Crew>,
  t: (m: { ko: string; en: string }) => string
): ColumnDef<DocWithId>[] => [
  {
    header: t({ ko: "사번", en: "Employee No" }),
    cell: (doc) => doc.scheduleId ?? "-",
    cellClassName: "font-mono text-xs",
  },
  {
    header: t({ ko: "크루 이름", en: "Crew Name" }),
    cell: (doc) => {
      const c = doc.scheduleId ? crewByEmployeeNo.get(doc.scheduleId) : undefined;
      return c?.crewName ?? "-";
    },
    cellClassName: "font-medium text-xs",
  },
  {
    header: t({ ko: "직책", en: "Role" }),
    cell: (doc) => {
      const c = doc.scheduleId ? crewByEmployeeNo.get(doc.scheduleId) : undefined;
      return c?.crewRole ?? "-";
    },
    cellClassName: "text-xs",
  },
  {
    header: t({ ko: "등록일", en: "Date" }),
    cell: (doc) => doc.docDate ?? doc.createdAt?.slice(0, 10) ?? "-",
    cellClassName: "font-medium",
  },
  {
    header: t({ ko: "버전", en: "Version" }),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
];

const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function FlightExperienceRetentionListPanel() {
  const { t } = useLanguage();
  const { selectedDoc, setSelectedDoc } = useFlightExperienceRetentionStore();
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});

  const { data: docs = [], isLoading } = useDocumentGlobalList("flight-experience-retention");
  const { data: crews = [] } = useCrewList({});

  const crewByEmployeeNo = new Map<string, Crew>();
  for (const c of crews) {
    if (c.employeeNo) crewByEmployeeNo.set(c.employeeNo, c);
  }

  const columns = buildColumns(crewByEmployeeNo, t);

  const filteredDocs = docs.filter((doc) => {
    const employeeNo = doc.scheduleId ?? "";
    const crew = employeeNo ? crewByEmployeeNo.get(employeeNo) : undefined;

    if (isDateRangeObj(filters.dateRange)) {
      const from = filters.dateRange.from;
      const to = filters.dateRange.to ?? from;
      const dateStr = doc.docDate ?? doc.createdAt?.slice(0, 10);
      if (from && dateStr) {
        const date = parseISO(dateStr);
        if (!isWithinInterval(date, { start: from, end: to ?? from })) {
          return false;
        }
      }
    }

    if (typeof filters.employeeNo === "string" && filters.employeeNo) {
      const q = filters.employeeNo.toLowerCase();
      if (!employeeNo.toLowerCase().includes(q)) return false;
    }

    if (typeof filters.crewName === "string" && filters.crewName) {
      const q = filters.crewName.toLowerCase();
      const name = crew?.crewName?.toLowerCase() ?? "";
      const nameEn = crew?.nameEn?.toLowerCase() ?? "";
      if (!name.includes(q) && !nameEn.includes(q)) return false;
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
            {t({ ko: "비행 경험 보유", en: "Flight Experience Retention" })}
          </h2>
        </div>

        <FlightExperienceRetentionFilters onFilter={setFilters} />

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
                <Briefcase className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "비행 경험 보유 없음", en: "No flight experience retentions found" })}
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
                const crew = doc.scheduleId
                  ? crewByEmployeeNo.get(doc.scheduleId)
                  : undefined;
                return (
                  <FlightExperienceRetentionCard
                    key={key}
                    doc={doc}
                    crew={crew}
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
                selectedId={
                  selectedDoc?.scheduleId ?? selectedDoc?.id ?? null
                }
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
