"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  FileText,
  LayoutList,
  TableOfContents,
  Trash2,
} from "lucide-react";
import { isWithinInterval, parseISO } from "date-fns";

import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useDocumentGlobalList,
  useDeleteDocument,
  getDocumentFileUrl,
  type Document,
} from "@/services/documents";
import { useDocumentationStore } from "@/store/use-documentation-store";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { DailyFlightLogDetailPanel } from "./daily-flight-log-detail-panel";
import { DailyFlightLogFilters } from "./daily-flight-log-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { type ColumnDef } from "@/components/common/data-table";
import { ConfirmationModal } from "@/components/common/confirm-dialog";

// DataTable 은 { id: string } 제약 — wrapper 타입
type DocRow = Document & { id: string };

// docDate 기반 그룹 타입
type DocGroup = {
  date: string;
  docs: Document[];
};

// filteredDocs 를 docDate 별로 묶어 그룹 배열로 변환
function groupByDate(docs: Document[]): DocGroup[] {
  const map = new Map<string, Document[]>();
  for (const doc of docs) {
    const key = doc.docDate ?? "__nodate__";
    const arr = map.get(key) ?? [];
    arr.push(doc);
    map.set(key, arr);
  }
  const groups: DocGroup[] = [];
  for (const [date, list] of map) {
    // 그룹 내 정렬: version desc
    list.sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    groups.push({ date, docs: list });
  }
  // 그룹 정렬: 날짜 desc (최신 위), __nodate__ 맨 뒤
  groups.sort((a, b) => {
    if (a.date === "__nodate__") return 1;
    if (b.date === "__nodate__") return -1;
    return b.date.localeCompare(a.date);
  });
  return groups;
}

