"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { CREW_STATUS, CREW_ROLE, MISSION_TYPE, getStatusConfig } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { ExpiryCell } from "@/components/common/expiry-cell";
import { usePermissions } from "@/hooks/use-permissions";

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
        header: t({ ko: "사원번호", en: "Employee No" }),
        cell: (c) => c.employeeNo ?? "-",
        cellClassName: "font-mono",
      },
      { header: t({ ko: "이름", en: "Name" }), cell: (c) => c.crewName ?? "-" },
      {
        header: t({ ko: "역할", en: "Role" }),
        cell: (c) =>
          c.crewRole ? (
            <Badge
              variant="outline"
              className={cn(
                "px-1.5 font-mono text-xs",
                getStatusConfig(CREW_ROLE, c.crewRole).color
              )}
            >
              {c.crewRole}
            </Badge>
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        header: t({ ko: "임무", en: "Missions" }),
        cell: (c) =>
          c.availableMission && c.availableMission.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {c.availableMission.map((code) => (
                <Badge
                  key={code}
                  variant="outline"
                  className={cn(
                    "px-1.5 font-mono text-xs",
                    getStatusConfig(MISSION_TYPE, code).color
                  )}
                >
                  {code}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        header: t({ ko: "상태", en: "Status" }),
        cell: (c) => (
          <StatusBadge
            config={CREW_STATUS}
            value={(c.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t({ ko: "자격 만료", en: "License Expiry" }),
        cell: (c) => <ExpiryCell date={c.licenseExpiry} variant="parens" />,
      },
      {
        header: t({ ko: "신체 만료", en: "Medical Expiry" }),
        cell: (c) => <ExpiryCell date={c.medicalExpiry} variant="parens" />,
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
              ? t({ ko: `총 ${crew.length}건`, en: `${crew.length} total` })
              : ""}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
              <Button
                variant={viewMode === "card" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => onViewModeChange("card")}
                aria-label={t({ ko: "카드 보기", en: "Card view" })}
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2"
                onClick={() => onViewModeChange("grid")}
                aria-label={t({ ko: "그리드 보기", en: "Grid view" })}
              >
                <TableOfContents className="h-3.5 w-3.5" />
              </Button>
            </div>
            {canWrite("resource") && (
              <Button size="sm" onClick={onCreate}>
                <Plus className="mr-2 h-4 w-4" />
                {t({ ko: "새 크루", en: "New Crew" })}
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
                <p className="text-sm">{t({ ko: "크루 불러오는 중…", en: "Loading crew…" })}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="crew-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t({ ko: "목록을 불러오지 못했습니다.", en: "Failed to load crew list." })}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t({ ko: "다시 시도", en: "Retry" })}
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
                <p className="text-sm">{t({ ko: "크루가 없습니다", en: "No crew found" })}</p>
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
            />
          )}
        </div>
      </ScrollArea>

    </div>
  );
}
