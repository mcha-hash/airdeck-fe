"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  WaypointsFilters,
  type WaypointFilterValues,
} from "@/components/resource/waypoints/waypoints-filters";
import type { Waypoint } from "@/services/waypoint";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { WaypointCard } from "./waypoint-card";
import { WaypointAddressCell } from "./waypoint-address-cell";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface WaypointsListPanelProps {
  waypoints: Waypoint[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: WaypointFilterValues) => void;
  onSelect: (waypoint: Waypoint) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function WaypointsListPanel({
  waypoints,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: WaypointsListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<Waypoint & { id: string }>[]>(
    () => [
      {
        header: t("resource.waypoints.waypoints-list-panel.code"),
        cell: (w) => w.waypointCode ?? "-",
        cellClassName: "font-mono font-medium",
      },
      { header: t("resource.waypoints.waypoints-list-panel.name"), cell: (w) => w.waypointName ?? "-" },
      {
        header: t("resource.waypoints.waypoints-list-panel.latitude"),
        cell: (w) =>
          typeof w.latitude === "number" ? w.latitude.toFixed(4) : "-",
        cellClassName: "font-mono",
      },
      {
        header: t("resource.waypoints.waypoints-list-panel.longitude"),
        cell: (w) =>
          typeof w.longitude === "number" ? w.longitude.toFixed(4) : "-",
        cellClassName: "font-mono",
      },
      {
        header: t("resource.waypoints.waypoints-list-panel.address"),
        cell: (w) => (
          <WaypointAddressCell
            latitude={w.latitude}
            longitude={w.longitude}
          />
        ),
        cellClassName: "max-w-[280px] truncate text-xs text-muted-foreground",
      },
    ],
    [t]
  );

  // DataTable 의 T extends { id: string } 제약 충족: waypointCode → id 매핑
  const tableData = React.useMemo(
    () =>
      waypoints
        .filter(
          (w): w is Waypoint & { waypointCode: string } =>
            typeof w.waypointCode === "string"
        )
        .map((w) => ({ ...w, id: w.waypointCode })),
    [waypoints]
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <WaypointsFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.waypoints.waypoints-list-panel.waypointscountTotal", { waypointsCount: waypoints.length })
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
                {t("resource.waypoints.waypoints-list-panel.newWaypoint")}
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
                  {t("resource.waypoints.waypoints-list-panel.loadingWaypoints")}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t("resource.waypoints.waypoints-list-panel.failedToLoadWaypoint")}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : waypoints.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t("resource.waypoints.waypoints-list-panel.noWaypointsFound")}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={waypoints}
              pageSize={20}
              renderItem={(w) => (
                <WaypointCard
                  key={w.waypointCode}
                  waypoint={w}
                  isSelected={selectedId === w.waypointCode}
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
