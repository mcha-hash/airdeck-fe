"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Calendar,
  LayoutList,
  TableOfContents,
  GanttChartSquare,
  FileText,
  ChevronRight,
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
import { ScheduleTimelineView } from "./schedule-timeline-view";
import { StatusBadge } from "@/components/common/status-badge";
import { SCHEDULE_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { useCrewList } from "@/services/crew";
import { computeDelay } from "@/lib/schedule-delay";
import { cn } from "@/lib/utils";

type ScheduleGroup = {
  contractId: string;
  contractLabel: string;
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
    groups.push({ contractId, contractLabel, schedules: list });
  }
  // 그룹 정렬: contractId asc, __orphan__ 은 맨 뒤
  groups.sort((a, b) => {
    if (a.contractId === "__orphan__") return 1;
    if (b.contractId === "__orphan__") return -1;
    return a.contractId.localeCompare(b.contractId);
  });
  return groups;
}

interface ScheduleListPanelProps {
  schedules: Schedule[];
  selectedId: string | null;
  viewMode: "card" | "grid" | "timeline";
  onViewModeChange: (mode: "card" | "grid" | "timeline") => void;
  onFilter: (filters: FilterRecord) => void;
  onSelect: (schedule: Schedule) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  /** status bar 활성 status. ScheduleStatusCards 로 그대로 전달. */
  activeStatus?: string;
  /** status bar 클릭 콜백. null = All 로 해제. */
  onStatusClick?: (status: string | null) => void;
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
}: ScheduleListPanelProps) {
  const { t } = useLanguage();

  const [collapsedGroups, setCollapsedGroups] = React.useState<Set<string>>(
    new Set()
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

  // delay 분을 시각 단서로 표시: 양수=warning, 음수=success(조기), 0=success(정시), null=muted
  const renderDelay = (mins: number | null) => {
    if (mins === null) {
      return <span className="text-muted-foreground">-</span>;
    }
    if (mins === 0) {
      return <span className="text-success">on time</span>;
    }
    if (mins > 0) {
      return <span className="text-warning">+{mins}m</span>;
    }
    return <span className="text-success">{mins}m</span>;
  };

  const columns: ColumnDef<Schedule>[] = [
    {
      header: t({ ko: "스케줄 번호", en: "Schedule No." }),
      accessorKey: "scheduleNo",
      cellClassName: "whitespace-nowrap",
    },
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
    },
    {
      header: t({ ko: "노선", en: "Route" }),
      cell: (schedule) =>
        `${schedule.departureHeliportId ?? "-"} → ${
          schedule.arrivalHeliportId ?? "-"
        }`,
      cellClassName: "font-medium",
    },
    {
      header: t({ ko: "일정", en: "Schedule" }),
      cell: (schedule) => (
        <div className="leading-tight">
          <div className="font-mono text-sm font-medium text-foreground">
            {schedule.flightDate ?? "-"}
          </div>
          <div className="font-mono text-xs text-muted-foreground">
            {formatLocalTime(schedule.etd) || "-"} ~{" "}
            {formatLocalTime(schedule.eta) || "-"}
          </div>
        </div>
      ),
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "실제 시각", en: "ATD/ATA" }),
      cell: (schedule) => {
        const atd = formatLocalTime(schedule.atd);
        const ata = formatLocalTime(schedule.ata);
        if (!atd && !ata) {
          return <span className="text-muted-foreground text-xs">-</span>;
        }
        return (
          <div className="text-xs font-mono leading-tight">
            <div>{atd || "-"}</div>
            <div>{ata || "-"}</div>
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
      header: t({ ko: "상태", en: "Status" }),
      cell: (schedule) =>
        schedule.status ? (
          <StatusBadge config={SCHEDULE_STATUS} value={schedule.status} />
        ) : null,
    },
    {
      header: t({ ko: "지연", en: "Delay" }),
      cell: (schedule) => {
        // 출발 지연: ATD vs ETD, 도착 지연: ATA vs ETA — ATD/ATA 컬럼과 같은 행 순서 유지
        const depDelay = computeDelay(schedule.etd, schedule.atd);
        const arrDelay = computeDelay(schedule.eta, schedule.ata);
        if (depDelay === null && arrDelay === null) {
          return <span className="text-muted-foreground text-xs">-</span>;
        }
        return (
          <div className="text-xs font-mono leading-tight space-y-0.5">
            <div>{renderDelay(depDelay)}</div>
            <div>{renderDelay(arrDelay)}</div>
          </div>
        );
      },
      cellClassName: "whitespace-nowrap",
    },
    {
      header: t({ ko: "승객", en: "Pax" }),
      cell: (schedule) => schedule.passengerCount ?? 0,
      cellClassName: "text-center",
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
            <p className="text-sm">{t({ ko: "스케줄을 불러오지 못했습니다", en: "Failed to load schedules" })}</p>
          </div>
        </Card>
      );
    }
    if (schedules.length === 0) {
      return (
        <Card className="p-8" data-testid="schedule-list-empty">
          <div className="text-center text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">{t({ ko: "스케줄이 없습니다", en: "No schedules found" })}</p>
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
      case "grid": {
        const validSchedules = schedules.filter(
          (s): s is Schedule & { id: string } => Boolean(s.id)
        );
        const groups = groupByContract(validSchedules, t);
        if (groups.length === 0) {
          return (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">{t({ ko: "스케줄이 없습니다", en: "No schedules found" })}</p>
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
                  const isExpanded = !collapsedGroups.has(group.contractId);
                  return (
                    <React.Fragment key={group.contractId}>
                      {/* 섹션 헤더 row */}
                      <tr
                        className="bg-muted/40 border-t-2 border-primary/30 hover:bg-muted/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => toggleGroup(group.contractId)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleGroup(group.contractId);
                          }
                        }}
                      >
                        <td colSpan={columns.length} className="px-3 py-2">
                          <div className="flex items-center gap-2 text-sm">
                            <ChevronRight
                              className={cn(
                                "h-4 w-4 transition-transform shrink-0 text-muted-foreground",
                                isExpanded ? "rotate-90" : "rotate-0"
                              )}
                            />
                            <FileText className="h-3.5 w-3.5 text-primary" />
                            <span
                              className={
                                group.contractId === "__orphan__"
                                  ? "font-semibold"
                                  : "font-mono font-semibold"
                              }
                            >
                              {group.contractLabel}
                            </span>
                            <span className="text-muted-foreground">·</span>
                            <Badge variant="outline" className="font-mono text-xs">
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
                                  : "border-border hover:bg-muted/50 dark:hover:bg-muted/70"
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
      case "timeline":
        return (
          <div className="w-full min-w-0 overflow-visible">
            <ScheduleTimelineView
              schedules={schedules}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <ScheduleFilters onFilter={onFilter} />
        <ScheduleStatusCards
          schedules={schedules}
          activeStatus={activeStatus}
          onStatusClick={onStatusClick}
        />
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "timeline" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("timeline")}
            >
              <GanttChartSquare className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            {t({ ko: "새 스케줄", en: "New Schedule" })}
          </Button>
        </div>
      </div>
      {viewMode === "timeline" ? (
        <div className="flex-1 min-h-0 overflow-auto pr-4">
          {renderContent()}
        </div>
      ) : (
        <ScrollArea className="flex-1 min-h-0 pr-4">
          {renderContent()}
        </ScrollArea>
      )}
    </div>
  );
}
