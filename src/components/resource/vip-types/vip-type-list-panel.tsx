"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import {
  Plus,
  Crown,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import type { VipTypeResponse } from "@/services/vip-type";
import { VipTypeCard } from "./vip-type-card";
import { VipTypeFilters, type VipTypeFilterValues } from "./vip-type-filters";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";

interface VipTypeListPanelProps {
  vipTypes: VipTypeResponse[];
  selectedCode: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: VipTypeFilterValues) => void;
  onSelect: (vipType: VipTypeResponse) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function VipTypeListPanel({
  vipTypes,
  selectedCode,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: VipTypeListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<VipTypeResponse & { id: string }>[]>(
    () => [
      {
        header: t({ ko: "코드", en: "Code" }),
        cell: (v) => v.code ?? "-",
        cellClassName: "font-mono font-medium",
      },
      {
        header: t({ ko: "표시명", en: "Name" }),
        cell: (v) => v.name ?? "-",
      },
      {
        header: t({ ko: "설명", en: "Description" }),
        cell: (v) => v.description ?? "-",
        cellClassName: "text-xs text-muted-foreground",
      },
    ],
    [t]
  );

  // DataTable 의 T extends { id: string } 제약 충족: code → id 매핑
  const tableData = React.useMemo(
    () =>
      vipTypes
        .filter(
          (v): v is VipTypeResponse & { code: string } =>
            typeof v.code === "string"
        )
        .map((v) => ({ ...v, id: v.code })),
    [vipTypes]
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <VipTypeFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t({
                  ko: `총 ${vipTypes.length}건`,
                  en: `${vipTypes.length} total`,
                })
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
                {t({ ko: "새 VIP 유형", en: "New VIP Type" })}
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
                  {t({ ko: "VIP 유형 불러오는 중…", en: "Loading VIP types…" })}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t({
                    ko: "목록을 불러오지 못했습니다.",
                    en: "Failed to load VIP types",
                  })}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t({ ko: "다시 시도", en: "Retry" })}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : vipTypes.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Crown className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t({ ko: "VIP 유형이 없습니다", en: "No VIP types defined" })}
                </p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={vipTypes}
              pageSize={20}
              renderItem={(v) => (
                <VipTypeCard
                  key={v.code}
                  vipType={v}
                  isSelected={selectedCode === v.code}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={tableData}
              columns={columns}
              selectedId={selectedCode}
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
