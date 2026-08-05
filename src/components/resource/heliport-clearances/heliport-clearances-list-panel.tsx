"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Loader2, MapPinCheck as EmptyIcon, AlertTriangle } from "lucide-react";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import {
  HeliportClearancesFilters,
  type HeliportClearanceFilterValues,
} from "./heliport-clearances-filters";
import type { Clearance } from "@/services/heliport";
import { useLanguage } from "@/components/layout/language-provider";

export type ClearanceExpiryStatus = "EXPIRED" | "EXPIRING" | "VALID" | "UNKNOWN";

// useAllClearances flat 응답 + 조인된 헬리포트 이름 + 만료 파생 정보.
export interface ClearanceRow extends Clearance {
  id: string;
  heliportName?: string;
  daysLeft: number | null;
  expiryStatus: ClearanceExpiryStatus;
}

interface HeliportClearancesListPanelProps {
  rows: ClearanceRow[];
  onFilter: (filters: HeliportClearanceFilterValues) => void;
  onSelect: (row: ClearanceRow) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

// 만료 상태 배지 — 헬기장 상세 허가 탭(heliports-detail-panel)과 동일 톤(destructive/warning 토큰).
function ExpiryStatusBadge({ row }: { row: ClearanceRow }) {
  const { t } = useLanguage();
  if (row.expiryStatus === "EXPIRED") {
    return (
      <Badge
        variant="outline"
        className="text-xs h-5 bg-destructive/10 text-destructive border-destructive/20"
      >
        {t({ ko: "만료됨", en: "EXPIRED" })}
      </Badge>
    );
  }
  if (row.expiryStatus === "EXPIRING") {
    return (
      <Badge
        variant="outline"
        className="text-xs h-5 bg-warning/10 text-warning border-warning/20 font-mono"
      >
        D-{row.daysLeft}
      </Badge>
    );
  }
  if (row.expiryStatus === "VALID") {
    return (
      <Badge
        variant="outline"
        className="text-xs h-5 bg-success/10 text-success border-success/20"
      >
        {t({ ko: "유효", en: "VALID" })}
      </Badge>
    );
  }
  return <span className="text-xs text-muted-foreground">-</span>;
}

export function HeliportClearancesListPanel({
  rows,
  onFilter,
  onSelect,
  isLoading,
  isError,
  onRetry,
}: HeliportClearancesListPanelProps) {
  const { t } = useLanguage();

  const columns: ColumnDef<ClearanceRow>[] = [
    {
      header: t({ ko: "헬리포트", en: "Heliport" }),
      cell: (r) => (
        <div className="flex flex-col items-center">
          <span className="text-sm">{r.heliportName ?? r.heliportId ?? "-"}</span>
          {r.heliportId ? (
            <span className="text-xs font-mono text-muted-foreground">
              {r.heliportId}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      header: t({ ko: "허가 유형", en: "Type" }),
      cell: (r) => r.clearanceType ?? "-",
    },
    {
      header: t({ ko: "허가번호", en: "Clearance No" }),
      cell: (r) => r.clearanceNo ?? "-",
      cellClassName: "font-mono",
    },
    {
      header: t({ ko: "발급처", en: "Issuer" }),
      cell: (r) => r.issuerCompany ?? "-",
    },
    {
      header: t({ ko: "유효기간", en: "Valid Period" }),
      cell: (r) =>
        r.validFrom || r.validTo
          ? `${r.validFrom ?? "—"} ~ ${r.validTo ?? "—"}`
          : "-",
      cellClassName: "font-mono",
    },
    {
      header: t({ ko: "상태", en: "Status" }),
      cell: (r) => <ExpiryStatusBadge row={r} />,
    },
  ];

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <HeliportClearancesFilters onFilter={onFilter} />
        <div className="text-xs text-muted-foreground">
          {!isLoading && !isError
            ? t({ ko: `총 ${rows.length}건`, en: `${rows.length} total` })
            : ""}
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2">
          {isLoading ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">
                  {t({ ko: "허가 불러오는 중…", en: "Loading clearances…" })}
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
                    en: "Failed to load clearance list.",
                  })}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t({ ko: "다시 시도", en: "Retry" })}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : rows.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <EmptyIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t({ ko: "등록된 허가가 없습니다", en: "No clearances found" })}
                </p>
              </div>
            </Card>
          ) : (
            <PaginatedDataTable
              data={rows}
              columns={columns}
              selectedId={null}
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
