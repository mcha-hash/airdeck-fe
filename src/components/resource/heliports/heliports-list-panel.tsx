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
  HeliportsFilters,
  type HeliportFilterValues,
} from "@/components/resource/heliports/heliports-filters";
import type { Heliport } from "@/services/heliport";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { HeliportCard } from "./heliport-card";
import { HeliportCategoryBadge } from "./heliport-category-badge";
import { HeliportFacilityBadges } from "./heliport-facility-badges";
import { StatusBadge } from "@/components/common/status-badge";
import { HELIPORT_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { Badge } from "@/components/ui/badge";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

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
}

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
}: HeliportsListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<Heliport & { id: string }>[]>(
    () => [
      {
        header: t("resource.heliports.heliports-list-panel.code"),
        cell: (h) => h.heliportCode ?? "-",
        cellClassName: "font-mono font-medium",
      },
      { header: t("resource.heliports.heliports-list-panel.name"), cell: (h) => h.heliportName ?? "-" },
      { header: t("resource.heliports.heliports-list-panel.region"), cell: (h) => h.region ?? "-" },
      {
        header: t("resource.heliports.heliports-list-panel.type"),
        cell: (h) =>
          h.heliportSubtype ? (
            <Badge
              variant="outline"
              // heliportSubtype: 헬리포트 세부 유형 카테고리 → KEEP blue. dark: 변형 누락 보정.
              className="text-xs h-5 px-1.5 bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30"
            >
              {h.heliportSubtype}
            </Badge>
          ) : (
            "-"
          ),
      },
      {
        header: t("resource.heliports.heliports-list-panel.category"),
        cell: (h) =>
          h.heliportType ? <HeliportCategoryBadge heliportType={h.heliportType} /> : "-",
      },
      {
        header: t(L.status),
        cell: (h) => (
          <StatusBadge
            config={HELIPORT_STATUS}
            value={(h.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t("resource.heliports.heliports-list-panel.contactPhone"),
        cell: (h) => h.contactPhone ?? "-",
        cellClassName: "font-mono text-xs whitespace-nowrap",
      },
      {
        header: t("resource.heliports.heliports-list-panel.operatingHours"),
        cell: (h) => h.operatingHours ?? "-",
        cellClassName: "whitespace-nowrap text-xs text-muted-foreground",
      },
      {
        header: t("resource.heliports.heliports-list-panel.facilities"),
        cell: (h) =>
          h.fuelAvailable || h.nightOps || h.obstacleFree ? (
            <HeliportFacilityBadges
              fuelAvailable={h.fuelAvailable}
              nightOps={h.nightOps}
              obstacleFree={h.obstacleFree}
            />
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
        <HeliportsFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.heliports.heliports-list-panel.heliportscountTotal", { heliportsCount: heliports.length })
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
                {t("resource.heliports.heliports-list-panel.newHeliport")}
              </Button>
            )}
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
                <p className="text-sm">{t("resource.heliports.heliports-list-panel.loadingHeliports")}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="heliport-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t("resource.heliports.heliports-list-panel.failedToLoadHeliport")}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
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
                <p className="text-sm">{t("resource.heliports.heliports-list-panel.noHeliportsFound")}</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={heliports}
              pageSize={20}
              renderItem={(h) => (
                <HeliportCard
                  key={h.id}
                  heliport={h}
                  isSelected={selectedId === h.id}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={heliports.filter(
                (h): h is Heliport & { id: string } => typeof h.id === "string"
              )}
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
