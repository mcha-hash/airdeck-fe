"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import {
  Plus,
  Fuel,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import type { RouteSegmentDefaultResponse } from "@/services/route-segment-default";
import { RouteSegmentDefaultCard } from "./route-segment-default-card";
import {
  RouteSegmentDefaultFilters,
  type RouteSegmentDefaultFilterValues,
} from "./route-segment-default-filters";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface RouteSegmentDefaultListPanelProps {
  items: RouteSegmentDefaultResponse[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: RouteSegmentDefaultFilterValues) => void;
  onSelect: (item: RouteSegmentDefaultResponse) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function RouteSegmentDefaultListPanel({
  items,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: RouteSegmentDefaultListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<
    ColumnDef<RouteSegmentDefaultResponse & { id: string }>[]
  >(
    () => [
      {
        header: t("resource.fuel-defaults.route-segment-default-list-panel.departure"),
        cell: (v) => v.departureHeliportCode ?? "-",
        cellClassName: "font-mono font-medium",
      },
      {
        header: t("resource.fuel-defaults.route-segment-default-list-panel.arrival"),
        cell: (v) => v.arrivalHeliportCode ?? "-",
        cellClassName: "font-mono font-medium",
      },
      {
        header: t("resource.fuel-defaults.route-segment-default-list-panel.defaultFuelKg"),
        cell: (v) =>
          v.defaultFuelKg != null ? `${v.defaultFuelKg} kg` : "-",
      },
      {
        header: t("resource.fuel-defaults.route-segment-default-list-panel.remark"),
        cell: (v) => v.remark ?? "-",
        cellClassName: "text-xs text-muted-foreground",
      },
    ],
    [t],
  );

  // PaginatedDataTable 의 T extends { id: string } 제약 충족 — id 는 이미 UUID
  const tableData = React.useMemo(
    () =>
      items.filter(
        (v): v is RouteSegmentDefaultResponse & { id: string } =>
          typeof v.id === "string",
      ),
    [items],
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <RouteSegmentDefaultFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.fuel-defaults.route-segment-default-list-panel.itemscountTotal", { itemsCount: items.length })
              : ""}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
              <Button
                variant={viewMode === "card" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => onViewModeChange("card")}
                aria-label={t(L.cardView)}
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => onViewModeChange("grid")}
                aria-label={t(L.gridView)}
              >
                <TableOfContents className="h-3.5 w-3.5" />
              </Button>
            </div>
            {canWrite("resource") && (
              <Button size="sm" onClick={onCreate}>
                <Plus className="mr-2 h-4 w-4" />
                {t("resource.fuel-defaults.route-segment-default-list-panel.newFuelDefault")}
              </Button>
            )}
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2">
          {isLoading ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">
                  {t("resource.fuel-defaults.route-segment-default-list-panel.loadingFuelDefaults")}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t("resource.fuel-defaults.route-segment-default-list-panel.failedToLoadFuel")}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : items.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Fuel className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t("resource.fuel-defaults.route-segment-default-list-panel.noFuelDefaultsDefined")}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={items}
              pageSize={20}
              renderItem={(v) => (
                <RouteSegmentDefaultCard
                  key={v.id}
                  item={v}
                  isSelected={selectedId === v.id}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={tableData}
              columns={columns}
              selectedId={selectedId}
              onRowClick={onSelect}
              pageSize={20}
              mobileCards
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
