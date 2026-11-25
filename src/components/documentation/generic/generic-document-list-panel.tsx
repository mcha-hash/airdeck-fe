"use client";

import * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import {
  useDocumentGlobalList,
  useDeleteDocument,
  type Document,
} from "@/services/documents";
import { GenericDocumentCard } from "./generic-document-card";
import { GenericDocumentFilters } from "./generic-document-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LayoutList, TableOfContents, Trash2 } from "lucide-react";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { isWithinInterval, parseISO } from "date-fns";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import {
  getDocCode,
  getDocRowKey,
  useDocumentSelection,
  useMasterIndex,
  type DocumentPanelConfig,
  type MasterInfo,
} from "./document-panel-config";
import { L } from "@/lib/i18n/common";
import type { Msg } from "@/lib/i18n";

// 문구 참조의 키 문자열 — React key 용
const msgKey = (m: Msg): string => (typeof m === "string" ? m : m.key);

// 자연키(등록번호/헬리포트 코드) 기준 그룹 — 같은 키의 revision 을 한 섹션으로 묶는다.
interface DocGroup {
  code: string;
  master: MasterInfo | undefined;
  docs: Document[];
}

const ORPHAN = "__orphan__";

function groupByCode(
  docs: Document[],
  keyField: DocumentPanelConfig["keyField"],
  masterIndex: Map<string, MasterInfo>,
): DocGroup[] {
  const map = new Map<string, Document[]>();
  for (const doc of docs) {
    const key = getDocCode(doc, keyField) ?? ORPHAN;
    const arr = map.get(key) ?? [];
    arr.push(doc);
    map.set(key, arr);
  }
  const groups: DocGroup[] = [];
  for (const [code, list] of map) {
    list.sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    groups.push({ code, master: masterIndex.get(code), docs: list });
  }
  // 그룹 정렬: 자연키 asc, orphan 은 맨 뒤
  groups.sort((a, b) => {
    if (a.code === ORPHAN) return 1;
    if (b.code === ORPHAN) return -1;
    return a.code.localeCompare(b.code);
  });
  return groups;
}

interface GenericDocumentListPanelProps {
  config: DocumentPanelConfig;
}

