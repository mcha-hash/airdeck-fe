"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  TableOfContents,
  LayoutList,
  Plus,
  Users,
  Plane,
  Calendar,
  ArrowRight,
  Clock,
  MapPin,
} from "lucide-react";

import { ReservationFilters } from "@/components/charter-reservation/reservation-filters";
import { ReservationStatusCards } from "@/components/charter-reservation/reservation-status-cards";
import { Reservation } from "@/types/mock-types";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { ReservationCard } from "./reservation-card";

// Props 인터페이스 정의
interface ReservationListPanelProps {
  reservations: Reservation[]; // 필터링된 예약 목록
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (reservation: Reservation) => void;
  onCreate: () => void;
}

// 색상 매핑 상수 (이전과 동일)
const flightPurposeColors: Record<string, string> = {
  VIP: "bg-lime-500/5 text-lime-600 border-lime-500/30",
  Medical: "bg-pink-500/5 text-pink-600 border-pink-500/30",
  Cargo: "bg-amber-500/5 text-amber-600 border-amber-500/30",
  Survey: "bg-green-500/5 text-green-600 border-green-500/30",
  Training: "bg-blue-500/5 text-blue-600  border-blue-500/30",
  Charter: "bg-purple-500/5 text-purple-600 border-purple-500/30",
  Emergency: "bg-red-500/5 text-red-600 border-red-500/30",
};

// permitStatus 값에 따른 색상 클래스를 지정하기 위한 상수
const permitStatusColors: Record<string, string> = {
  Approved: "bg-success text-success-foreground", // 승인됨: 연두/녹색
  Pending: "bg-warning text-warning-foreground", // 대기중: 노랑
  Rejected: "bg-destructive text-destructive-foreground", // 거절: 빨강
  "In Review": "bg-accent text-accent-foreground", // 검토중: 파랑
};

const columns: ColumnDef<Reservation>[] = [
    {
        header: "Res. No.",
        accessorKey: "reservationNo",
    },
    {
        header: "Company",
        accessorKey: "companyName",
        cellClassName: "max-w-[150px] truncate",
    },
    {
        header: "Purpose",
        cell: (reservation) => (
            <Badge
                variant="outline"
                className={`text-xs px-2 py-0.5 ${
                    flightPurposeColors[reservation.flightPurpose] || ""
                }`}
            >
                {reservation.flightPurpose}
            </Badge>
        ),
    },
    {
        header: "Status",
        cell: (reservation) => (
            <Badge
                variant="outline"
                className={`text-xs px-2 py-0.5  ${
                    permitStatusColors[reservation.permitStatus] || ""
                }`}
            >
                {reservation.permitStatus}
            </Badge>
        ),
    },
    {
        header: "Period",
        cell: (reservation) => (
            <div>
                {reservation.flightPeriodStart}
                <br />
                <span className="text-sm">{reservation.flightPeriodEnd}</span>
            </div>
        ),
        cellClassName: "text-muted-foreground whitespace-nowrap",
    },
    {
        header: "Seg",
        accessorKey: "flightSegments",
        cell: (reservation) => reservation.flightSegments?.length || 0,
        cellClassName: "text-center",
    },
    {
        header: "Pax",
        accessorKey: "passengers",
        cell: (reservation) => reservation.passengers?.length || 0,
        cellClassName: "text-center",
    },
];

export function ReservationListPanel({
  reservations,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: ReservationListPanelProps) {
  // 경로 노드 추출 헬퍼 함수
  const getRouteNodes = (segments: any[]) => {
    if (!segments || segments.length === 0) return [];
    return [
      segments[0].origin, // 기존 departureAirport -> origin
      ...segments.map((s) => s.destination), // 기존 arrivalAirport -> destination
    ];
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        {/* 필터 및 통계 카드 */}
        <ReservationFilters onFilter={onFilter} />
        <ReservationStatusCards reservations={reservations} />

        {/* 뷰 모드 토글 및 생성 버튼 */}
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
          {reservations.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No reservations found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            // Card View
            reservations.map((reservation) => (
              <ReservationCard
                key={reservation.id}
                reservation={reservation}
                isSelected={selectedId === reservation.id}
                onSelect={onSelect}
              />
            ))
          ) : (
            <DataTable
              data={reservations}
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