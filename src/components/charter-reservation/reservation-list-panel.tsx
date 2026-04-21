"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TableOfContents, LayoutList, Plus, Calendar } from "lucide-react";

import { ReservationFilters } from "@/components/charter-reservation/reservation-filters";
import { ReservationStatusCards } from "@/components/charter-reservation/reservation-status-cards";
import type { Reservation } from "@/services/reservation";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { ReservationCard } from "./reservation-card";

interface ReservationListPanelProps {
  reservations: Reservation[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: Record<string, any>) => void;
  onSelect: (reservation: Reservation) => void;
  onCreate: () => void;
  isLoading?: boolean;
  isError?: boolean;
  companyMap?: Record<string, string>;
}

const purposeColors: Record<string, string> = {
  VIP: "bg-lime-500/5 text-lime-600 border-lime-500/30",
  Medical: "bg-pink-500/5 text-pink-600 border-pink-500/30",
  Cargo: "bg-amber-500/5 text-amber-600 border-amber-500/30",
  Survey: "bg-green-500/5 text-green-600 border-green-500/30",
  Training: "bg-blue-500/5 text-blue-600 border-blue-500/30",
  Charter: "bg-purple-500/5 text-purple-600 border-purple-500/30",
  Emergency: "bg-red-500/5 text-red-600 border-red-500/30",
};

const statusColors: Record<string, string> = {
  Confirmed: "bg-success text-success-foreground",
  Requested: "bg-warning text-warning-foreground",
  Quoting: "bg-accent text-accent-foreground",
  Quoted: "bg-accent text-accent-foreground",
  Holding: "bg-warning text-warning-foreground",
  Canceled: "bg-destructive text-destructive-foreground",
};

function buildColumns(companyMap: Record<string, string>): ColumnDef<Reservation>[] {
  return [
  {
    header: "Contract No.",
    accessorKey: "contractNo",
  },
  {
    header: "Company",
    cell: (reservation) =>
      (reservation.companyId && companyMap[reservation.companyId]) || "-",
    cellClassName: "max-w-[150px] truncate",
  },
  {
    header: "Purpose",
    cell: (reservation) =>
      reservation.purpose ? (
        <Badge
          variant="outline"
          className={`text-xs px-2 py-0.5 ${purposeColors[reservation.purpose] ?? ""}`}
        >
          {reservation.purpose}
        </Badge>
      ) : null,
  },
  {
    header: "Status",
    cell: (reservation) =>
      reservation.status ? (
        <Badge
          variant="outline"
          className={`text-xs px-2 py-0.5 ${statusColors[reservation.status] ?? ""}`}
        >
          {reservation.status}
        </Badge>
      ) : null,
  },
  {
    header: "Period",
    cell: (reservation) => (
      <div>
        {reservation.startDate || "-"}
        <br />
        <span className="text-sm">{reservation.endDate || "-"}</span>
      </div>
    ),
    cellClassName: "text-muted-foreground whitespace-nowrap",
  },
  {
    header: "Pax",
    cell: (reservation) => reservation.passengerCount ?? 0,
    cellClassName: "text-center",
  },
  ];
}

export function ReservationListPanel({
  reservations,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
  isLoading = false,
  isError = false,
  companyMap = {},
}: ReservationListPanelProps) {
  const columns = React.useMemo(() => buildColumns(companyMap), [companyMap]);
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <ReservationFilters onFilter={onFilter} />
        <ReservationStatusCards reservations={reservations} />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Reservation
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {isLoading ? (
            <Card className="p-8" data-testid="reservation-list-loading">
              <div className="text-center text-muted-foreground">
                <p className="text-sm">Loading reservations...</p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8" data-testid="reservation-list-error">
              <div className="text-center text-destructive">
                <p className="text-sm">Failed to load reservations</p>
              </div>
            </Card>
          ) : reservations.length === 0 ? (
            <Card className="p-8" data-testid="reservation-list-empty">
              <div className="text-center text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No reservations found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            reservations.map((reservation) => (
              <ReservationCard
                key={reservation.id}
                reservation={reservation}
                isSelected={selectedId === reservation.id}
                onSelect={onSelect}
                companyName={
                  (reservation.companyId && companyMap[reservation.companyId]) ||
                  undefined
                }
              />
            ))
          ) : (
            <DataTable
              data={reservations.filter(
                (r): r is Reservation & { id: string } => Boolean(r.id)
              )}
              columns={columns}
              selectedId={selectedId}
              onRowClick={onSelect}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
