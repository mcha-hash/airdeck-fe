"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Users,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import {
  CrewFilters,
  type CrewFilterValues,
} from "@/components/resource/crew/crew-filters";
import type { Crew } from "@/services/crew";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { CrewCard } from "./crew-card";
import { StatusBadge } from "@/components/common/status-badge";
import { CREW_STATUS, CREW_ROLE, MISSION_TYPE } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { ExpiryCell } from "@/components/common/expiry-cell";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface CrewListPanelProps {
  crew: Crew[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: CrewFilterValues) => void;
  onSelect: (crew: Crew) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function CrewListPanel({
  crew,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: CrewListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();
  const columns = React.useMemo<ColumnDef<Crew & { id: string }>[]>(
    () => [
      {
        header: t("resource.crew.crew-list-panel.employeeNo"),
        cell: (c) => c.employeeNo ?? "-",
        cellClassName: "font-mono whitespace-nowrap",
      },
      {
        header: t("resource.crew.crew-list-panel.name"),
        cell: (c) => c.crewName ?? "-",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t("resource.crew.crew-list-panel.role"),
        cell: (c) =>
          c.crewRole ? (
            <StatusBadge config={CREW_ROLE} value={c.crewRole} label={c.crewRole} className="px-1.5 font-mono" />
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        header: t("resource.crew.crew-list-panel.missions"),
        cell: (c) =>
          c.availableMission && c.availableMission.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {c.availableMission.map((code) => (
                <StatusBadge key={code} config={MISSION_TYPE} value={code} label={code} className="px-1.5 font-mono" />
              ))}
            </div>
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        header: t(L.status),
        cell: (c) => (
          <StatusBadge
            config={CREW_STATUS}
            value={(c.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t("resource.crew.crew-list-panel.licenseExpiry"),
        cell: (c) => <ExpiryCell date={c.licenseExpiry} variant="parens" />,
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t("resource.crew.crew-list-panel.medicalExpiry"),
        cell: (c) => <ExpiryCell date={c.medicalExpiry} variant="parens" />,
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
    ],
    [t]
  );
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <CrewFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.crew.crew-list-panel.crewcountTotal", { crewCount: crew.length })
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
                {t("resource.crew.crew-list-panel.newCrew")}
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
                data-testid="crew-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">{t("resource.crew.crew-list-panel.loadingCrew")}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="crew-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t("resource.crew.crew-list-panel.failedToLoadCrew")}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : crew.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="crew-empty"
              >
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">{t("resource.crew.crew-list-panel.noCrewFound")}</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={crew}
              pageSize={20}
              renderItem={(c) => (
                <CrewCard
                  key={c.id}
                  crew={c}
                  isSelected={selectedId === c.id}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={crew.filter(
                (c): c is Crew & { id: string } => typeof c.id === "string"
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
