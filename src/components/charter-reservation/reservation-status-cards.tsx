"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import type { Reservation } from "@/services/reservation";
import { reservationStatuses } from "./reservation-filters";

interface ReservationStatusCardsProps {
  reservations: Reservation[];
}

// style-guide §3 ReservationContract.status 의 text-X-600 키와 톤 매칭한 dot 색.
const STATUS_DOT_COLOR: Record<string, string> = {
  DRAFT:     "bg-gray-600",
  CONFIRMED: "bg-green-600",
  EXECUTING: "bg-blue-600",
  COMPLETED: "bg-purple-600",
  CANCELED:  "bg-red-600",
};

export function ReservationStatusCards({
  reservations,
}: ReservationStatusCardsProps) {
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { All: reservations.length };
    for (const status of reservationStatuses) {
      if (status === "All") continue;
      counts[status] = reservations.filter(
        (reservation) => reservation.status === status
      ).length;
    }
    return counts;
  }, [reservations]);

  return (
    <div
      className="w-full rounded-lg border border-border bg-card overflow-hidden flex"
      data-testid="reservation-status-cards"
    >
      {reservationStatuses.map((status, idx) => {
        const isAll = status === "All";
        const isLast = idx === reservationStatuses.length - 1;
        return (
          <div
            key={`status-card-${status}-${idx}`}
            className={cn(
              "flex-1 min-w-0 grid grid-cols-[7fr_3fr] items-center px-3 py-2 cursor-default select-none",
              !isLast && "border-r border-border",
              isAll ? "bg-muted/50" : "bg-transparent"
            )}
          >
            <span
              className={cn(
                "text-sm font-medium flex items-center gap-2 pr-2 min-w-0",
                isAll ? "text-muted-foreground" : "text-foreground"
              )}
            >
              {!isAll && (
                <span
                  className={cn(
                    "h-2 w-2 rounded-full shrink-0",
                    STATUS_DOT_COLOR[status]
                  )}
                  aria-hidden
                />
              )}
              <span className="truncate">{status}</span>
            </span>
            <span
              className="text-base font-bold text-foreground text-right pl-2 border-l border-border/40 tabular-nums"
              data-testid={`status-count-${status}`}
            >
              {statusCounts[status] ?? 0}
            </span>
          </div>
        );
      })}
    </div>
  );
}
