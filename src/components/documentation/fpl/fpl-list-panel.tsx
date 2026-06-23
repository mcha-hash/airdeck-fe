"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  SquareChartGantt,
  LayoutList,
  TableOfContents,
  Download,
  Trash2,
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
  useDeleteDocument,
  getDocumentFileUrl,
  type Document,
} from "@/services/documents";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { FplDetailPanel } from "./fpl-detail-panel";
import { FplFilters } from "./fpl-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { type ColumnDef } from "@/components/common/data-table";
import { ConfirmationModal } from "@/components/common/confirm-dialog";

// DataTable 은 { id: string } 제약 — wrapper 타입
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
    const scheduleNo =
      scheduleId === "__orphan__"
        ? t({ ko: "기타", en: "Others" })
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
  const { canWrite } = usePermissions();
  const { setRightPanel } = useDocumentationStore();
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  // 기본 grid 뷰 — 운항 list 컨텍스트에서 컬럼 표가 더 효율적 (사용자 요청)
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [filters, setFilters] = React.useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = React.useState<Document | null>(null);

  // BE FPL 문서 list (PDF + revision) — GET /api/v1/documents/fpl/list
  const docsQuery = useDocumentGlobalList("fpl");
  // 카드/그리드 컬럼에 schedule 정보 표시용 master
  const scheduleQuery = useScheduleList({});
  const deleteMutation = useDeleteDocument("fpl");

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
      const targetKey = `${target.scheduleId}-${target.version ?? 0}`;
      if (selectedKey === targetKey) {
        setSelectedKey(null);
        setRightPanel(null);
      }
    } catch (err) {
      toast.error(t({ ko: "삭제 실패", en: "Delete failed" }));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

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
                            className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs"
                          >
                            {col.header}
                          </th>
                        ))}
                        <th
                          className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs w-12"
                          aria-label={t({ ko: "삭제", en: "Delete" })}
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
                                    className={cn("px-3 py-2 text-center", col.cellClassName)}
                                  >
                                    {col.cell
                                      ? col.cell(doc as DocRow)
                                      : "-"}
                                  </td>
                                ))}
                                <td className="px-3 py-2 text-center">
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
        title={t({ ko: "FPL 삭제", en: "Delete FPL" })}
        description={
          deleteTarget ? (
            <>
              {t({
                ko: "다음 FPL 문서를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
                en: "Delete the following FPL document? This action cannot be undone.",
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

// FPL 문서 카드 — B안 "문서 관리형": version 대형 배지 + 등록 메타 전면, 운항 식별은 한 줄 compact.
// 개정 이력 추적·파일 검색·감사 대응 시나리오 우선.
function FplCard({
  doc,
  schedule,
  isSelected,
  onClick,
  onDelete,
}: {
  doc: Document;
  schedule: Schedule | undefined;
  isSelected: boolean;
  onClick: () => void;
  onDelete?: () => void;
}) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const downloadUrl =
    doc.scheduleId && getDocumentFileUrl("fpl", doc.scheduleId, doc.version);

  // ISO "2026-05-15T14:32:07" → "2026-05-15 14:32"
  const createdAtDisplay = doc.createdAt
    ? doc.createdAt.slice(0, 16).replace("T", " ")
    : null;

  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-3 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border",
      )}
    >
      {/* Zone 1: 운항 식별 — compact 한 줄 (scheduleNo · callsign · 노선 · 날짜) */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2 min-w-0">
        <SquareChartGantt className="h-3.5 w-3.5 text-primary flex-none" />
        <span className="font-medium text-foreground truncate">
          {schedule?.scheduleNo ?? doc.scheduleId?.slice(0, 8) ?? "-"}
        </span>
        {schedule?.callsign && (
          <span className="font-mono flex-none">{schedule.callsign}</span>
        )}
        {schedule ? (
          <>
            <span className="flex-none">·</span>
            <span className="flex-none">
              {schedule.departureHeliportId ?? "?"} →{" "}
              {schedule.arrivalHeliportId ?? "?"}
            </span>
            <span className="flex-none">·</span>
            <span className="flex-none tabular-nums">
              {schedule.flightDate ?? doc.docDate ?? "-"}
            </span>
          </>
        ) : doc.docDate ? (
          <>
            <span className="flex-none">·</span>
            <span className="flex-none tabular-nums">{doc.docDate}</span>
          </>
        ) : null}
      </div>

      {/* Zone 2: version 대형 배지 + 등록일시 + 등록자 */}
      <div className="flex items-start gap-3 mb-2">
        <Badge
          variant="outline"
          className="text-base font-bold font-mono px-3 py-1.5 h-auto border-primary/30 bg-primary/5 text-primary flex-none"
        >
          v{doc.version ?? "-"}
        </Badge>
        <div className="min-w-0 flex-1 space-y-0.5">
          {createdAtDisplay && (
            <div className="text-xs font-medium text-foreground font-mono tabular-nums">
              {createdAtDisplay}
            </div>
          )}
          {doc.createdBy && (
            <div className="text-xs text-muted-foreground truncate">
              {doc.createdBy}
            </div>
          )}
        </div>
      </div>

      {/* Zone 3: 파일명 + 다운로드 + 삭제 */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-muted-foreground truncate min-w-0">
          {doc.originalFilename ?? "-"}
        </span>
        <div className="flex items-center gap-1 flex-none">
          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 px-2 py-1 rounded hover:bg-primary/5 transition-colors"
              title={t({ ko: "다운로드", en: "Download" })}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t({ ko: "다운로드", en: "DL" })}</span>
            </a>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              disabled={!canWrite("documentation")}
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title={t({ ko: "삭제", en: "Delete" })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
