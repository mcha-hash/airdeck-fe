"use client";

import * as React from "react";
import {
  Archive,
  Trash2,
  RotateCcw,
  ArchiveRestore,
  ShieldAlert,
  FileText,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import {
  useTrashList,
  useTrashSummary,
  useArchiveList,
  useArchiveSummary,
  useRestoreItem,
  useArchiveItem,
  usePurgeNow,
  useEmptyTrash,
  useUnarchiveItem,
  type Document,
  type LifecycleResource,
} from "@/services/document-lifecycle";

type LangMap = { ko: string; en: string };

export function ManagementContent() {
  const { t } = useLanguage();
  // Trash/Archive 는 destructive ops 다수 포함 — management 모듈(ADMIN 전용) 권한으로 게이팅.
  const { canRead } = usePermissions();
  const isAdmin = canRead("management");
  // Phase C-1: file-metadata 폐기 → documents 단일 리소스. resource state 고정.
  const resource: LifecycleResource = "documents";

  if (!isAdmin) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <Card className="max-w-md p-6 text-center space-y-2">
          <ShieldAlert className="h-8 w-8 text-muted-foreground mx-auto" />
          <h2 className="text-sm font-semibold">
            {t({ ko: "관리자 전용", en: "Administrator Only" })}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t({
              ko: "휴지통·아카이브는 관리자(ADMIN) 권한이 필요합니다.",
              en: "Trash & Archive require ADMIN role.",
            })}
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-border p-4 bg-background">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t({ ko: "문서 관리", en: "Documents Management" })}
          </h2>
        </div>
      </div>

      <Tabs defaultValue="trash" className="flex-1 flex flex-col min-h-0">
        <div className="px-4 pt-3 flex-none">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="trash">
              <Trash2 className="mr-2 h-4 w-4" />
              {t({ ko: "휴지통", en: "Trash" })}
            </TabsTrigger>
            <TabsTrigger value="archive">
              <Archive className="mr-2 h-4 w-4" />
              {t({ ko: "아카이브", en: "Archive" })}
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <TabsContent value="trash" className="h-full mt-0">
            <TrashPanel resource={resource} />
          </TabsContent>
          <TabsContent value="archive" className="h-full mt-0">
            <ArchivePanel resource={resource} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}


// ─── Trash Panel ────────────────────────────────────────────────────────────

