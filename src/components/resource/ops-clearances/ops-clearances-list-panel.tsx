"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Stamp,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import {
  OpsClearancesFilters,
  type OpsClearanceFilterValues,
} from "@/components/resource/ops-clearances/ops-clearances-filters";
import type { OpsClearance } from "@/services/ops-clearance";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { OpsClearanceCard } from "./ops-clearance-card";
import { useLanguage } from "@/components/layout/language-provider";
import { StatusBadge } from "@/components/common/status-badge";
import { OPS_CLEARANCE_STATUS } from "@/lib/status";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface OpsClearancesListPanelProps {
  clearances: OpsClearance[];
  scheduleMap: Record<string, string>;
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: OpsClearanceFilterValues) => void;
  onSelect: (clearance: OpsClearance) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function OpsClearancesListPanel({
  clearances,
  scheduleMap,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: OpsClearancesListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<OpsClearance & { id: string }>[]>(
    () => [
      {
        header: t("resource.ops-clearances.ops-clearances-list-panel.clearanceNo"),
        cell: (p) => p.clearanceNo ?? "-",
        cellClassName: "font-mono font-medium whitespace-nowrap",
      },
      {
        header: t("resource.ops-clearances.ops-clearances-list-panel.schedule"),
        cell: (p) =>
          p.scheduleId
            ? (scheduleMap[p.scheduleId] ?? p.scheduleId.slice(0, 8))
            : "-",
        cellClassName: "font-mono whitespace-nowrap",
      },
      {
        header: t("resource.ops-clearances.ops-clearances-list-panel.validFromTo"),
        cell: (p) =>
          p.validFrom || p.validTo
            ? `${p.validFrom ?? "—"} ~ ${p.validTo ?? "—"}`
            : "-",
        cellClassName: "font-mono whitespace-nowrap",
      },
      {
        header: t(L.status),
        cell: (p) => (
          <StatusBadge
            config={OPS_CLEARANCE_STATUS}
            value={(p.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t("resource.ops-clearances.ops-clearances-list-panel.approver"),
        cell: (p) => p.approver ?? "-",
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
    ],
    [t, scheduleMap]
  );

  // DataTable 의 T extends { id: string } 제약 충족: clearanceNo → id 매핑
  const tableData = React.useMemo(
    () =>
      clearances
        .filter(
          (c): c is OpsClearance & { clearanceNo: string } =>
            typeof c.clearanceNo === "string"
        )
        .map((c) => ({ ...c, id: c.clearanceNo })),
    [clearances]
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <OpsClearancesFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.ops-clearances.ops-clearances-list-panel.clearancescountTotal", { clearancesCount: clearances.length })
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
                {t("resource.ops-clearances.ops-clearances-list-panel.newClearance")}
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
                  {t("resource.ops-clearances.ops-clearances-list-panel.loadingOpsClearances")}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t("resource.ops-clearances.ops-clearances-list-panel.failedToLoadClearance")}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : clearances.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Stamp className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t("resource.ops-clearances.ops-clearances-list-panel.noOpsClearancesFound")}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={clearances}
              pageSize={20}
              renderItem={(c) => (
                <OpsClearanceCard
                  key={c.clearanceNo}
                  clearance={c}
                  scheduleLabel={c.scheduleId ? scheduleMap[c.scheduleId] : undefined}
                  isSelected={selectedId === c.clearanceNo}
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
