"use client";

import * as React from "react";
import {
  SquareChartGantt,
  LayoutList,
  TableOfContents,
  Calendar,
  Plane,
  Download,
} from "lucide-react";
import { isWithinInterval, parseISO } from "date-fns";

import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import {
  useDocumentGlobalList,
  getDocumentFileUrl,
  type Document,
} from "@/services/documents";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useLanguage } from "@/components/layout/language-provider";
import { FplDetailPanel } from "./fpl-detail-panel";
import { FplFilters } from "./fpl-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { type ColumnDef } from "@/components/common/data-table";

// DataTable 은 { id: string } 제약 — wrapper 타입
type DocRow = Document & { id: string };

// scheduleId 기반 그룹 타입
type DocGroup = {
  scheduleId: string;
  scheduleNo: string;
  docs: Document[];
  latestCreatedAt: string | undefined;
};

// filteredDocs 를 scheduleId 별로 묶어 그룹 배열로 변환
function groupBySchedule(
  docs: Document[],
  scheduleById: Map<string, Schedule>,
  t: (m: { ko: string; en: string }) => string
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
    const latestCreatedAt = list[0]?.createdAt;
    const scheduleNo =
      scheduleId === "__orphan__"
        ? t({ ko: "기타", en: "Others" })
        : (schedule?.scheduleNo ?? scheduleId.slice(0, 8));
    groups.push({ scheduleId, scheduleNo, docs: list, latestCreatedAt });
  }
  // 그룹 정렬: 최신 createdAt desc, orphan 은 맨 뒤
  groups.sort((a, b) => {
    if (a.scheduleId === "__orphan__") return 1;
    if (b.scheduleId === "__orphan__") return -1;
    if (!a.latestCreatedAt) return 1;
    if (!b.latestCreatedAt) return -1;
    return b.latestCreatedAt.localeCompare(a.latestCreatedAt);
  });
  return groups;
}