function TrashPanel({ resource }: { resource: LifecycleResource }) {
  const { t } = useLanguage();
  const summaryQuery = useTrashSummary(resource);
  const listQuery = useTrashList(resource);
  const restoreM = useRestoreItem(resource);
  const archiveM = useArchiveItem(resource);
  const purgeM = usePurgeNow(resource);
  const emptyM = useEmptyTrash(resource);

  const [emptyDialogOpen, setEmptyDialogOpen] = React.useState(false);
  const [purgeTargetId, setPurgeTargetId] = React.useState<string | null>(null);

  const handleAction = async (
    fn: () => Promise<unknown>,
    success: LangMap,
    failure: LangMap
  ) => {
    try {
      await fn();
      toast.success(t(success));
    } catch (err) {
      toast.error(t(failure));
      console.error(err);
    }
  };

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {/* Summary */}
        <SummaryCard
          loading={summaryQuery.isLoading}
          data={
            summaryQuery.data
              ? [
                  {
                    label: { ko: "항목 수", en: "Items" },
                    value: summaryQuery.data.count ?? 0,
                  },
                  {
                    label: { ko: "총 용량 (bytes)", en: "Total Bytes" },
                    value: summaryQuery.data.totalBytes ?? 0,
                  },
                  {
                    label: { ko: "보관 기간(일)", en: "Retention Days" },
                    value: summaryQuery.data.retentionDays ?? "-",
                  },
                  {
                    label: { ko: "다음 자동 삭제", en: "Next Purge" },
                    value: summaryQuery.data.nextPurgeAt ?? "-",
                  },
                ]
              : []
          }
        />

        {/* Batch actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="destructive"
            disabled={emptyM.isPending || (listQuery.data?.length ?? 0) === 0}
            onClick={() => setEmptyDialogOpen(true)}
          >
            <Trash2 className="mr-1 h-4 w-4" />
            {t({ ko: "휴지통 비우기", en: "Empty Trash" })}
          </Button>
        </div>

        {/* List */}
        <ItemList
          loading={listQuery.isLoading}
          error={listQuery.isError}
          onRetry={() => listQuery.refetch()}
          items={listQuery.data ?? []}
          emptyMessage={{ ko: "휴지통이 비어 있습니다.", en: "Trash is empty." }}
          renderActions={(item: Document) => (
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={restoreM.isPending}
                onClick={() =>
                  handleAction(
                    () => restoreM.mutateAsync(item.id ?? ""),
                    { ko: "복원되었습니다.", en: "Restored." },
                    { ko: "복원 실패", en: "Failed to restore" }
                  )
                }
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={archiveM.isPending}
                onClick={() =>
                  handleAction(
                    () => archiveM.mutateAsync(item.id ?? ""),
                    {
                      ko: "아카이브로 이동되었습니다.",
                      en: "Moved to archive.",
                    },
                    { ko: "아카이브 실패", en: "Failed to archive" }
                  )
                }
              >
                <Archive className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={purgeM.isPending}
                onClick={() => setPurgeTargetId(item.id ?? null)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        />
      </div>

      <ConfirmationModal
        open={emptyDialogOpen}
        onOpenChange={setEmptyDialogOpen}
        title={t({ ko: "휴지통 비우기", en: "Empty Trash" })}
        description={t({
          ko: "휴지통의 모든 항목이 영구 삭제됩니다. 복구할 수 없습니다.",
          en: "All items in trash will be permanently deleted. This cannot be undone.",
        })}
        confirmText={t({ ko: "비우기", en: "Empty" })}
        type="danger"
        onConfirm={() => {
          handleAction(
            () => emptyM.mutateAsync(),
            { ko: "휴지통이 비워졌습니다.", en: "Trash emptied." },
            { ko: "실패", en: "Failed" }
          );
          setEmptyDialogOpen(false);
        }}
      />

      <ConfirmationModal
        open={!!purgeTargetId}
        onOpenChange={(open) => !open && setPurgeTargetId(null)}
        title={t({ ko: "영구 삭제", en: "Purge Permanently" })}
        description={t({
          ko: "이 항목이 영구 삭제됩니다. 복구할 수 없습니다.",
          en: "This item will be permanently deleted. This cannot be undone.",
        })}
        confirmText={t({ ko: "삭제", en: "Delete" })}
        type="danger"
        onConfirm={() => {
          const id = purgeTargetId;
          setPurgeTargetId(null);
          if (id) {
            handleAction(
              () => purgeM.mutateAsync(id),
              { ko: "영구 삭제되었습니다.", en: "Purged." },
              { ko: "삭제 실패", en: "Failed to purge" }
            );
          }
        }}
      />
    </ScrollArea>
  );
}

// ─── Archive Panel ──────────────────────────────────────────────────────────

function ArchivePanel({ resource }: { resource: LifecycleResource }) {
  const { t } = useLanguage();
  const summaryQuery = useArchiveSummary(resource);
  const listQuery = useArchiveList(resource);
  const unarchiveM = useUnarchiveItem(resource);

  const handleAction = async (
    fn: () => Promise<unknown>,
    success: LangMap,
    failure: LangMap
  ) => {
    try {
      await fn();
      toast.success(t(success));
    } catch (err) {
      toast.error(t(failure));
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
                    label: { ko: "항목 수", en: "Items" },
                    value: summaryQuery.data.count ?? 0,
                  },
                  {
                    label: { ko: "총 용량 (bytes)", en: "Total Bytes" },
                    value: summaryQuery.data.totalBytes ?? 0,
                  },
                  {
                    label: { ko: "최초 보관", en: "Earliest" },
                    value: summaryQuery.data.earliestArchivedAt ?? "-",
                  },
                  {
                    label: { ko: "보관 정책", en: "Policy" },
                    value: summaryQuery.data.archivePolicy ?? "-",
                  },
                ]
              : []
          }
        />

        <ItemList
          loading={listQuery.isLoading}
          error={listQuery.isError}
          onRetry={() => listQuery.refetch()}
          items={listQuery.data ?? []}
          emptyMessage={{
            ko: "아카이브가 비어 있습니다.",
            en: "Archive is empty.",
          }}
          renderActions={(item: Document) => (
            <Button
              size="sm"
              variant="ghost"
              disabled={
                unarchiveM.isPending || summaryQuery.data?.isImmutable === true
              }
              onClick={() =>
                handleAction(
                  () => unarchiveM.mutateAsync(item.id ?? ""),
                  { ko: "복원되었습니다.", en: "Restored." },
                  { ko: "복원 실패", en: "Failed to restore" }
                )
              }
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
            </Button>
          )}
        />
      </div>
    </ScrollArea>
  );
}

// ─── Shared sub-components ───────────────────────────────────────────────────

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
          <div key={item.label.en} className="space-y-1">
            <p className="text-xs text-muted-foreground">{t(item.label)}</p>
            <p className="text-sm font-mono font-semibold">{item.value}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function ItemList({
  loading,
  error,
  onRetry,
  items,
  emptyMessage,
  renderActions,
}: {
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  items: Document[];
  emptyMessage: LangMap;
  renderActions: (item: Document) => React.ReactNode;
}) {
  const { t } = useLanguage();
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  // 에러(예: BE 미연동 404)를 빈 데이터와 구분해 안내 — "비어 있음" 오표시 방지.
  if (error) {
    return (
      <div className="text-center py-8 space-y-3">
        <ShieldAlert className="h-6 w-6 text-muted-foreground mx-auto" />
        <p className="text-sm text-muted-foreground">
          {t({
            ko: "목록을 불러올 수 없습니다. 서버 연동을 준비 중일 수 있습니다.",
            en: "Could not load the list. The server may not be connected yet.",
          })}
        </p>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            {t({ ko: "다시 시도", en: "Retry" })}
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
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <Card key={item.id ?? `idx-${idx}`} className="p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-muted-foreground flex-none" />
                <span className="text-sm font-medium truncate">
                  {item.originalFilename ?? "-"}
                </span>
                {item.type && (
                  <Badge variant="outline" className="font-mono text-xs">
                    {item.type}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground font-mono">
                {item.id?.slice(0, 8) ?? "-"} ·{" "}
                {item.deletedAt ?? item.archivedAt ?? item.createdAt ?? "-"}
              </p>
            </div>
            {renderActions(item)}
          </div>
        </Card>
      ))}
    </div>
  );
}
