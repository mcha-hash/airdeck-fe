"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  UserCircle,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import { useVipTypeList } from "@/services/vip-type";
import {
  PassengersFilters,
  type PassengerFilterValues,
} from "@/components/resource/passengers/passengers-filters";
import type { Passenger } from "@/services/passenger";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { PassengerCard } from "./passenger-card";
import { VipTypeBadge } from "./vip-type-badge";
import { useLanguage } from "@/components/layout/language-provider";
import { ExpiryCell } from "@/components/common/expiry-cell";
import { NationalityFlag } from "@/components/common/nationality-flag";
import { usePermissions } from "@/hooks/use-permissions";

interface PassengersListPanelProps {
  passengers: Passenger[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: PassengerFilterValues) => void;
  /** 거래처 콤보 옵션 (companyName 문자열 배열). 비어있으면 필터에서 거래처 선택 안 보임. */
  companyOptions?: readonly string[];
  /** companyId(businessNo) → companyName 역색인. 카드/리스트의 거래처명 표시에 사용. */
  companyMap?: Record<string, string>;
  onSelect: (p: Passenger) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function PassengersListPanel({
  passengers,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  companyOptions,
  companyMap = {},
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: PassengersListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  // VIP 타입 마스터 — code → 타입명 역색인 (카드/리스트 표시용). react-query 캐시 공유.
  const vipTypesQuery = useVipTypeList();
  const vipNameByCode = React.useMemo(() => {
    const m: Record<string, string> = {};
    for (const v of vipTypesQuery.data ?? []) {
      if (v.code) m[v.code] = v.name ?? v.code;
    }
    return m;
  }, [vipTypesQuery.data]);

  const columns = React.useMemo<ColumnDef<Passenger & { id: string }>[]>(
    () => [
      {
        header: t({ ko: "이름", en: "Name" }),
        cell: (p) => p.passengerName ?? "-",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "영문명", en: "Name(EN)" }),
        cell: (p) => p.nameEn ?? "-",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "전화", en: "Phone" }),
        cell: (p) => p.phone ?? "-",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "소속", en: "Company" }),
        cell: (p) => (p.companyId ? companyMap[p.companyId] ?? p.companyId : "-"),
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "VIP 유형", en: "VIP Type" }),
        cell: (p) =>
          p.vipType ? (
            <VipTypeBadge code={p.vipType} name={vipNameByCode[p.vipType]} />
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "국적", en: "Nationality" }),
        cell: (p) => <NationalityFlag nationality={p.nationality} />,
        cellClassName: "whitespace-nowrap",
      },
      {
        header: t({ ko: "개인정보 만료", en: "Privacy Expiry" }),
        cell: (p) => <ExpiryCell date={p.privacyExpiryDate} variant="parens" />,
        headerClassName: "whitespace-nowrap",
        cellClassName: "whitespace-nowrap",
      },
    ],
    [t, companyMap, vipNameByCode]
  );
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <PassengersFilters
          onFilter={onFilter}
          companyOptions={companyOptions}
        />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t({ ko: `총 ${passengers.length}건`, en: `${passengers.length} total` })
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
                {t({ ko: "새 탑승객", en: "New Passenger" })}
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
                data-testid="passenger-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">{t({ ko: "탑승객 불러오는 중…", en: "Loading passengers…" })}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="passenger-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t({ ko: "목록을 불러오지 못했습니다.", en: "Failed to load passenger list." })}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t({ ko: "다시 시도", en: "Retry" })}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : passengers.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="passenger-empty"
              >
                <UserCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">{t({ ko: "탑승객이 없습니다", en: "No passengers found" })}</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={passengers}
              pageSize={20}
              renderItem={(p) => (
                <PassengerCard
                  key={p.id}
                  passenger={p}
                  companyName={
                    p.companyId ? companyMap[p.companyId] : undefined
                  }
                  vipTypeName={
                    p.vipType ? vipNameByCode[p.vipType] : undefined
                  }
                  isSelected={selectedId === p.id}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={passengers.filter(
                (p): p is Passenger & { id: string } =>
                  typeof p.id === "string"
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
