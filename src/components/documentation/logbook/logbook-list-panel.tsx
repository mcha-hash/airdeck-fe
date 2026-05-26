"use client";

import * as React from "react";
import { useState } from "react";
import { useLogbookStore } from "@/store/use-logbook-store";
import { useDocumentGlobalList, type Document } from "@/services/documents";
import { useCrewList, type Crew } from "@/services/crew";
import { LogbookCard } from "./logbook-card";
import { LogbookFilters } from "./logbook-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LayoutList, TableOfContents, Notebook } from "lucide-react";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { type ColumnDef } from "@/components/common/data-table";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { isWithinInterval, parseISO } from "date-fns";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";

// DataTable 컬럼 타입 — { id: string } 제약을 만족시키는 wrapper 타입
type DocRow = Document & { id: string };

// employeeNo 기반 그룹 타입 — logbook 은 crew(pilot) 단위.
type DocGroup = {
  employeeNo: string;
  crewName: string;
  docs: Document[];
};

// filteredDocs 를 employeeNo 별로 묶어 그룹 배열로 변환.
// 2026-05-26 sync-api(2회차): BE 가 DocumentResponse 에 employeeNo 정식 필드 추가 — doc.employeeNo 로 join.
function groupByCrew(
  docs: Document[],
  crewByEmpNo: Map<string, Crew>,
  t: (m: { ko: string; en: string }) => string,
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
        ? t({ ko: "기타", en: "Others" })
        : (crew?.crewName ?? employeeNo);
    groups.push({ employeeNo, crewName, docs: list });
  }
  // 그룹 정렬: 이름(가나다/abc) asc, orphan 은 맨 뒤
  groups.sort((a, b) => {
    if (a.employeeNo === "__orphan__") return 1;
    if (b.employeeNo === "__orphan__") return -1;
    return a.crewName.localeCompare(b.crewName);
  });
  return groups;
}

const buildColumns = (
  crewByEmpNo: Map<string, Crew>,
  t: (m: { ko: string; en: string }) => string,
): ColumnDef<DocRow>[] => [
  {
    header: t({ ko: "사번", en: "Emp No" }),
    cell: (doc) => doc.employeeNo ?? "-",
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t({ ko: "성명", en: "Name" }),
    cell: (doc) => {
      const c = doc.employeeNo ? crewByEmpNo.get(doc.employeeNo) : undefined;
      return c?.crewName ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t({ ko: "버전", en: "Version" }),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t({ ko: "직위", en: "Role" }),
    cell: (doc) => {
      const c = doc.employeeNo ? crewByEmpNo.get(doc.employeeNo) : undefined;
      return c?.crewRole ?? "-";
    },
    cellClassName: "text-xs",
  },
  {
    header: t({ ko: "등록일시", en: "Created At" }),
    cell: (doc) => (doc.createdAt ? doc.createdAt.slice(0, 10) : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t({ ko: "파일명", en: "Filename" }),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName:
      "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
  },
];

export function LogbookListPanel() {
  const { t } = useLanguage();
  const { selectedDoc, setSelectedDoc } = useLogbookStore();
  // 기본 grid 뷰 — crew 단위 grouping 에서 컬럼 표가 더 효율적 (WB 컨벤션 동일)
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});

  const { data: docs = [], isLoading } = useDocumentGlobalList("logbook");
  const { data: crews = [] } = useCrewList({});

  // employeeNo → Crew 빠른 조회 맵 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const crewByEmpNo = new Map<string, Crew>();
  for (const c of crews) {
    if (c.employeeNo) crewByEmpNo.set(c.employeeNo, c);
  }

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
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
            {t({ ko: "로그북", en: "Logbook" })}
          </h2>
        </div>

        <LogbookFilters onFilter={setFilters} />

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
                <Notebook className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "로그북 없음", en: "No logbooks found" })}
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
                const key = `${doc.employeeNo ?? doc.id ?? ""}-${doc.version ?? 0}`;
                const crew = doc.employeeNo
                  ? crewByEmpNo.get(doc.employeeNo)
                  : undefined;
                return (
                  <LogbookCard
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
            // 그리드뷰 — employeeNo(crew) 기반 섹션 헤더 그룹핑
            (() => {
              const groups = groupByCrew(filteredDocs, crewByEmpNo, t);
              if (groups.length === 0) {
                return (
                  <Card className="p-8 bg-background/50">
                    <div className="text-center text-muted-foreground">
                      <Notebook className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm font-medium">
                        {t({ ko: "로그북 없음", en: "No logbooks found" })}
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
                            className="px-3 py-2 text-left font-semibold text-muted-foreground text-xs"
                          >
                            {col.header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {groups.map((group) => {
                        const groupCrew = crewByEmpNo.get(group.employeeNo);
                        return (
                          <React.Fragment key={group.employeeNo}>
                            {/* 섹션 헤더 row */}
                            <tr className="bg-muted/40 border-t-2 border-primary/30">
                              <td
                                colSpan={columns.length}
                                className="px-3 py-2"
                              >
                                <div className="flex items-center gap-2 text-sm font-semibold">
                                  <Notebook className="h-3.5 w-3.5 text-primary" />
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
                                    {t({ ko: "개정본", en: "revisions" })}
                                  </Badge>
                                </div>
                              </td>
                            </tr>
                            {/* revision rows */}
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
                                        "px-3 py-2",
                                        col.cellClassName,
                                      )}
                                    >
                                      {col.cell ? col.cell(doc as DocRow) : "-"}
                                    </td>
                                  ))}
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
    </div>
  );
}
