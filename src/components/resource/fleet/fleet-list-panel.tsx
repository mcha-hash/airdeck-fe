"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Plane,
  CheckCircle,
  Wrench,
  Ban,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import {
  FleetFilters,
  type FleetFilterValues,
} from "@/components/resource/fleet/fleet-filters";
import type { Aircraft } from "@/services/aircraft";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { FleetCard } from "./fleet-card";

interface FleetListPanelProps {
  aircrafts: Aircraft[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: FleetFilterValues) => void;
  onSelect: (aircraft: Aircraft) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  totalElements?: number;
  onPageChange?: (page: number) => void;
}

const statusBadge: Record<string, { color: string; icon: React.ElementType }> = {
  AVAILABLE: {
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  IN_FLIGHT: {
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    icon: Plane,
  },
  MAINTENANCE: {
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    icon: Wrench,
  },
  GROUNDED: {
    color: "bg-red-500/10 text-red-600 border-red-500/20",
    icon: Ban,
  },
};

const FALLBACK = {
  color: "bg-gray-500/10 text-gray-600 border-gray-500/20",
  icon: Plane,
};

const columns: ColumnDef<Aircraft>[] = [
  {
    header: "Registration",
    accessorKey: "registrationNo",
    cellClassName: "font-medium",
  },
  {
    header: "Model",
    cell: (a) => a.aircraftModel ?? a.aircraftType ?? "-",
  },
  {
    header: "Base",
    cell: (a) => a.baseHeliportName ?? "-",
  },
  {
    header: "Status",
    cell: (aircraft) => {
      const info =
        statusBadge[(aircraft.status ?? "").toUpperCase()] ?? FALLBACK;
      const StatusIcon = info.icon;
      return (
        <Badge
          variant="outline"
          className={`text-xs px-2 py-0.5 flex items-center gap-1 ${info.color}`}
        >
          <StatusIcon className="h-3 w-3" />
          {aircraft.status ?? "-"}
        </Badge>
      );
    },
  },
];

export function FleetListPanel({
  aircrafts,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
  page = 0,
  pageSize,
  totalPages,
  totalElements,
  onPageChange,
}: FleetListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <FleetFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {typeof totalElements === "number" ? `총 ${totalElements}건` : ""}
          </div>
          <div className="flex items-center gap-2">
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
            </div>
            <Button size="sm" onClick={onCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New Aircraft
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {isLoading ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="fleet-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">Loading aircraft…</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="fleet-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">목록을 불러오지 못했습니다.</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    다시 시도
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : aircrafts.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="fleet-empty"
              >
                <Plane className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No aircraft found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            aircrafts.map((aircraft) => (
              <FleetCard
                key={aircraft.id}
                aircraft={aircraft}
                isSelected={selectedId === aircraft.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={aircrafts.filter(
                (a): a is Aircraft & { id: string } => typeof a.id === "string"
              )}
              columns={columns as ColumnDef<Aircraft & { id: string }>[]}
              selectedId={selectedId}
              onRowClick={onSelect}
            />
          )}
        </div>
      </ScrollArea>

      {totalPages && totalPages > 1 && onPageChange ? (
        <div className="flex-none flex items-center justify-between pt-2 border-t">
          <div className="text-xs text-muted-foreground">
            {page + 1} / {totalPages} 페이지
            {pageSize ? ` · ${pageSize}건/페이지` : ""}
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 0}
              onClick={() => onPageChange(page - 1)}
            >
              이전
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages - 1}
              onClick={() => onPageChange(page + 1)}
            >
              다음
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
