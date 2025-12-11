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

// 이전에 작성된 컴포넌트 및 타입 import
import { ReservationFilters } from "@/components/charter-reservation/reservation-filters";
import { ReservationStatusCards } from "@/components/charter-reservation/reservation-status-cards";
import { Reservation } from "@/types/mock-types";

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
  VIP: "bg-primary/15 text-primary border-primary/30",
  Medical:
    "bg-status-canceled/15 text-status-canceled border-status-canceled/30",
  Cargo: "bg-status-pending/15 text-status-pending border-status-pending/30",
  Survey: "bg-status-planned/15 text-status-planned border-status-planned/30",
  Training: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  Charter: "bg-purple-500/15 text-purple-600 border-purple-500/30",
  Emergency: "bg-red-500/15 text-red-600 border-red-500/30",
};

const permitStatusColors: Record<string, string> = {
  Approved:
    "bg-status-confirmed/15 text-status-confirmed border-status-confirmed/30",
  Pending: "bg-status-pending/15 text-status-pending border-status-pending/30",
  Rejected:
    "bg-status-canceled/15 text-status-canceled border-status-canceled/30",
  "In Review": "bg-blue-500/15 text-blue-600 border-blue-500/30",
};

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
            reservations.map((reservation) => {
              const routeNodes = getRouteNodes(reservation.flightSegments);

              return (
                <Card
                  key={reservation.id}
                  className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                    selectedId === reservation.id
                      ? "border-primary bg-primary/4"
                      : "hover:border-primary/50"
                  }`}
                  onClick={() => onSelect(reservation)}
                >
                  <CardContent className="p-4">
                    {/* 상단: 헤더 정보 */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-muted-foreground">
                            {reservation.reservationNo}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-xs px-1.5 py-0 h-5 border-0 ${
                              permitStatusColors[reservation.permitStatus]
                            }`}
                          >
                            {reservation.permitStatus}
                          </Badge>
                        </div>
                        <h3 className="font-bold text-base text-foreground flex items-center gap-2">
                          {reservation.companyName}
                          <Badge
                            variant="secondary"
                            className={`text-xs px-1.5 py-0 font-normal border ${
                              flightPurposeColors[reservation.flightPurpose]
                            } bg-transparent`}
                          >
                            {reservation.flightPurpose}
                          </Badge>
                        </h3>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground flex items-center justify-end gap-1 mb-0.5">
                          <Calendar className="h-3 w-3" />
                          Creation Date
                        </div>
                        <span className="text-xs font-medium">
                          {reservation.reservationDate}
                        </span>
                      </div>
                    </div>

                    {/* 중단: 점선 */}
                    <div className="mb-4">
                      {routeNodes.length > 0 ? (
                        <div className="flex items-center w-full">
                          {routeNodes.map((node, index) => (
                            <React.Fragment key={index}>
                              {/* 공항 코드 */}
                              <div
                                className={`font-semibold text-sm ${
                                  index === 0 || index === routeNodes.length - 1
                                    ? "text-foreground"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {node}
                              </div>

                              {/* 연결선 (수정됨: Border Box 스타일) */}
                              {index < routeNodes.length - 1 && (
                                <div className="flex-1 mx-2 flex items-center justify-center min-w-[50px]">
                                  <div
                                    className={`w-full h-6 border rounded-full flex items-center justify-center relative transition-colors ${
                                      selectedId === reservation.id
                                        ? "border-primary/30"
                                        : "border-border/60"
                                    }`}
                                  >
                                    {/* 내부 점선 (좌우 padding 적용) */}
                                    <div className="absolute top-1/2 left-0 w-full px-2 -translate-y-1/2">
                                      <div
                                        className={`w-full border-t border-dashed ${
                                          selectedId === reservation.id
                                            ? "border-primary/30"
                                            : "border-muted-foreground/30"
                                        }`}
                                      ></div>
                                    </div>

                                    {/* 아이콘 */}
                                    <div className={`rounded-full relative `}>
                                      <Plane
                                        className={`h-2.5 w-2.5 rotate-45 ${
                                          selectedId === reservation.id
                                            ? "text-primary/70"
                                            : "text-muted-foreground/80"
                                        }`}
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                          <MapPin className="h-3 w-3" /> No route defined
                        </div>
                      )}
                    </div>

                    {/* 하단: 요약 정보 */}
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 bg-secondary px-2 py-1 rounded-md border border-border/80">
                          <Clock className="h-3.5 w-3.5" />
                          <span className="font-medium text-foreground">
                            {reservation.flightPeriodStart}
                          </span>
                          <ArrowRight className="h-3 w-3 opacity-50" />
                          <span className="font-medium text-foreground">
                            {reservation.flightPeriodEnd}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div
                          className="flex items-center gap-1"
                          title="Passengers"
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span className="font-medium text-foreground">
                            {reservation.passengers?.length || 0}
                          </span>
                          <span className="hidden sm:inline">Pax</span>
                        </div>
                        <Separator orientation="vertical" className="h-3" />
                        <div
                          className="flex items-center gap-1"
                          title="Segments"
                        >
                          <Plane className="h-3.5 w-3.5" />
                          <span className="font-medium text-foreground">
                            {reservation.flightSegments?.length || 0}
                          </span>
                          <span className="hidden sm:inline">Segs</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            // Grid View
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm ">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Res. No.
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Company
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Purpose
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Status
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Period
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground">
                        Seg
                      </th>
                      <th className="px-3 py-2 text-center font-semibold text-muted-foreground">
                        Pax
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.map((reservation) => (
                      <tr
                        key={reservation.id}
                        className={`border-b border-border cursor-pointer transition-colors ${
                          selectedId === reservation.id
                            ? "bg-primary/10"
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => onSelect(reservation)}
                      >
                        <td className="px-3 py-2">
                          <span>{reservation.reservationNo}</span>
                        </td>
                        <td className="px-3 py-2 max-w-[150px] truncate ">
                          {reservation.companyName}
                        </td>
                        <td className="px-2.5 py-2 ">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-0.5 ${
                              flightPurposeColors[reservation.flightPurpose] ||
                              ""
                            }`}
                          >
                            {reservation.flightPurpose}
                          </Badge>
                        </td>
                        <td className="px-2.5 py-2 ">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-0.5  ${
                              permitStatusColors[reservation.permitStatus] || ""
                            }`}
                          >
                            {reservation.permitStatus}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                          {reservation.flightPeriodStart}
                          <br />
                          <span className="text-sm">
                            {reservation.flightPeriodEnd}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          {reservation.flightSegments?.length || 0}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {reservation.passengers?.length || 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
