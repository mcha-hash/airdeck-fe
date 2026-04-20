"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { permitStatuses } from "../../data/mock-data";
import { Reservation } from "../../types/mock-types";

interface ReservationStatusCardsProps {
  reservations: Reservation[];
}

export function ReservationStatusCards({
  reservations,
}: ReservationStatusCardsProps) {
  // 예약 정보를 상태별로 집계하기 위한 함수
  const statusCounts = useMemo(() => {
    // "All"은 전체 예약 수이므로 reservations.length로 처리
    const counts: Record<string, number> = { All: reservations.length };
    // "All"을 제외한 permitStatuses 집계
    for (const status of permitStatuses) {
      if (status === "All") continue;
      counts[status] = reservations.filter(
        (reservation) => reservation.permitStatus === status
      ).length;
    }
    return counts;
  }, [reservations]);

  return (
    <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-7">
      {permitStatuses.map((status, idx) => (
        <Card key={`status-card-${status}-${idx}`}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{status}</CardTitle>
            {/* 상태별 아이콘 등 추가 가능 */}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statusCounts[status] ?? 0}
            </div>
            {/* 상태 설명 텍스트 등 추가 가능 */}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