// 그리드뷰 컬럼
const buildColumns = (
  t: (m: { ko: string; en: string }) => string
): ColumnDef<DocRow>[] => [
  {
    header: t({ ko: "날짜", en: "Date" }),
    cell: (doc) => doc.docDate ?? "-",
    cellClassName: "font-mono font-medium whitespace-nowrap",
  },
  {
    header: t({ ko: "버전", en: "Version" }),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t({ ko: "파일명", en: "Filename" }),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName: "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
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
];

export function DailyFlightLogListPanel() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { setRightPanel } = useDocumentationStore();
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");
  const [filters, setFilters] = React.useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = React.useState<Document | null>(null);

  // BE daily-flight-log 문서 list (PDF + revision)
  const docsQuery = useDocumentGlobalList("daily-flight-log");
  const deleteMutation = useDeleteDocument("daily-flight-log");

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.docDate) {
      toast.error(t({ ko: "삭제 대상 정보 부족", en: "Missing target info" }));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: target.docDate,
        version: target.version ?? undefined,
      });
      toast.success(t({ ko: "삭제 완료", en: "Deleted" }));
      const targetKey = `${target.docDate}-${target.version ?? 0}`;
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

  const columns = buildColumns(t);

  const handleSelect = (doc: Document) => {
    const key = `${doc.docDate ?? doc.id ?? ""}-${doc.version ?? 0}`;
    setSelectedKey(key);
    setRightPanel(<DailyFlightLogDetailPanel doc={doc} />);
  };

  React.useEffect(() => {
    return () => setRightPanel(null);
  }, [setRightPanel]);

  const docs = docsQuery.data ?? [];

  // 운항스케줄 오버레이의 "Documentation 이동"(?date=YYYY-MM-DD)으로 진입 시
  // 해당 날짜의 최신 버전 문서를 자동 선택. 직접 선택했거나(selectedKey) 로딩 중이면 무시.
  React.useEffect(() => {
    if (selectedKey || docsQuery.isPending) return;
    const dateParam = new URLSearchParams(window.location.search).get("date");
    if (!dateParam) return;
    const matches = (docsQuery.data ?? []).filter(
      (d) => d.docDate === dateParam,
    );
    if (matches.length === 0) return;
    const latest = matches.reduce((a, b) =>
      (b.version ?? 0) > (a.version ?? 0) ? b : a,
    );
    const key = `${latest.docDate ?? latest.id ?? ""}-${latest.version ?? 0}`;
    setSelectedKey(key);
    setRightPanel(<DailyFlightLogDetailPanel doc={latest} />);
  }, [docsQuery.data, docsQuery.isPending, selectedKey, setRightPanel]);

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);

  const dateRange = filters.dateRange;
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;

  const filteredDocs = docs.filter((doc) => {
    // 날짜 범위 — doc.docDate 기준
    if (drFrom || drTo) {
      const dateStr = doc.docDate;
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
    return true;
  });

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      {/* 헤더 영역 */}
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t({ ko: "일일 운항일지", en: "Daily Flight Log" })}
          </h2>
        </div>

        <DailyFlightLogFilters onFilter={setFilters} />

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

      {/* data-demo-region: 시연 흐름 바(Shift+D)가 "일자별 자동 보관" 배지로
          이 날짜 그룹 목록만 좁게 지목한다(필터 바 제외). */}
      <ScrollArea
        className="flex-1 min-h-0 pr-1"
        data-demo-region="dfl-groups"
      >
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
                <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t({ ko: "운항일지 문서 없음", en: "No daily flight log documents found" })}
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
                const key = `${doc.docDate ?? doc.id ?? ""}-${doc.version ?? 0}`;
                return (
                  <DflCard
                    key={key}
                    doc={doc}
                    isSelected={selectedKey === key}
                    onClick={() => handleSelect(doc)}
                    onDelete={() => requestDelete(doc)}
                  />
                );
              })}
            </div>
          ) : (
            // 그리드뷰 — docDate 기반 섹션 헤더 그룹핑
            (() => {
              const groups = groupByDate(filteredDocs);
              if (groups.length === 0) {
                return (
                  <Card className="p-8 bg-background/50">
                    <div className="text-center text-muted-foreground">
                      <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      <p className="text-sm font-medium">
                        {t({ ko: "운항일지 문서 없음", en: "No daily flight log documents found" })}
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
                          aria-label={t({ ko: "삭제", en: "Delete" })}
                        />
                      </tr>
                    </thead>
                    <tbody>
                      {groups.map((group) => (
                        <React.Fragment key={group.date}>
                          {/* 섹션 헤더 row */}
                          <tr className="bg-muted/40 border-t-2 border-primary/30">
                            <td colSpan={columns.length + 1} className="px-3 py-2">
                              <div className="flex items-center gap-2 text-sm font-semibold">
                                <CalendarDays className="h-3.5 w-3.5 text-primary" />
                                <span>
                                  {group.date === "__nodate__"
                                    ? t({ ko: "날짜 없음", en: "No date" })
                                    : group.date}
                                </span>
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
                            const key = `${doc.docDate ?? doc.id ?? ""}-${doc.version ?? 0}`;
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
                                    className={cn("px-3 py-2 text-center align-middle", col.cellClassName)}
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
                                    title={t({ ko: "삭제", en: "Delete" })}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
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
        title={t({ ko: "운항일지 삭제", en: "Delete Daily Flight Log" })}
        description={
          deleteTarget ? (
            <>
              {t({
                ko: "다음 운항일지 문서를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
                en: "Delete the following daily flight log document? This action cannot be undone.",
              })}
              <div className="mt-3 rounded-md border bg-muted/30 p-2 text-sm space-y-0.5">
                <div className="font-mono font-semibold">
                  {deleteTarget.docDate ?? "-"}{" "}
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

// DFL 문서 카드 — version 배지 + 등록 메타 전면, 날짜 식별 한 줄 compact.
function DflCard({
  doc,
  isSelected,
  onClick,
  onDelete,
}: {
  doc: Document;
  isSelected: boolean;
  onClick: () => void;
  onDelete?: () => void;
}) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const downloadUrl =
    doc.docDate
      ? getDocumentFileUrl("daily-flight-log", doc.docDate, doc.version)
      : undefined;

  // ISO "2026-05-15T14:32:07" → "2026-05-15 14:32"
  const createdAtDisplay = doc.createdAt
    ? doc.createdAt.slice(0, 16).replace("T", " ")
    : null;

  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-3 cursor-pointer transition-colors hover:bg-accent/50",
        isSelected ? "border-primary bg-primary/5 shadow-md" : "border-border"
      )}
    >
      {/* Zone 1: 날짜 식별 — compact 한 줄 */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2 min-w-0">
        <CalendarDays className="h-3.5 w-3.5 text-primary flex-none" />
        <span className="font-medium text-foreground tabular-nums truncate">
          {doc.docDate ?? "-"}
        </span>
        <span className="flex-none">·</span>
        <span className="flex-none font-mono">DFL</span>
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
              <FileText className="h-3.5 w-3.5" />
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
