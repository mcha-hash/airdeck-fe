"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  MapPin,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import {
  HeliportsFilters,
  type HeliportFilterValues,
} from "@/components/resource/heliports/heliports-filters";
import type { Heliport } from "@/services/heliport";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { HeliportCard } from "./heliport-card";

interface HeliportsListPanelProps {
  heliports: Heliport[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: HeliportFilterValues) => void;
  onSelect: (heliport: Heliport) => void;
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

const columns: ColumnDef<Heliport & { id: string }>[] = [
  {
    header: "Code",
    cell: (h) => h.heliportCode ?? "-",
    cellClassName: "font-mono font-medium",
  },
  { header: "Name", cell: (h) => h.heliportName ?? "-" },
  { header: "Region", cell: (h) => h.region ?? "-" },
  {
    header: "Status",
    cell: (h) => (
      <Badge variant="outline" className="text-xs px-2 py-0.5">
        {h.status ?? "-"}
      </Badge>
    ),
  },
];

export function HeliportsListPanel({
  heliports,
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
}: HeliportsListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <HeliportsFilters onFilter={onFilter} />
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
              New Heliport
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2">
          {isLoading ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="heliport-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">Loading heliports…</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="heliport-error"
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
          ) : heliports.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="heliport-empty"
              >
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No heliports found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            heliports.map((h) => (
              <HeliportCard
                key={h.id}
                heliport={h}
                isSelected={selectedId === h.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={heliports.filter(
                (h): h is Heliport & { id: string } => typeof h.id === "string"
              )}
              columns={columns}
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