export function GenericDocumentListPanel({
  config,
}: GenericDocumentListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { selectedDoc, setSelectedDoc } = useDocumentSelection(config.docType);
  // 기본 grid 뷰 — 마스터 단위 grouping 에서 컬럼 표가 더 효율적 (감항증명서/로그북 컨벤션 동일)
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const { data: docs = [], isLoading } = useDocumentGlobalList(config.docType);
  const masterIndex = useMasterIndex(config.keyField);
  const deleteMutation = useDeleteDocument(config.docType);

  const Icon = config.icon;
  const keyField = config.keyField;

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    const targetCode = target ? getDocCode(target, keyField) : undefined;
    if (!target || !targetCode) {
      toast.error(t("documentation.generic.generic-document-list-panel.missingTargetInfo"));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: targetCode,
        version: target.version ?? undefined,
      });
      toast.success(t("documentation.generic.generic-document-list-panel.deleted"));
      // 삭제한 항목이 현재 선택 중이면 선택 해제
      const selectedKeyMatch =
        selectedDoc &&
        getDocCode(selectedDoc, keyField) === targetCode &&
        (selectedDoc.version ?? 0) === (target.version ?? 0);
      if (selectedKeyMatch) setSelectedDoc(null);
    } catch (err) {
      toast.error(t("documentation.generic.generic-document-list-panel.deleteFailed"));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

  // 클라이언트 사이드 필터링 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
    typeof v === "object" && v !== null && !Array.isArray(v);
  const dateRange = filters.dateRange;
  const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
  const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
  const masterSearch =
    typeof filters.master === "string" ? filters.master : undefined;
  const filenameSearch =
    typeof filters.filename === "string" ? filters.filename : undefined;

  const filteredDocs = docs.filter((doc) => {
    const code = getDocCode(doc, keyField);
    const master = code ? masterIndex.get(code) : undefined;

    if ((drFrom || drTo) && doc.createdAt) {
      const date = parseISO(doc.createdAt.slice(0, 10));
      const from = drFrom;
      const to = drTo ?? from;
      if (from && to) {
        if (!isWithinInterval(date, { start: from, end: to })) return false;
      }
    }

    if (masterSearch) {
      const search = masterSearch.toLowerCase();
      const haystack = [code, master?.primary, master?.secondary]
        .filter(Boolean)
        .map((v) => (v as string).toLowerCase());
      if (!haystack.some((v) => v.includes(search))) return false;
    }

    if (filenameSearch) {
      const search = filenameSearch.toLowerCase();
      if (!doc.originalFilename?.toLowerCase().includes(search)) return false;
    }

    return true;
  });

  const columnLabels: Msg[] = [
    config.codeColumnLabel,
    config.primaryColumnLabel,
    { key: "documentation.generic.generic-document-list-panel.version" },
    config.secondaryColumnLabel,
    L.createdAt,
    { key: "documentation.generic.generic-document-list-panel.filename" },
  ];

  const selectedKey = selectedDoc ? getDocRowKey(selectedDoc, keyField) : null;

  const emptyState = (
    <Card className="p-8 bg-background/50">
      <div className="text-center text-muted-foreground">
        <Icon className="h-12 w-12 mx-auto mb-3 opacity-20" />
        <p className="text-sm font-medium">{t(config.emptyMessage)}</p>
        <p className="text-xs">
          {t("documentation.generic.generic-document-list-panel.tryAdjustingYourFilters")}
        </p>
      </div>
    </Card>
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">{t(config.title)}</h2>
        </div>

        <GenericDocumentFilters config={config} onFilter={setFilters} />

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
            emptyState
          ) : viewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {filteredDocs.map((doc) => {
                const key = getDocRowKey(doc, keyField);
                const code = getDocCode(doc, keyField);
                return (
                  <GenericDocumentCard
                    key={key}
                    config={config}
                    doc={doc}
                    master={code ? masterIndex.get(code) : undefined}
                    isSelected={selectedKey === key}
                    onClick={() => setSelectedDoc(doc)}
                    onDelete={() => requestDelete(doc)}
                  />
                );
              })}
            </div>
          ) : (
            // 그리드뷰 — 자연키(마스터) 기반 섹션 헤더 그룹핑
            <div className="bg-background rounded-lg overflow-hidden border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    {columnLabels.map((label) => (
                      <th
                        key={msgKey(label)}
                        className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs"
                      >
                        {t(label)}
                      </th>
                    ))}
                    <th
                      className="px-3 py-2 text-center font-semibold text-muted-foreground text-xs w-12"
                      aria-label={t(L.delete)}
                    />
                  </tr>
                </thead>
                <tbody>
                  {groupByCode(filteredDocs, keyField, masterIndex).map(
                    (group) => (
                      <React.Fragment key={group.code}>
                        {/* 섹션 헤더 row */}
                        <tr className="bg-muted/40 border-t-2 border-primary/30">
                          <td
                            colSpan={columnLabels.length + 1}
                            className="px-3 py-2"
                          >
                            <div className="flex items-center gap-2 text-sm font-semibold">
                              <Icon className="h-3.5 w-3.5 text-primary" />
                              <span className="font-mono">
                                {group.code === ORPHAN
                                  ? t("documentation.generic.generic-document-list-panel.others")
                                  : group.code}
                              </span>
                              {group.master?.primary && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  {group.master.primary}
                                </span>
                              )}
                              {group.master?.secondary && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  · {group.master.secondary}
                                </span>
                              )}
                              <span className="text-muted-foreground">·</span>
                              <Badge
                                variant="outline"
                                className="font-mono text-xs"
                              >
                                {/* 수량 표현은 언어별 어순이 달라 숫자를 t() 안으로 흡수한다
                                    (ko "개정본 2건" / en "2 revisions"). */}
                                {t("documentation.generic.generic-document-list-panel.docscountRevisionP", { docsCount: group.docs.length, p: group.docs.length === 1 ? "" : "s" })}
                              </Badge>
                            </div>
                          </td>
                        </tr>
                        {/* revision rows */}
                        {group.docs.map((doc) => {
                          const key = getDocRowKey(doc, keyField);
                          const isSelected = selectedKey === key;
                          const code = getDocCode(doc, keyField);
                          const master = code
                            ? masterIndex.get(code)
                            : undefined;
                          const cells = [
                            {
                              content: code ?? "-",
                              className: "font-mono text-xs font-semibold",
                            },
                            {
                              content: master?.primary ?? "-",
                              className: "font-medium",
                            },
                            {
                              content:
                                doc.version != null ? `v${doc.version}` : "-",
                              className: "font-mono text-xs font-semibold",
                            },
                            {
                              content: master?.secondary ?? "-",
                              className: "text-xs",
                            },
                            {
                              content: doc.createdAt
                                ? doc.createdAt.slice(0, 10)
                                : "-",
                              className:
                                "font-mono text-xs text-muted-foreground",
                            },
                            {
                              content: doc.originalFilename ?? "-",
                              className:
                                "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
                            },
                          ];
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
                              {cells.map((cell, idx) => (
                                <td
                                  key={idx}
                                  className={cn(
                                    "px-3 py-2 text-center align-middle",
                                    cell.className,
                                  )}
                                >
                                  {cell.content}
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
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ScrollArea>

      <ConfirmationModal
        open={!!deleteTarget}
        onOpenChange={(o) => {
          if (!o) setDeleteTarget(null);
        }}
        type="danger"
        title={t(config.deleteTitle)}
        description={
          deleteTarget ? (
            <>
              {t(config.deleteDescription)}
              <div className="mt-3 rounded-md border bg-muted/30 p-2 text-sm space-y-0.5">
                <div className="font-mono font-semibold">
                  {getDocCode(deleteTarget, keyField) ?? "-"}{" "}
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
