"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Building2,
  Loader2,
  LayoutList,
  TableOfContents,
  AlertTriangle,
} from "lucide-react";
import {
  ClientsFilters,
  type ClientFilterValues,
} from "@/components/resource/clients/clients-filters";
import type { Company } from "@/services/company";
import { ColumnDef } from "@/components/common/data-table";
import { PaginatedList } from "@/components/common/paginated-list";
import { PaginatedDataTable } from "@/components/common/paginated-data-table";
import { ClientCard } from "./client-card";
import { StatusBadge } from "@/components/common/status-badge";
import { COMPANY_STATUS, COMPANY_CATEGORY } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { usePermissions } from "@/hooks/use-permissions";
import { L } from "@/lib/i18n/common";

interface ClientsListPanelProps {
  clients: Company[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: ClientFilterValues) => void;
  onSelect: (client: Company) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function ClientsListPanel({
  clients,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading,
  isError,
  onRetry,
}: ClientsListPanelProps) {
  const { t } = useLanguage();
  const { canWrite } = usePermissions();

  const columns = React.useMemo<ColumnDef<Company & { id: string }>[]>(
    () => [
      {
        header: t("resource.clients.clients-list-panel.businessNo"),
        cell: (c) => c.businessNo ?? "-",
        cellClassName: "font-mono",
      },
      {
        header: t("resource.clients.clients-list-panel.company"),
        cell: (c) => c.companyName ?? "-",
        cellClassName: "font-medium",
      },
      { header: t("resource.clients.clients-list-panel.ceo"), cell: (c) => c.ceoName ?? "-" },
      {
        header: t("resource.clients.clients-list-panel.contact"),
        cell: (c) => c.contactPerson ?? "-",
      },
      {
        header: t("resource.clients.clients-list-panel.phone"),
        cell: (c) => c.phone ?? c.contactPhone ?? "-",
        cellClassName: "font-mono",
      },
      {
        header: t("resource.clients.clients-list-panel.category"),
        cell: (c) =>
          c.category ? (
            <StatusBadge config={COMPANY_CATEGORY} value={c.category.toUpperCase()} />
          ) : (
            <span className="text-muted-foreground">-</span>
          ),
      },
      {
        header: t(L.status),
        cell: (c) => (
          <StatusBadge
            config={COMPANY_STATUS}
            value={(c.status ?? "").toUpperCase()}
          />
        ),
      },
    ],
    [t]
  );

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <ClientsFilters onFilter={onFilter} />
        <div className="flex justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground">
            {!isLoading && !isError
              ? t("resource.clients.clients-list-panel.clientscountTotal", { clientsCount: clients.length })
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
                {t("resource.clients.clients-list-panel.newClient")}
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
                data-testid="client-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">{t("resource.clients.clients-list-panel.loadingClients")}</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="client-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">{t("resource.clients.clients-list-panel.failedToLoadClient")}</p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : clients.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="client-empty"
              >
                <Building2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">{t("resource.clients.clients-list-panel.noClientsFound")}</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <PaginatedList
              items={clients}
              pageSize={20}
              renderItem={(c) => (
                <ClientCard
                  key={c.id}
                  client={c}
                  isSelected={selectedId === c.id}
                  onSelect={onSelect}
                />
              )}
            />
          ) : (
            <PaginatedDataTable
              data={clients.filter(
                (c): c is Company & { id: string } => typeof c.id === "string"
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
