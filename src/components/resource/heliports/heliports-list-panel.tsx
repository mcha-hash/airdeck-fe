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
import { StatusBadge } from "@/components/common/status-badge";
import { HELIPORT_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { Badge } from "@/components/ui/badge";
import { usePermissions } from "@/hooks/use-permissions";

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
        header: t({ ko: "코드", en: "Code" }),
        cell: (h) => h.heliportCode ?? "-",
        cellClassName: "font-mono font-medium",
      },
      { header: t({ ko: "이름", en: "Name" }), cell: (h) => h.heliportName ?? "-" },
      { header: t({ ko: "지역", en: "Region" }), cell: (h) => h.region ?? "-" },
      {
        header: t({ ko: "유형", en: "Type" }),
        cell: (h) =>
          h.heliportType ? (
            <Badge
              variant="outline"
              className="text-xs h-5 px-1.5 bg-blue-500/10 text-blue-600 border-blue-500/20"
            >
              {h.heliportType}
            </Badge>
          ) : (
            "-"
          ),
      },
      {
        header: t({ ko: "상태", en: "Status" }),
        cell: (h) => (
          <StatusBadge
            config={HELIPORT_STATUS}
            value={(h.status ?? "").toUpperCase()}
          />
        ),
      },
      {
        header: t({ ko: "연락처", en: "Contact Phone" }),
        cell: (h) => h.contactPhone ?? "-",
        cellClassName: "font-mono text-xs whitespace-nowrap",
      },
      {
        header: t({ ko: "운영시간", en: "Operating Hours" }),
        cell: (h) => h.operatingHours ?? "-",
        cellClassName: "whitespace-nowrap text-xs text-muted-foreground",
      },
      {
        header: t({ ko: "시설", en: "Facilities" }),
        cell: (h) => {
          const chips: React.ReactNode[] = [];
          if (h.fuelAvailable)
            chips.push(
              <Badge
                key="fuel"
                variant="outline"
                className="text-xs h-5 px-1.5 bg-amber-500/10 text-amber-600 border-amber-500/20"
              >
                {t({ ko: "급유", en: "Fuel" })}
              </Badge>
            );
          if (h.nightOps)
            chips.push(
              <Badge
                key="night"
                variant="outline"
                className="text-xs h-5 px-1.5 bg-indigo-500/10 text-indigo-600 border-indigo-500/20"
              >
                {t({ ko: "야간", en: "Night" })}
              </Badge>
            );
          if (h.obstacleFree)
            chips.push(
              <Badge
                key="clear"
                variant="outline"
                className="text-xs h-5 px-1.5 bg-green-500/10 text-green-600 border-green-500/20"
              >
                {t({ ko: "장애물無", en: "Clear" })}
              </Badge>
            );
          return chips.length > 0 ? (
            <div className="flex flex-wrap gap-1">{chips}</div>
          ) : (
            <span className="text-muted-foreground">-</span>
          );
        },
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
              ? t({ ko: `총 ${heliports.length}건`, en: `${heliports.length} total` })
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
                {t({ ko: "새 헬기장", en: "New Heliport" })}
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
                <p className="text-sm">{t({ ko: "헬기장 불러오는 중…", en: "Loading heliports…" })}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="heliport-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t({ ko: "목록을 불러오지 못했습니다.", en: "Failed to load heliport list." })}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t({ ko: "다시 시도", en: "Retry" })}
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
                <p className="text-sm">{t({ ko: "헬기장이 없습니다", en: "No heliports found" })}</p>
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
            />
          )}
        </div>
      </ScrollArea>


    </div>
  );
}
