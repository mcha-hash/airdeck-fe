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
import { L } from "@/lib/i18n/common";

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
        {t("resource.heliport-clearances.heliport-clearances-list-panel.expired")}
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
        {t("resource.heliport-clearances.heliport-clearances-list-panel.valid")}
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
      header: t("resource.heliport-clearances.heliport-clearances-list-panel.heliport"),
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
      header: t("resource.heliport-clearances.heliport-clearances-list-panel.type"),
      cell: (r) => r.clearanceType ?? "-",
    },
    {
      header: t("resource.heliport-clearances.heliport-clearances-list-panel.clearanceNo"),
      cell: (r) => r.clearanceNo ?? "-",
      cellClassName: "font-mono",
    },
    {
      header: t("resource.heliport-clearances.heliport-clearances-list-panel.issuer"),
      cell: (r) => r.issuerCompany ?? "-",
    },
    {
      header: t("resource.heliport-clearances.heliport-clearances-list-panel.validPeriod"),
      cell: (r) =>
        r.validFrom || r.validTo
          ? `${r.validFrom ?? "—"} ~ ${r.validTo ?? "—"}`
          : "-",
      cellClassName: "font-mono",
    },
    {
      header: t(L.status),
      cell: (r) => <ExpiryStatusBadge row={r} />,
    },
  ];

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <HeliportClearancesFilters onFilter={onFilter} />
        <div className="text-xs text-muted-foreground">
          {!isLoading && !isError
            ? t("resource.heliport-clearances.heliport-clearances-list-panel.rowscountTotal", { rowsCount: rows.length })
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
                  {t("resource.heliport-clearances.heliport-clearances-list-panel.loadingClearances")}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t("resource.heliport-clearances.heliport-clearances-list-panel.failedToLoadClearance")}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : rows.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <EmptyIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t("resource.heliport-clearances.heliport-clearances-list-panel.noClearancesFound")}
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
