"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Plus,
  Calendar,
  CalendarDays,
  LayoutList,
  TableOfContents,
  FileText,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import { ScheduleFilters } from "@/components/schedule/schedule-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { ScheduleStatusCards } from "@/components/schedule/schedule-status-cards";
import { type Schedule, formatLocalTime } from "@/services/schedule";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { SkeletonCard } from "@/components/common/skeleton-card";
import { SkeletonTable } from "@/components/common/skeleton-table";
import { ScheduleCard } from "./schedule-card";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { useCrewList } from "@/services/crew";
import { computeDelay, isOnTime } from "@/lib/schedule-delay";
import { cn } from "@/lib/utils";

type ScheduleGroup = {
  /** 그룹 안정 키 — contract 모드에서는 contractId/__orphan__, date 모드에서는 YYYY-MM-DD/__nodate__ */
  groupKey: string;
  groupLabel: string;
  schedules: Schedule[];
};

function groupByContract(
  schedules: Schedule[],
  t: (m: { ko: string; en: string }) => string,
): ScheduleGroup[] {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.reservationContractId ?? "__orphan__";
    const arr = map.get(key) ?? [];
    arr.push(s);
    map.set(key, arr);
  }
  const groups: ScheduleGroup[] = [];
  for (const [contractId, list] of map) {
    // 그룹 내 정렬: flightDate asc → etd asc (없으면 맨 뒤)
    list.sort((a, b) => {
      const da = a.flightDate ?? "￿";
      const db = b.flightDate ?? "￿";
      if (da !== db) return da.localeCompare(db);
      const ea = a.etd ?? "￿";
      const eb = b.etd ?? "￿";
      return ea.localeCompare(eb);
    });
    const contractLabel =
      contractId === "__orphan__"
        ? t({ ko: "기타", en: "Others" })
        : contractId;
    groups.push({ groupKey: contractId, groupLabel: contractLabel, schedules: list });
  }
  // 그룹 정렬: contractId asc, __orphan__ 은 맨 뒤
  groups.sort((a, b) => {
    if (a.groupKey === "__orphan__") return 1;
    if (b.groupKey === "__orphan__") return -1;
    return a.groupKey.localeCompare(b.groupKey);
  });
  return groups;
}

function groupByDate(
  schedules: Schedule[],
  t: (m: { ko: string; en: string }) => string,
): ScheduleGroup[] {
  const map = new Map<string, Schedule[]>();
  for (const s of schedules) {
    const key = s.flightDate ?? "__nodate__";
    const arr = map.get(key) ?? [];
    arr.push(s);
    map.set(key, arr);
  }
  const groups: ScheduleGroup[] = [];
  for (const [dateKey, list] of map) {
    // 그룹 내 정렬: etd asc (없으면 맨 뒤)
    list.sort((a, b) => {
      const ea = a.etd ?? "￿";
      const eb = b.etd ?? "￿";
      return ea.localeCompare(eb);
    });
    const dateLabel =
      dateKey === "__nodate__"
        ? t({ ko: "날짜 미정", en: "No date" })
        : dateKey;
    groups.push({ groupKey: dateKey, groupLabel: dateLabel, schedules: list });
  }
  // 그룹 정렬: 날짜 asc, __nodate__ 은 맨 뒤
  groups.sort((a, b) => {
    if (a.groupKey === "__nodate__") return 1;
    if (b.groupKey === "__nodate__") return -1;
    return a.groupKey.localeCompare(b.groupKey);
  });
  return groups;
}

interface ScheduleListPanelProps {
  schedules: Schedule[];
  selectedId: string | null;
  viewMode: "card" | "grid" | "date";
  onViewModeChange: (mode: "card" | "grid" | "date") => void;
  onFilter: (filters: FilterRecord) => void;
  onSelect: (schedule: Schedule) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  /** status bar 활성 status. ScheduleStatusCards 로 그대로 전달. */
  activeStatus?: string;
  /** status bar 클릭 콜백. null = All 로 해제. */
  onStatusClick?: (status: string | null) => void;
  /** URL ?date= 진입 시 필터 UI 동기화용 외부 주입 값. ScheduleFilters 로 전달. */
  filterOverrides?: FilterRecord;
}