// 그리드뷰 컬럼 — scheduleById 와 t 를 인자로 받아 컴포넌트 외부에서 호출 가능
const buildColumns = (
  scheduleById: Map<string, Schedule>,
  t: (m: { ko: string; en: string }) => string
): ColumnDef<DocRow>[] => [
  {
    header: t({ ko: "스케줄 번호", en: "Schedule No" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.scheduleNo ?? doc.scheduleId?.slice(0, 8) ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t({ ko: "버전", en: "Version" }),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t({ ko: "날짜", en: "Date" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.flightDate ?? doc.docDate ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t({ ko: "콜사인", en: "Callsign" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.callsign ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t({ ko: "기체", en: "Aircraft" }),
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
    header: t({ ko: "상태", en: "Status" }),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return (
        <StatusBadge
          config={SCHEDULE_STATUS}
          value={(s?.status ?? "").toUpperCase()}
        />
      );
    },
  },
  {
    header: t({ ko: "등록자", en: "Created By" }),
    cell: (doc) => doc.createdBy ?? "-",
    cellClassName: "text-xs text-muted-foreground",
  },
  {
    header: t({ ko: "등록일시", en: "Created At" }),
    cell: (doc) => (doc.createdAt ? doc.createdAt.slice(0, 10) : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t({ ko: "파일명", en: "Filename" }),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName: "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
  },
];

export function FplListPanel() {
  const { t } = useLanguage();
  const { setRightPanel } = useDocumentationStore();
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  // 기본 grid 뷰 — 운항 list 컨텍스트에서 컬럼 표가 더 효율적 (사용자 요청)
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [filters, setFilters] = React.useState<FilterRecord>({});

  // BE FPL 문서 list (PDF + revision) — GET /api/v1/documents/fpl/list
  const docsQuery = useDocumentGlobalList("fpl");
  // 카드/그리드 컬럼에 schedule 정보 표시용 master
  const scheduleQuery = useScheduleList({});

  // scheduleId → Schedule lookup 맵
  const scheduleById = new Map<string, Schedule>();
  for (const s of scheduleQuery.data ?? []) {
    if (s.id) scheduleById.set(s.id, s);
  }

  const columns = buildColumns(scheduleById, t);

  const handleSelect = (doc: Document) => {
    const key = `${doc.scheduleId ?? doc.id ?? ""}-${doc.version ?? 0}`;
    setSelectedKey(key);
    const schedule = doc.scheduleId
      ? scheduleById.get(doc.scheduleId)
      : undefined;
    setRightPanel(
      <FplDetailPanel doc={doc} schedule={schedule} />
    );
  };

  React.useEffect(() => {
    return () => setRightPanel(null);
  }, [setRightPanel]);

  const docs = docsQuery.data ?? [];

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);

  const dateRange = filters.dateRange;
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
  const scheduleNoSearch =
    typeof filters.scheduleNo === "string" ? filters.scheduleNo.trim() : "";
  const aerodromeSearch =
    typeof filters.aerodrome === "string" ? filters.aerodrome.trim() : "";
  const filenameSearch =
    typeof filters.filename === "string" ? filters.filename.trim() : "";

  const filteredDocs = docs.filter((doc) => {
    const schedule = doc.scheduleId
      ? scheduleById.get(doc.scheduleId)
      : undefined;

    // 1) 운항 기간 — schedule.flightDate 또는 doc.docDate 기준
    if (drFrom || drTo) {
      const dateStr = schedule?.flightDate ?? doc.docDate;
      if (dateStr) {
        const date = parseISO(dateStr);
        const from = drFrom;
        const to = drTo ?? from;
        if (from && to) {
          if (!isWithinInterval(date, { start: from, end: to })) return false;
        }
      } else {
        return false;
      }
    }

    // 2) 스케줄 번호 — schedule.scheduleNo includes (대소문자 무시)
    if (scheduleNoSearch) {
      const scheduleNo = schedule?.scheduleNo ?? doc.scheduleId ?? "";
      if (!scheduleNo.toLowerCase().includes(scheduleNoSearch.toLowerCase())) {
        return false;
      }
    }

    // 3) 비행장 — 출발/도착 헬리포트 코드
    if (aerodromeSearch) {
      const dep = (schedule?.departureHeliportId ?? "").toLowerCase();
      const arr = (schedule?.arrivalHeliportId ?? "").toLowerCase();
      const q = aerodromeSearch.toLowerCase();
      if (!dep.includes(q) && !arr.includes(q)) return false;
    }

    // 4) 파일명 — doc.originalFilename includes
    if (filenameSearch) {
      const filename = (doc.originalFilename ?? "").toLowerCase();
      if (!filename.includes(filenameSearch.toLowerCase())) return false;
    }

    return true;
  });

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      {/* 헤더 영역 */}
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t({ ko: "운항 비행계획서", en: "Operational FPL" })}
          </h2>
        </div>

        <FplFilters onFilter={setFilters} />

        {/* 뷰모드 토글 */}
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
          {docsQuery.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredDocs.length === 0 ? (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <SquareChartGantt className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "FPL 문서 없음", en: "No FPL documents found" })}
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
                  <FplCard
                    key={key}
                    doc={doc}
                    schedule={schedule}
                    isSelected={selectedKey === key}
                    onClick={() => handleSelect(doc)}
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
                      <SquareChartGantt className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm font-medium">
                        {t({ ko: "FPL 문서 없음", en: "No FPL documents found" })}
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
                        const groupSchedule = scheduleById.get(group.scheduleId);
                        return (
                        <React.Fragment key={group.scheduleId}>
                          {/* 섹션 헤더 row */}
                          <tr className="bg-muted/40 border-t-2 border-primary/30">
                            <td colSpan={columns.length} className="px-3 py-2">
                              <div className="flex items-center gap-2 text-sm font-semibold">
                                <SquareChartGantt className="h-3.5 w-3.5 text-primary" />
                                <span>{group.scheduleNo}</span>
                                {groupSchedule?.callsign && (
                                  <span className="font-mono text-xs text-muted-foreground font-normal">
                                    {groupSchedule.callsign}
                                  </span>
                                )}
                                <span className="text-muted-foreground">·</span>
                                <Badge variant="outline" className="font-mono text-xs">
                                  {group.docs.length}{" "}
                                  {t({ ko: "개정본", en: "revisions" })}
                                </Badge>
                              </div>
                            </td>
                          </tr>
                          {/* revision rows */}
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
                                onClick={() => handleSelect(doc)}
                              >
                                {columns.map((col, idx) => (
                                  <td
                                    key={idx}
                                    className={cn("px-3 py-2", col.cellClassName)}
                                  >
                                    {col.cell
                                      ? col.cell(doc as DocRow)
                                      : "-"}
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

// FPL 문서 카드 — schedule master 정보 + 다운로드 링크
function FplCard({
  doc,
  schedule,
  isSelected,
  onClick,
}: {
  doc: Document;
  schedule: Schedule | undefined;
  isSelected: boolean;
  onClick: () => void;
}) {
  const { t } = useLanguage();
  const downloadUrl =
    doc.scheduleId && getDocumentFileUrl("fpl", doc.scheduleId, doc.version);

  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border"
      )}
    >
      {/* 헤더: 스케줄 번호 + version 배지 + 다운로드 */}
      <div className="flex justify-between items-start mb-2 gap-2">
        <h3 className="font-semibold text-sm flex items-center gap-2 min-w-0">
          <SquareChartGantt className="h-3.5 w-3.5 text-primary flex-none" />
          <span className="truncate">
            {schedule?.scheduleNo ??
              doc.scheduleId?.slice(0, 8) ??
              doc.originalFilename ??
              "-"}
          </span>
          {schedule?.callsign && (
            <span className="font-mono text-xs text-muted-foreground font-normal flex-none">
              {schedule.callsign}
            </span>
          )}
        </h3>
        <div className="flex items-center gap-1 flex-none">
          <Badge variant="outline" className="font-mono text-xs">
            v{doc.version ?? "-"}
          </Badge>
          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center h-6 w-6 rounded hover:bg-accent text-muted-foreground"
              title={t({ ko: "다운로드", en: "Download" })}
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* 운항 메타 */}
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3 w-3" />
          <span>{schedule?.flightDate ?? doc.docDate ?? "-"}</span>
          {schedule?.aircraftId && (
            <>
              <span>·</span>
              <span className="font-mono">{schedule.aircraftId}</span>
            </>
          )}
        </div>
        {schedule && (
          <div className="flex items-center gap-1.5">
            <Plane className="h-3 w-3" />
            <span>
              {schedule.departureHeliportId ?? "?"} →{" "}
              {schedule.arrivalHeliportId ?? "?"}
            </span>
          </div>
        )}
        {doc.originalFilename && (
          <div className="text-xs font-mono text-muted-foreground/70 truncate">
            {doc.originalFilename}
          </div>
        )}
      </div>
    </Card>
  );
}
