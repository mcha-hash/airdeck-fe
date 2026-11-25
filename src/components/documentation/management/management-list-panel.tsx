"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import {
  Archive,
  ArchiveRestore,
  LayoutList,
  RotateCcw,
  ShieldAlert,
  TableOfContents,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  useTrashList,
  useTrashSummary,
  useArchiveList,
  useArchiveSummary,
  useEmptyTrash,
  useRestoreItem,
  useArchiveItem,
  usePurgeNow,
  useUnarchiveItem,
  type Document,
  type LifecycleResource,
} from "@/services/document-lifecycle";
import {
  useManagementStore,
  type ManagementSource,
} from "@/store/use-management-store";
import { cn } from "@/lib/utils";
import { formatDateTimeByLang } from "@/lib/tz";
import { ManagementCard } from "./management-card";
import { L } from "@/lib/i18n/common";

type LangMap = Msg;

// 문구 참조의 키 문자열 — React key 용
const msgKey = (m: Msg): string => (typeof m === "string" ? m : m.key);

const PAGE_SIZE = 10;

// ─── 페이지네이션 바 ────────────────────────────────────────────────────────────

function PaginationBar({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  // 페이지 번호 배열 (최대 7개, 이상이면 말줄임표 사용)
  const pageNumbers: Array<number | "..."> = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    if (start > 2) pageNumbers.push("...");
    for (let i = start; i <= end; i++) pageNumbers.push(i);
    if (end < totalPages - 1) pageNumbers.push("...");
    pageNumbers.push(totalPages);
  }

  return (
    <Pagination className="mt-3">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href="#"
            onClick={(e) => {
              e.preventDefault();
              if (page > 1) onPageChange(page - 1);
            }}
            aria-disabled={page <= 1}
            className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
          />
        </PaginationItem>
        {pageNumbers.map((p, i) =>
          p === "..." ? (
            <PaginationItem key={`ellipsis-${i}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={p}>
              <PaginationLink
                href="#"
                isActive={p === page}
                onClick={(e) => {
                  e.preventDefault();
                  onPageChange(p);
                }}
              >
                {p}
              </PaginationLink>
            </PaginationItem>
          )
        )}
        <PaginationItem>
          <PaginationNext
            href="#"
            onClick={(e) => {
              e.preventDefault();
              if (page < totalPages) onPageChange(page + 1);
            }}
            aria-disabled={page >= totalPages}
            className={
              page >= totalPages ? "pointer-events-none opacity-50" : undefined
            }
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

// ─── 뷰모드 토글 (datagrid 우측 상단) ─────────────────────────────────────────

function ViewModeToggle({
  viewMode,
  onChange,
}: {
  viewMode: "card" | "grid";
  onChange: (v: "card" | "grid") => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
      <Button
        variant={viewMode === "card" ? "secondary" : "ghost"}
        size="sm"
        className="h-7 px-2"
        onClick={() => onChange("card")}
        aria-label={t(L.cardView)}
      >
        <LayoutList className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant={viewMode === "grid" ? "secondary" : "ghost"}
        size="sm"
        className="h-7 px-2"
        onClick={() => onChange("grid")}
        aria-label={t(L.gridView)}
      >
        <TableOfContents className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

// ─── ManagementListPanel ───────────────────────────────────────────────────────

export function ManagementListPanel() {
  const { t } = useLanguage();
  const { canRead } = usePermissions();
  const isAdmin = canRead("management");
  const { setSelected } = useManagementStore();
  const [viewMode, setViewMode] = React.useState<"card" | "grid">("grid");

  if (!isAdmin) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <Card className="max-w-md p-6 text-center space-y-2">
          <ShieldAlert className="h-8 w-8 text-muted-foreground mx-auto" />
          <h2 className="text-sm font-semibold">
            {t("documentation.management.management-list-panel.administratorOnly")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("documentation.management.management-list-panel.trashArchiveRequireAdmin")}
          </p>
        </Card>
      </div>
    );
  }

  const resource: LifecycleResource = "documents";

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none">
        <h2 className="text-xl font-bold tracking-tight">
          {t("documentation.management.management-list-panel.documentsManagement")}
        </h2>
      </div>

      <Tabs
        defaultValue="trash"
        className="flex-1 flex flex-col min-h-0"
        onValueChange={() => setSelected(null)}
      >
        <div className="flex-none">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="trash">
              <Trash2 className="mr-2 h-4 w-4" />
              {t("documentation.management.management-list-panel.trash")}
            </TabsTrigger>
            <TabsTrigger value="archive">
              <Archive className="mr-2 h-4 w-4" />
              {t("documentation.management.management-list-panel.archive")}
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <TabsContent value="trash" className="h-full mt-0">
            <TrashSection
              resource={resource}
              viewMode={viewMode}
              setViewMode={setViewMode}
            />
          </TabsContent>
          <TabsContent value="archive" className="h-full mt-0">
            <ArchiveSection
              resource={resource}
              viewMode={viewMode}
              setViewMode={setViewMode}
            />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}

// ─── 휴지통 섹션 ──────────────────────────────────────────────────────────────

function TrashSection({
  resource,
  viewMode,
  setViewMode,
}: {
  resource: LifecycleResource;
  viewMode: "card" | "grid";
  setViewMode: (v: "card" | "grid") => void;
}) {
  const { t, lang } = useLanguage();
  const { selected, setSelected } = useManagementStore();
  const summaryQuery = useTrashSummary(resource);
  const listQuery = useTrashList(resource);
  const emptyM = useEmptyTrash(resource);
  const restoreM = useRestoreItem(resource);
  const archiveM = useArchiveItem(resource);
  const purgeM = usePurgeNow(resource);

  const [emptyDialogOpen, setEmptyDialogOpen] = React.useState(false);
  const [purgeTargetId, setPurgeTargetId] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(1);

  const items = listQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const clampedPage = Math.min(page, totalPages);
  const pagedItems = items.slice(
    (clampedPage - 1) * PAGE_SIZE,
    clampedPage * PAGE_SIZE
  );

  const handleRestore = async (id: string) => {
    try {
      await restoreM.mutateAsync(id);
      toast.success(t("documentation.management.management-list-panel.restored"));
      if (selected?.doc.id === id && selected?.source === "trash")
        setSelected(null);
    } catch (err) {
      toast.error(t("documentation.management.management-list-panel.failedToRestore"));
      console.error(err);
    }
  };

  const handleArchive = async (id: string) => {
    try {
      await archiveM.mutateAsync(id);
      toast.success(
        t("documentation.management.management-list-panel.movedToArchive")
      );
      if (selected?.doc.id === id && selected?.source === "trash")
        setSelected(null);
    } catch (err) {
      toast.error(t("documentation.management.management-list-panel.failedToArchive"));
      console.error(err);
    }
  };

  const handlePurgeConfirm = async () => {
    if (!purgeTargetId) return;
    const id = purgeTargetId;
    setPurgeTargetId(null);
    try {
      await purgeM.mutateAsync(id);
      toast.success(t("documentation.management.management-list-panel.purged"));
      if (selected?.doc.id === id && selected?.source === "trash")
        setSelected(null);
    } catch (err) {
      toast.error(t("documentation.management.management-list-panel.failedToPurge"));
      console.error(err);
    }
  };

  const handleEmptyTrash = async () => {
    try {
      await emptyM.mutateAsync();
      toast.success(t("documentation.management.management-list-panel.trashEmptied"));
      // 휴지통 비우기 후 현재 선택 항목이 trash 면 초기화
      if (selected?.source === "trash") setSelected(null);
    } catch (err) {
      toast.error(t("documentation.management.management-list-panel.failed"));
      console.error(err);
    }
    setEmptyDialogOpen(false);
  };

  return (
    <>
      <ScrollArea className="h-full">
        <div className="p-4 space-y-4">
          <SummaryCard
            loading={summaryQuery.isLoading}
            data={
              summaryQuery.data
                ? [
                    {
                      label: { key: "documentation.management.management-list-panel.label" },
                      value: summaryQuery.data.count ?? 0,
                    },
                    {
                      label: { key: "documentation.management.management-list-panel.label_2" },
                      value: summaryQuery.data.totalBytes ?? 0,
                    },
                    {
                      label: { key: "documentation.management.management-list-panel.label_3" },
                      value: summaryQuery.data.retentionDays ?? "-",
                    },
                    {
                      label: { key: "documentation.management.management-list-panel.label_4" },
                      value: formatDateTimeByLang(
                        summaryQuery.data.nextPurgeAt,
                        lang
                      ),
                    },
                  ]
                : []
            }
          />

          {/* 액션 + 뷰모드 토글 — datagrid 바로 위 우측 */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Button
              size="sm"
              variant="destructive"
              disabled={emptyM.isPending || items.length === 0}
              onClick={() => setEmptyDialogOpen(true)}
            >
              <Trash2 className="mr-1 h-4 w-4" />
              {t("documentation.management.management-list-panel.emptyTrash")}
            </Button>
            <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
          </div>

          <DocDataGrid
            loading={listQuery.isLoading}
            error={listQuery.isError}
            onRetry={() => listQuery.refetch()}
            items={pagedItems}
            source="trash"
            emptyMessage={{ key: "documentation.management.management-list-panel.trashIsEmpty" }}
            viewMode={viewMode}
            onRestore={handleRestore}
            onArchive={handleArchive}
            onPurge={(id) => setPurgeTargetId(id)}
          />

          {!listQuery.isLoading && !listQuery.isError && items.length > PAGE_SIZE && (
            <PaginationBar
              page={clampedPage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </div>
      </ScrollArea>

      <ConfirmationModal
        open={emptyDialogOpen}
        onOpenChange={setEmptyDialogOpen}
        title={t("documentation.management.management-list-panel.emptyTrash")}
        description={t("documentation.management.management-list-panel.allItemsInTrash")}
        confirmText={t("documentation.management.management-list-panel.empty")}
        type="danger"
        onConfirm={handleEmptyTrash}
      />

      <ConfirmationModal
        open={purgeTargetId !== null}
        onOpenChange={(o) => {
          if (!o) setPurgeTargetId(null);
        }}
        title={t("documentation.management.management-list-panel.purgePermanently")}
        description={t("documentation.management.management-list-panel.thisItemWillBe")}
        confirmText={t(L.delete)}
        type="danger"
        onConfirm={handlePurgeConfirm}
      />
    </>
  );
}

// ─── 아카이브 섹션 ────────────────────────────────────────────────────────────

function ArchiveSection({
  resource,
  viewMode,
  setViewMode,
}: {
  resource: LifecycleResource;
  viewMode: "card" | "grid";
  setViewMode: (v: "card" | "grid") => void;
}) {
  const { selected, setSelected } = useManagementStore();
  const summaryQuery = useArchiveSummary(resource);
  const listQuery = useArchiveList(resource);
  const unarchiveM = useUnarchiveItem(resource);
  const { t, lang } = useLanguage();

  const [page, setPage] = React.useState(1);

  const items = listQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const clampedPage = Math.min(page, totalPages);
  const pagedItems = items.slice(
    (clampedPage - 1) * PAGE_SIZE,
    clampedPage * PAGE_SIZE
  );

  const handleUnarchive = async (id: string) => {
    try {
      await unarchiveM.mutateAsync(id);
      toast.success(t("documentation.management.management-list-panel.restored"));
      if (selected?.doc.id === id && selected?.source === "archive")
        setSelected(null);
    } catch (err) {
      toast.error(t("documentation.management.management-list-panel.failedToRestore"));
      console.error(err);
    }
  };

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        <SummaryCard
          loading={summaryQuery.isLoading}
          data={
            summaryQuery.data
              ? [
                  {
                    label: { key: "documentation.management.management-list-panel.label" },
                    value: summaryQuery.data.count ?? 0,
                  },
                  {
                    label: { key: "documentation.management.management-list-panel.label_2" },
                    value: summaryQuery.data.totalBytes ?? 0,
                  },
                  {
                    label: { key: "documentation.management.management-list-panel.label_5" },
                    value: formatDateTimeByLang(
                      summaryQuery.data.earliestArchivedAt,
                      lang
                    ),
                  },
                  {
                    label: { key: "documentation.management.management-list-panel.label_6" },
                    value: summaryQuery.data.archivePolicy ?? "-",
                  },
                ]
              : []
          }
        />

        {/* 뷰모드 토글 — datagrid 바로 위 우측 */}
        <div className="flex justify-end">
          <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
        </div>

        <DocDataGrid
          loading={listQuery.isLoading}
          error={listQuery.isError}
          onRetry={() => listQuery.refetch()}
          items={pagedItems}
          source="archive"
          emptyMessage={{ key: "documentation.management.management-list-panel.archiveIsEmpty" }}
          viewMode={viewMode}
          onUnarchive={handleUnarchive}
        />

        {!listQuery.isLoading && !listQuery.isError && items.length > PAGE_SIZE && (
          <PaginationBar
            page={clampedPage}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        )}
      </div>
    </ScrollArea>
  );
}

// ─── 플랫 datagrid / 카드뷰 ───────────────────────────────────────────────────

function DocDataGrid({
  loading,
  error,
  onRetry,
  items,
  source,
  emptyMessage,
  viewMode,
  onRestore,
  onArchive,
  onPurge,
  onUnarchive,
}: {
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  items: Document[];
  source: ManagementSource;
  emptyMessage: LangMap;
  viewMode: "card" | "grid";
  onRestore?: (id: string) => void;
  onArchive?: (id: string) => void;
  onPurge?: (id: string) => void;
  onUnarchive?: (id: string) => void;
}) {
  const { t, lang } = useLanguage();
  const { selected, setSelected } = useManagementStore();

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 space-y-3">
        <ShieldAlert className="h-6 w-6 text-muted-foreground mx-auto" />
        <p className="text-sm text-muted-foreground">
          {t("documentation.management.management-list-panel.couldNotLoadThe")}
        </p>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            {t(L.retry)}
          </Button>
        )}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        {t(emptyMessage)}
      </p>
    );
  }

  // 카드뷰
  if (viewMode === "card") {
    return (
      <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
        {items.map((item, idx) => {
          const isSelected =
            selected?.doc.id === item.id && selected?.source === source;
          return (
            <ManagementCard
              key={item.id ?? `idx-${idx}`}
              doc={item}
              source={source}
              isSelected={isSelected}
              onClick={() => setSelected({ doc: item, source })}
              onRestore={
                onRestore ? () => onRestore(item.id ?? "") : undefined
              }
              onArchive={
                onArchive ? () => onArchive(item.id ?? "") : undefined
              }
              onPurge={onPurge ? () => onPurge(item.id ?? "") : undefined}
              onUnarchive={
                onUnarchive ? () => onUnarchive(item.id ?? "") : undefined
              }
            />
          );
        })}
      </div>
    );
  }

  // 그리드뷰 (기존 테이블 + 액션 컬럼)
  return (
    <div className="bg-background rounded-lg overflow-hidden border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 border-b border-border">
          <tr>
            <th className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs">
              {t("documentation.management.management-list-panel.filename")}
            </th>
            <th className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs">
              {t("documentation.management.management-list-panel.type")}
            </th>
            <th className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs">
              ID
            </th>
            <th className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs">
              {source === "trash"
                ? t("documentation.management.management-list-panel.deletedAt")
                : t("documentation.management.management-list-panel.archivedAt")}
            </th>
            <th
              className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs w-28"
              aria-label={t("documentation.management.management-list-panel.actions")}
            />
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const isSelected =
              selected?.doc.id === item.id && selected?.source === source;
            const datetime = formatDateTimeByLang(
              (source === "trash" ? item.deletedAt : item.archivedAt) ??
                item.createdAt,
              lang
            );
            return (
              <tr
                key={item.id ?? `idx-${idx}`}
                className={cn(
                  "border-b cursor-pointer transition-colors",
                  isSelected
                    ? "bg-primary/15 dark:bg-primary/30 border-primary/40 dark:border-primary/50 font-medium"
                    : "border-border hover:bg-muted/50 dark:hover:bg-muted/70"
                )}
                onClick={() => setSelected({ doc: item, source })}
              >
                <td className="px-3 py-2 text-center align-middle text-xs truncate max-w-[200px]">
                  {item.originalFilename ?? "-"}
                </td>
                <td className="px-3 py-2 text-center align-middle">
                  {item.type ? (
                    <Badge variant="outline" className="font-mono text-xs">
                      {item.type}
                    </Badge>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="px-3 py-2 text-center align-middle font-mono text-xs">
                  {item.id?.slice(0, 8) ?? "-"}
                </td>
                <td className="px-3 py-2 text-center align-middle font-mono text-xs text-muted-foreground">
                  {datetime}
                </td>
                <td className="px-3 py-2 text-center align-middle">
                  <div className="flex items-center justify-center gap-1">
                    {source === "trash" ? (
                      <>
                        {onRestore && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRestore(item.id ?? "");
                            }}
                            title={t("documentation.management.management-list-panel.restore")}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {onArchive && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                            onClick={(e) => {
                              e.stopPropagation();
                              onArchive(item.id ?? "");
                            }}
                            title={t("documentation.management.management-list-panel.moveToArchive")}
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {onPurge && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPurge(item.id ?? "");
                            }}
                            title={t("documentation.management.management-list-panel.purge")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </>
                    ) : (
                      onUnarchive && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnarchive(item.id ?? "");
                          }}
                          title={t("documentation.management.management-list-panel.unarchive")}
                        >
                          <ArchiveRestore className="h-3.5 w-3.5" />
                        </Button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── SummaryCard ──────────────────────────────────────────────────────────────

function SummaryCard({
  loading,
  data,
}: {
  loading: boolean;
  data: Array<{ label: LangMap; value: number | string }>;
}) {
  const { t } = useLanguage();
  if (loading) {
    return <Skeleton className="h-20 w-full" />;
  }
  if (data.length === 0) return null;
  return (
    <Card className="p-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {data.map((item) => (
          <div key={msgKey(item.label)} className="space-y-1">
            <p className="text-xs text-muted-foreground">{t(item.label)}</p>
            <p className="text-sm font-mono font-semibold">{item.value}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
