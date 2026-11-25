"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Plane,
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
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { FleetCard } from "./fleet-card";
import { StatusBadge } from "@/components/common/status-badge";
import { FLEET_STATUS, AIRCRAFT_TYPE } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { ExpiryCell } from "@/components/common/expiry-cell";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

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
}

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
}: FleetListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<Aircraft>[]>(
    () => [
      {
        header: t("resource.fleet.fleet-list-panel.registration"),
        accessorKey: "registrationNo",
        cellClassName: "font-medium whitespace-nowrap",
      },
      {
        header: t("resource.fleet.fleet-list-panel.typeModel"),
        cell: (a) => {
          const hasType = !!a.aircraftType;
          const hasModel = !!a.aircraftModel;
          if (!hasType && !hasModel) return <span className="text-muted-foreground">-</span>;
          return (
            <div className="flex items-center gap-1.5">
              {hasType && (
                <StatusBadge config={AIRCRAFT_TYPE} value={a.aircraftType!.toUpperCase()} />
              )}
              {hasModel && (
                <span className="text-xs text-muted-foreground">{a.aircraftModel}</span>
              )}
            </div>
          );
        },
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t(L.status),
        cell: (aircraft) => (
          <StatusBadge
            config={FLEET_STATUS}
            value={(aircraft.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t("resource.fleet.fleet-list-panel.manufactureDate"),
        cell: (a) =>
          a.manufactureDate ? (
            <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
              {a.manufactureDate}
            </span>
          ) : (
            <span className="text-muted-foreground text-xs">-</span>
          ),
      },
      {
        header: t("resource.fleet.fleet-list-panel.regExpiry"),
        cell: (a) => <ExpiryCell date={a.registrationExpiry} variant="parens" />,
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t("resource.fleet.fleet-list-panel.insuranceExpiry"),
        cell: (a) => <ExpiryCell date={a.insuranceExpiry} variant="parens" />,
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t("resource.fleet.fleet-list-panel.memo"),
        cellClassName: "max-w-[200px] truncate text-xs text-muted-foreground",
        cell: (a) =>
          a.memo ? (
            <span title={a.memo}>{a.memo}</span>
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
    ],
    [t]
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <FleetFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.fleet.fleet-list-panel.aircraftscountTotal", { aircraftsCount: aircrafts.length })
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
                {t("resource.fleet.fleet-list-panel.newAircraft")}
              </Button>
            )}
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
                <p className="text-sm">{t("resource.fleet.fleet-list-panel.loadingAircraft")}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="fleet-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t("resource.fleet.fleet-list-panel.failedToLoadAircraft")}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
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
                <p className="text-sm">{t("resource.fleet.fleet-list-panel.noAircraftFound")}</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={aircrafts}
              pageSize={20}
              selectedKey={selectedId}
              getKey={(aircraft) => aircraft.registrationNo}
              renderItem={(aircraft) => (
                <FleetCard
                  key={aircraft.registrationNo}
                  aircraft={aircraft}
                  isSelected={selectedId === aircraft.registrationNo}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable<Aircraft & { id: string }>
              data={aircrafts
                .filter(
                  (a): a is Aircraft & { registrationNo: string } =>
                    typeof a.registrationNo === "string"
                )
                .map((a) => ({ ...a, id: a.registrationNo }))}
              columns={columns as ColumnDef<Aircraft & { id: string }>[]}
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
