"use client";

import type { TFn } from "@/lib/i18n";
import * as React from "react";
import { useState } from "react";
import { toast } from "sonner";
import { useBriefingStore } from "@/store/use-briefing-store";
import {
  useDocumentGlobalList,
  useDeleteDocument,
} from "@/services/documents";
import { useScheduleList, type Schedule } from "@/services/schedule";
import { collectTripLegs } from "@/lib/trip-legs";
import { BriefingCard } from "./briefing-card";
import { BriefingFilters } from "./briefing-filters";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen,
  LayoutList,
  Link2,
  TableOfContents,
  Trash2,
} from "lucide-react";
import { type ColumnDef } from "@/components/common/data-table";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import type { Document } from "@/services/documents";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { isWithinInterval, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { L } from "@/lib/i18n/common";

type DocRow = Document & { id: string };

// scheduleId 기반 그룹 타입
type DocGroup = {
  scheduleId: string;
  scheduleNo: string;
  docs: Document[];
  /**
   * 이 브리핑이 덮는 연결편 레그 수 (단독편·미확정편은 undefined).
   * 브리핑은 연결편 1편째 스케줄에만 저장되므로, 목록에는 1편째 번호만 뜬다.
   * 2편째 이후 번호로 찾는 사용자가 "없다"고 오해하지 않도록 범위를 병기한다.
   */
  tripLegCount?: number;
  /** 연결편 마지막 레그의 스케줄 번호 — "OP-…-005 ~ -008" 표기용 */
  tripLastScheduleNo?: string;
};

// filteredDocs 를 scheduleId 별로 묶어 그룹 배열로 변환
function groupBySchedule(
  docs: Document[],
  scheduleById: Map<string, Schedule>,
  t: TFn
): DocGroup[] {
  const map = new Map<string, Document[]>();
  for (const doc of docs) {
    const key = doc.scheduleId ?? "__orphan__";
    const arr = map.get(key) ?? [];
    arr.push(doc);
    map.set(key, arr);
  }
  const groups: DocGroup[] = [];
  // 그룹마다 새로 spread 하면 (그룹수 × 스케줄수) 가 된다 — 한 번만 만든다.
  const allSchedules = [...scheduleById.values()];
  for (const [scheduleId, list] of map) {
    // 그룹 내 정렬: version desc
    list.sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
    const schedule = scheduleById.get(scheduleId);
    const scheduleNo =
      scheduleId === "__orphan__"
        ? t("documentation.briefing.briefing-list-panel.others")
        : (schedule?.scheduleNo ?? scheduleId.slice(0, 8));
    // 같은 trip 의 레그 — collectTripLegs 와 동일 기준(tripId + legSequence).
    // 레그가 1개뿐이면(단독편, 또는 OFP 만 만든 1-leg trip) 빈 배열이라 병기하지 않는다.
    const legs = collectTripLegs(allSchedules, schedule);
    groups.push({
      scheduleId,
      scheduleNo,
      docs: list,
      tripLegCount: legs.length > 1 ? legs.length : undefined,
      tripLastScheduleNo: legs[legs.length - 1]?.scheduleNo ?? undefined,
    });
  }
  // 그룹 정렬: scheduleNo asc, orphan 은 맨 뒤
  groups.sort((a, b) => {
    if (a.scheduleId === "__orphan__") return 1;
    if (b.scheduleId === "__orphan__") return -1;
    return a.scheduleNo.localeCompare(b.scheduleNo);
  });
  return groups;
}

// 그리드 뷰용 컬럼 정의 — scheduleById 와 t 를 인자로 받아 컴포넌트 외부에서 호출 가능
const buildColumns = (
  scheduleById: Map<string, Schedule>,
  t: TFn
): ColumnDef<DocRow>[] => [
  {
    header: t("documentation.briefing.briefing-list-panel.scheduleNo"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.scheduleNo ?? doc.scheduleId?.slice(0, 8) ?? "-";
    },
    cellClassName: "font-medium",
  },
  {
    header: t("documentation.briefing.briefing-list-panel.version"),
    cell: (doc) => (doc.version != null ? `v${doc.version}` : "-"),
    cellClassName: "font-mono text-xs font-semibold",
  },
  {
    header: t("documentation.briefing.briefing-list-panel.date"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.flightDate ?? doc.docDate ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t("documentation.briefing.briefing-list-panel.regMark"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      return s?.aircraftId ?? "-";
    },
    cellClassName: "font-mono text-xs",
  },
  {
    header: t("documentation.briefing.briefing-list-panel.route"),
    cell: (doc) => {
      const s = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;
      if (!s) return "-";
      return `${s.departureHeliportId ?? "?"} → ${s.arrivalHeliportId ?? "?"}`;
    },
    cellClassName: "text-xs",
  },
  {
    header: t(L.createdAt),
    cell: (doc) => (doc.createdAt ? doc.createdAt.slice(0, 10) : "-"),
    cellClassName: "font-mono text-xs text-muted-foreground",
  },
  {
    header: t("documentation.briefing.briefing-list-panel.filename"),
    cell: (doc) => doc.originalFilename ?? "-",
    cellClassName:
      "text-xs font-mono text-muted-foreground truncate max-w-[200px]",
  },
];

// dateRange 객체 타입 가드
const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function BriefingListPanel() {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const { selectedDoc, setSelectedDoc } = useBriefingStore();
  const [viewMode, setViewMode] = useState<"card" | "grid">("grid");
  const [filters, setFilters] = useState<FilterRecord>({});
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const { data: docs = [], isLoading } = useDocumentGlobalList("briefing-sheet");
  const { data: schedules = [] } = useScheduleList({});
  const deleteMutation = useDeleteDocument("briefing-sheet");

  const requestDelete = (doc: Document) => setDeleteTarget(doc);
  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target?.scheduleId) {
      toast.error(t("documentation.briefing.briefing-list-panel.missingTargetInfo"));
      return;
    }
    try {
      await deleteMutation.mutateAsync({
        key: target.scheduleId,
        version: target.version ?? undefined,
      });
      toast.success(t("documentation.briefing.briefing-list-panel.deleted"));
      const selectedMatch =
        selectedDoc &&
        selectedDoc.scheduleId === target.scheduleId &&
        (selectedDoc.version ?? 0) === (target.version ?? 0);
      if (selectedMatch) setSelectedDoc(null);
    } catch (err) {
      toast.error(t("documentation.briefing.briefing-list-panel.deleteFailed"));
      console.error(err);
    } finally {
      setDeleteTarget(null);
    }
  };

  // scheduleId → Schedule 빠른 조회 맵 — React Compiler 자동 메모이제이션 (useMemo 금지)
  const scheduleById = new Map<string, Schedule>();
  for (const s of schedules) {
    if (s.id) scheduleById.set(s.id, s);
  }

  // 클라이언트 사이드 필터링 — 4종 필터 적용
  const filteredDocs = docs.filter((doc) => {
    const schedule = doc.scheduleId ? scheduleById.get(doc.scheduleId) : undefined;

    // 1. dateRange — schedule.flightDate 또는 doc.docDate 기준
    if (isDateRangeObj(filters.dateRange)) {
      const from = filters.dateRange.from;
      const to = filters.dateRange.to ?? from;
      const dateStr = schedule?.flightDate ?? doc.docDate;
      if (from && dateStr) {
        const date = parseISO(dateStr);
        if (!isWithinInterval(date, { start: from, end: to ?? from })) {
          return false;
        }
      }
    }

    // 2. scheduleNo — schedule.scheduleNo 부분 일치 (대소문자 무시)
    if (typeof filters.scheduleNo === "string" && filters.scheduleNo) {
      const q = filters.scheduleNo.toLowerCase();
      if (!schedule?.scheduleNo?.toLowerCase().includes(q)) return false;
    }

    // 3. aerodrome — 출발 또는 도착 헬리포트 ID 부분 일치
    if (typeof filters.aerodrome === "string" && filters.aerodrome) {
      const q = filters.aerodrome.toLowerCase();
      const dep = schedule?.departureHeliportId?.toLowerCase() ?? "";
      const arr = schedule?.arrivalHeliportId?.toLowerCase() ?? "";
      if (!dep.includes(q) && !arr.includes(q)) return false;
    }

    // 4. filename — doc.originalFilename 부분 일치
    if (typeof filters.filename === "string" && filters.filename) {
      const q = filters.filename.toLowerCase();
      if (!doc.originalFilename?.toLowerCase().includes(q)) return false;
    }

    return true;
  });

  const columns = buildColumns(scheduleById, t);

  const selectedKey = selectedDoc
    ? `${selectedDoc.scheduleId ?? selectedDoc.id ?? ""}-${selectedDoc.version ?? 0}`
    : null;

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        {/* 타이틀 */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {t("documentation.briefing.briefing-list-panel.briefingSheet")}
          </h2>
        </div>

        {/* 필터 */}
        <BriefingFilters onFilter={setFilters} />

        {/* 뷰모드 토글 — 오른쪽 정렬, 필터 아래 별도 행 */}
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

      {/* 목록 */}
      {/* data-demo-region: 시연 흐름 바(Shift+D)가 "스케줄별 자동 수집" 배지로
          이 스케줄 그룹 목록만 좁게 지목한다(필터 바 제외). */}
      <ScrollArea
        className="flex-1 min-h-0 pr-1"
        data-demo-region="briefing-groups"
      >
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
                <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">
                  {t("documentation.briefing.briefing-list-panel.noBriefingSheetsFound")}
                </p>
                <p className="text-xs">
                  {t("documentation.briefing.briefing-list-panel.tryAdjustingYourFilters")}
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
                  <BriefingCard
                    key={key}
                    doc={doc}
                    schedule={schedule}
                    isSelected={selectedKey === key}
                    onClick={() => setSelectedDoc(doc)}
                    onDelete={() => requestDelete(doc)}
                    canDelete={canWrite("documentation")}
                  />
                );
              })}
            </div>
          ) : (
            // 그리드뷰 — scheduleId 기반 섹션 헤더 그룹핑 (WB 컨벤션: 자체 table)
            (() => {
              const groups = groupBySchedule(filteredDocs, scheduleById, t);
              // 테이블 최소폭이 데이터 컬럼 합(약 670px, 파일명 200px 포함)으로 정해져
              // 좁은 패널 폭에서는 우측 컬럼이 잘린다. overflow-hidden 이면 스크롤로
              // 복구할 수도 없어 내용이 영영 안 보이므로 가로 스크롤을 허용한다.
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
                        const groupSchedule = scheduleById.get(group.scheduleId);
                        return (
                          <React.Fragment key={group.scheduleId}>
                            {/* 섹션 헤더 row */}
                            <tr className="bg-muted/40 border-t-2 border-primary/30">
                              <td colSpan={columns.length + 1} className="px-3 py-2">
                                <div className="flex items-center gap-2 text-sm font-semibold">
                                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                                  <span>{group.scheduleNo}</span>
                                  {groupSchedule?.callsign && (
                                    <span className="font-mono text-xs text-muted-foreground font-normal">
                                      {groupSchedule.callsign}
                                    </span>
                                  )}
                                  {/* 연결편 브리핑은 1편째에만 저장된다 — 덮는 범위를 병기해
                                      2편째 이후 번호로 찾는 사용자가 헤매지 않게 한다.
                                      좁아지면 스케줄 번호 범위부터 줄어들고, 개정본 배지는 지킨다. */}
                                  {group.tripLegCount && (
                                    <Badge
                                      variant="outline"
                                      className="gap-1 border-info/20 bg-info/10 text-xs font-normal text-info"
                                    >
                                      <Link2 className="h-3 w-3" />
                                      {t("documentation.briefing.briefing-list-panel.triplegcountLegs", { tripLegCount: group.tripLegCount })}
                                      {group.tripLastScheduleNo && (
                                        <span className="font-mono">
                                          {group.scheduleNo} ~{" "}
                                          {group.tripLastScheduleNo}
                                        </span>
                                      )}
                                    </Badge>
                                  )}
                                  <span className="text-muted-foreground">·</span>
                                  <Badge variant="outline" className="font-mono text-xs">
                                    {group.docs.length}{" "}
                                    {t("documentation.briefing.briefing-list-panel.revisions")}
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
                                  onClick={() => setSelectedDoc(doc)}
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
        title={t("documentation.briefing.briefing-list-panel.deleteBriefingSheet")}
        description={
          deleteTarget ? (
            <>
              {t("documentation.briefing.briefing-list-panel.deleteTheFollowingBriefing")}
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
        confirmText={t(L.delete)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
