"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Reservation } from "@/services/reservation";
import { reservationStatuses } from "./reservation-filters";

interface ReservationStatusCardsProps {
  reservations: Reservation[];
}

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
      className="grid gap-2 md:grid-cols-2 lg:grid-cols-7"
      data-testid="reservation-status-cards"
    >
      {reservationStatuses.map((status, idx) => (
        <Card key={`status-card-${status}-${idx}`}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{status}</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="text-2xl font-bold"
              data-testid={`status-count-${status}`}
            >
              {statusCounts[status] ?? 0}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
