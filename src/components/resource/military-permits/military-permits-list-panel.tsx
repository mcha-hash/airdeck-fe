"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Shield,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import {
  MilitaryPermitsFilters,
  type MilitaryPermitFilterValues,
} from "@/components/resource/military-permits/military-permits-filters";
import type { MilitaryPermit } from "@/services/military-permit";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { MilitaryPermitCard } from "./military-permit-card";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { StatusBadge } from "@/components/common/status-badge";
import { MILITARY_PERMIT_STATUS } from "@/lib/status";
import { L } from "@/lib/i18n/common";

interface MilitaryPermitsListPanelProps {
  permits: MilitaryPermit[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: MilitaryPermitFilterValues) => void;
  onSelect: (permit: MilitaryPermit) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function MilitaryPermitsListPanel({
  permits,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: MilitaryPermitsListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<MilitaryPermit & { id: string }>[]>(
    () => [
      {
        header: t("resource.military-permits.military-permits-list-panel.permitNo"),
        cell: (p) => p.permitNo ?? "-",
        cellClassName: "font-mono font-medium whitespace-nowrap",
      },
      {
        header: t("resource.military-permits.military-permits-list-panel.route"),
        cell: (p) =>
          p.departureHeliportId || p.arrivalHeliportId
            ? `${p.departureHeliportId ?? "—"} → ${p.arrivalHeliportId ?? "—"}`
            : "-",
        cellClassName: "font-mono whitespace-nowrap",
      },
      {
        header: t("resource.military-permits.military-permits-list-panel.validFromTo"),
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
            config={MILITARY_PERMIT_STATUS}
            value={(p.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t("resource.military-permits.military-permits-list-panel.issuingAuthority"),
        cell: (p) => p.issuingAuthority ?? "-",
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
    ],
    [t]
  );

  // DataTable 의 T extends { id: string } 제약 충족: permitNo → id 매핑
  const tableData = React.useMemo(
    () =>
      permits
        .filter(
          (p): p is MilitaryPermit & { permitNo: string } =>
            typeof p.permitNo === "string"
        )
        .map((p) => ({ ...p, id: p.permitNo })),
    [permits]
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <MilitaryPermitsFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.military-permits.military-permits-list-panel.permitscountTotal", { permitsCount: permits.length })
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
                {t("resource.military-permits.military-permits-list-panel.newPermit")}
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
                  {t("resource.military-permits.military-permits-list-panel.loadingMilitaryPermits")}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t("resource.military-permits.military-permits-list-panel.failedToLoadPermit")}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : permits.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Shield className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t("resource.military-permits.military-permits-list-panel.noMilitaryPermitsFound")}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={permits}
              pageSize={20}
              renderItem={(p) => (
                <MilitaryPermitCard
                  key={p.permitNo}
                  permit={p}
                  isSelected={selectedId === p.permitNo}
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