export function ScheduleListPanel({
  schedules,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading = false,
  isError = false,
  activeStatus,
  onStatusClick,
  filterOverrides,
}: ScheduleListPanelProps) {
  const { t } = useLanguage();

  const [collapsedGroups, setCollapsedGroups] = React.useState<Set<string>>(
    new Set(),
  );

  function toggleGroup(contractId: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(contractId)) {
        next.delete(contractId);
      } else {
        next.add(contractId);
      }
      return next;
    });
  }

  // PIC 이름 lookup 용 crew master. react-query 캐시가 schedule-detail-panel 의
  // 동일 호출과 공유되어 추가 fetch 없음.
  const crewListQuery = useCrewList({});
  const crewById = new Map<string, { crewName?: string }>();
  for (const c of crewListQuery.data ?? []) {
    if (c.employeeNo) crewById.set(c.employeeNo, { crewName: c.crewName });
  }

  // 비행시간(분) → "1h 25m" / "45m" 형태
  const formatFlightTime = (mins: number | undefined): string | null => {
    if (mins == null) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  // delay 분을 시각 단서로 표시: |diff| ≤ ON_TIME_THRESHOLD_MIN(10m) = success(정시),
  // 양수 초과 = warning pill(지연, 아이콘 강조), 음수 초과 = success(조기), null = muted.
  const renderDelay = (mins: number | null) => {
    if (mins === null) {
      return <span className="text-muted-foreground">-</span>;
    }
    if (isOnTime(mins)) {
      return <span className="text-success">on time</span>;
    }
    if (mins > 0) {
      return (
        <span className="inline-flex items-center gap-0.5 rounded-md bg-warning/15 border border-warning/30 text-warning px-1.5 py-0.5 font-semibold">
          <AlertTriangle className="h-3 w-3" />+{mins}m
        </span>
      );
    }
    return <span className="text-success">{mins}m</span>;
  };

  const columns: ColumnDef<Schedule>[] = [
    {
      header: t({ ko: "콜사인", en: "Callsign" }),
      cell: (schedule) =>
        schedule.callsign ? (
          <span className="font-mono text-xs">{schedule.callsign}</span>
        ) : (
          <span className="text-muted-foreground">-</span>
        ),
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "기체", en: "Aircraft" }),
      accessorKey: "aircraftId",
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "노선", en: "Route" }),
      cell: (schedule) =>
        `${schedule.departureHeliportId ?? "-"} → ${
          schedule.arrivalHeliportId ?? "-"
        }`,
      cellClassName: "font-medium whitespace-nowrap",
    },
    {
      header: t({ ko: "일자", en: "Date" }),
      cell: (schedule) => (
        <span className="font-mono text-sm font-medium text-foreground">
          {schedule.flightDate ?? "-"}
        </span>
      ),
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({
        ko: "운항 시각 (계획 → 실제)",
        en: "Times (Planned → Actual)",
      }),
      cell: (schedule) => {
        const etd = formatLocalTime(schedule.etd);
        const eta = formatLocalTime(schedule.eta);
        const atd = formatLocalTime(schedule.atd);
        const ata = formatLocalTime(schedule.ata);
        const depDelay = computeDelay(schedule.etd, schedule.atd);
        const arrDelay = computeDelay(schedule.eta, schedule.ata);
        const row = (
          label: string,
          planned: string,
          actual: string,
          delay: number | null,
        ) => (
          <div className="flex items-center gap-1 font-mono text-xs">
            <span className="text-[10px] font-semibold text-muted-foreground w-6">
              {label}
            </span>
            <span className="text-muted-foreground">{planned || "-"}</span>
            <span className="text-muted-foreground">→</span>
            <span
              className={cn(
                actual
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {actual || "-"}
            </span>
            <span className="pl-1.5">{renderDelay(delay)}</span>
          </div>
        );
        return (
          <div className="leading-tight space-y-0.5">
            {row(t({ ko: "출발", en: "DEP" }), etd, atd, depDelay)}
            {row(t({ ko: "도착", en: "ARR" }), eta, ata, arrDelay)}
          </div>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "비행시간", en: "Flight Time" }),
      cell: (schedule) => {
        const formatted = formatFlightTime(schedule.flightTimeMinutes);
        return formatted ? (
          <span className="font-mono text-xs">{formatted}</span>
        ) : (
          <span className="text-muted-foreground text-xs">-</span>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "기장", en: "PIC" }),
      cell: (schedule) => {
        const pic = schedule.crew?.find((c) => c.role === "PIC");
        if (!pic?.crewId) {
          return <span className="text-muted-foreground text-xs">-</span>;
        }
        const master = crewById.get(pic.crewId);
        return (
          <span className="text-xs">
            {master?.crewName ?? (
              <span className="font-mono text-muted-foreground">
                {pic.crewId}
              </span>
            )}
          </span>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "문서", en: "Docs" }),
      cell: (schedule) => {
        const docs = [
          { label: "FPL", done: !!schedule.fplId },
          { label: "W&B", done: !!schedule.wbId },
          { label: "BRIEF", done: !!schedule.briefingSheetId },
        ] as const;
        return (
          <div className="flex items-center gap-1">
            {docs.map((d) => (
              <Badge
                key={d.label}
                variant="outline"
                className={cn(
                  "text-[10px] h-5 px-1.5 font-mono",
                  d.done
                    ? "bg-green-500/10 text-green-600 border-green-500/20 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/30"
                    : "bg-muted text-muted-foreground/60 border-border",
                )}
                title={
                  d.done
                    ? t({ ko: `${d.label} 준비됨`, en: `${d.label} ready` })
                    : t({ ko: `${d.label} 미준비`, en: `${d.label} missing` })
                }
              >
                {d.label}
              </Badge>
            ))}
          </div>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "상태", en: "Status" }),
      cell: (schedule) =>
        schedule.status ? (
          <StatusBadge config={SCHEDULE_STATUS} value={schedule.status} />
        ) : null,
    },
    {
      header: t({ ko: "승객", en: "Pax" }),
      cell: (schedule) => schedule.passengerCount ?? 0,
      cellClassName: "text-center pr-3",
    },
  ];

  const renderContent = () => {
    if (isLoading) {
      return (
        <div data-testid="schedule-list-loading">
          {viewMode === "grid" ? (
            <SkeletonTable columns={columns.length} />
          ) : (
            <SkeletonCard count={4} />
          )}
        </div>
      );
    }
    if (isError) {
      return (
        <Card className="p-8" data-testid="schedule-list-error">
          <div className="text-center text-destructive">
            <p className="text-sm">
              {t({
                ko: "스케줄을 불러오지 못했습니다",
                en: "Failed to load schedules",
              })}
            </p>
          </div>
        </Card>
      );
    }
    if (schedules.length === 0) {
      return (
        <Card className="p-8" data-testid="schedule-list-empty">
          <div className="text-center text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">
              {t({ ko: "스케줄이 없습니다", en: "No schedules found" })}
            </p>
          </div>
        </Card>
      );
    }

    switch (viewMode) {
      case "card":
        return (
          <PaginatedList
            items={schedules}
            pageSize={20}
            selectedKey={selectedId}
            getKey={(schedule) => schedule.id}
            renderItem={(schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                isSelected={selectedId === schedule.id}
                onSelect={onSelect}
              />
            )}
          />
        );
      case "grid":
      case "date": {
        const validSchedules = schedules.filter(
          (s): s is Schedule & { id: string } => Boolean(s.id),
        );
        const groups =
          viewMode === "grid"
            ? groupByContract(validSchedules, t)
            : groupByDate(validSchedules, t);
        if (groups.length === 0) {
          return (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t({ ko: "스케줄이 없습니다", en: "No schedules found" })}
                </p>
              </div>
            </Card>
          );
        }
        return (
          // border/rounded chrome 만 담당. 스크롤은 외부 ScrollArea 가 처리 (thumb 이 grid 바깥에 위치).
          // overflow-clip: 모서리에서 자르되 새 scroll container 를 만들지 않음 → sticky thead 는
          // 외부 ScrollArea Viewport 에 정상 정착 (overflow-hidden 은 sticky containing block 을 새로 만들어 깨짐).
          <div className="rounded-lg border border-border bg-background overflow-clip">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 z-20 bg-muted">
                <tr>
                  {columns.map((col, idx) => (
                    <th
                      key={col.header}
                      className={cn(
                        "bg-muted px-3 py-2 text-left font-semibold text-muted-foreground text-xs border-b border-border",
                        idx === columns.length - 1 && "pr-3",
                      )}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const isExpanded = !collapsedGroups.has(group.groupKey);
                  const isPlaceholder =
                    group.groupKey === "__orphan__" ||
                    group.groupKey === "__nodate__";
                  return (
                    <React.Fragment key={group.groupKey}>
                      {/* 섹션 헤더 row */}
                      <tr
                        className="bg-muted/40 border-t-2 border-primary/30 hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => toggleGroup(group.groupKey)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleGroup(group.groupKey);
                          }
                        }}
                      >
                        <td colSpan={columns.length} className="px-3 py-2">
                          <div className="flex items-center gap-2 text-sm">
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 transition-transform shrink-0 text-muted-foreground",
                                isExpanded ? "rotate-90" : "rotate-0",
                              )}
                            />
                            {viewMode === "grid" ? (
                              <FileText className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <CalendarDays className="h-3.5 w-3.5 text-primary" />
                            )}
                            <span
                              className={
                                isPlaceholder
                                  ? "font-semibold"
                                  : "font-mono font-semibold"
                              }
                            >
                              {group.groupLabel}
                            </span>
                            <span className="text-muted-foreground">·</span>
                            <Badge
                              variant="outline"
                              className="font-mono text-xs"
                            >
                              {group.schedules.length}{" "}
                              {t({ ko: "운항", en: "flights" })}
                            </Badge>
                          </div>
                        </td>
                      </tr>
                      {/* schedule rows */}
                      {isExpanded &&
                        group.schedules.map((schedule) => {
                          const isSelected = selectedId === schedule.id;
                          return (
                            <tr
                              key={schedule.id}
                              className={cn(
                                "border-b cursor-pointer transition-colors",
                                isSelected
                                  ? "bg-primary/15 dark:bg-primary/30 border-primary/40 dark:border-primary/50 font-medium"
                                  : "border-border hover:bg-muted/50 dark:hover:bg-muted/70",
                              )}
                              onClick={() => onSelect(schedule)}
                            >
                              {columns.map((col, idx) => (
                                <td
                                  key={idx}
                                  className={cn("px-3 py-2", col.cellClassName)}
                                >
                                  {col.cell
                                    ? col.cell(schedule)
                                    : col.accessorKey != null
                                      ? (() => {
                                          const v = schedule[col.accessorKey!];
                                          return v != null ? String(v) : "-";
                                        })()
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
      }
      default:
        return null;
    }
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <ScheduleFilters onFilter={onFilter} valueOverrides={filterOverrides} />
        <ScheduleStatusCards
          schedules={schedules}
          activeStatus={activeStatus}
          onStatusClick={onStatusClick}
        />
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "card" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => onViewModeChange("card")}
                  aria-label={t({ ko: "카드 보기", en: "Card view" })}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "카드 보기", en: "Card view" })}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => onViewModeChange("grid")}
                  aria-label={t({ ko: "계약 그룹", en: "Group by contract" })}
                >
                  <TableOfContents className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "계약 그룹", en: "Group by contract" })}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={viewMode === "date" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2"
                  onClick={() => onViewModeChange("date")}
                  aria-label={t({ ko: "날짜 그룹", en: "Group by date" })}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                hideArrow
                className="bg-popover text-popover-foreground border border-border shadow-md"
              >
                {t({ ko: "날짜 그룹", en: "Group by date" })}
              </TooltipContent>
            </Tooltip>
          </div>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            {t({ ko: "새 스케줄", en: "New Schedule" })}
          </Button>
        </div>
      </div>
      {/* grid/date 모드: ScrollArea 는 카드/타임라인과 동일 패턴(pr-3, border 없음 → thumb 은 grid 바깥).
          Radix Viewport 내부 wrapper div(display:table) 가 sticky 를 깨므로 인라인 셀렉터로 block 강제. */}
      {viewMode === "grid" || viewMode === "date" ? (
        <ScrollArea className="flex-1 min-h-0 pr-3 [&>[data-slot=scroll-area-viewport]>div]:!block">
          <div className="pb-4">{renderContent()}</div>
        </ScrollArea>
      ) : (
        <ScrollArea className="flex-1 min-h-0 pr-3">
          <div className="space-y-3 pb-4">{renderContent()}</div>
        </ScrollArea>
      )}
    </div>
  );
}
