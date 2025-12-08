"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { ResizablePanel } from "@/components/ui/resizable-panel";
import { ReservationFilters } from "@/components/charter-reservation/reservation-filters";
import { ReservationStatusCards } from "../../../components/charter-reservation/reservation-status-cards";
import { Reservation } from "../../../types/mock-types";
import { mockReservations, permitStatuses } from "../../../data/mock-data";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Separator } from "@/components/ui/separator";
import { ReservationListPanel } from "@/components/charter-reservation/reservation-list-panel";
import { ReservationDetailPanel } from "@/components/charter-reservation/reservation-detail-panel";

import {
  TableOfContents,
  LayoutList,
  Plus,
  Users,
  Plane,
  MapPin,
  ArrowRight,
  Clock,
} from "lucide-react";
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
export default function ReservationPage() {
  const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
  const [reservations, setReservations] =
    React.useState<Reservation[]>(mockReservations);

  const [viewMode, setViewMode] = React.useState<"card" | "grid">("card");
  const [filteredReservations, setFilteredReservations] =
    React.useState<Reservation[]>(mockReservations);

  //선택된 예약 및 생성 모드 상태 추가
  const [selectedReservation, setSelectedReservation] =
    React.useState<Reservation | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);

  const handleFilter = (filters: {
    reservationNo: string;
    companyName: string;
    flightPurpose: string;
    permitStatus: string;
    dateRange: { from: Date | undefined; to: Date | undefined };
  }) => {
    let filtered = [...reservations];

    if (filters.reservationNo) {
      filtered = filtered.filter((r) =>
        r.reservationNo
          .toLowerCase()
          .includes(filters.reservationNo.toLowerCase())
      );
    }

    if (filters.companyName) {
      filtered = filtered.filter((r) =>
        r.companyName.toLowerCase().includes(filters.companyName.toLowerCase())
      );
    }

    if (filters.flightPurpose && filters.flightPurpose !== "All") {
      filtered = filtered.filter(
        (r) => r.flightPurpose === filters.flightPurpose
      );
    }

    if (filters.permitStatus && filters.permitStatus !== "All") {
      filtered = filtered.filter(
        (r) => r.permitStatus === filters.permitStatus
      );
    }

    if (filters.dateRange.from || filters.dateRange.to) {
      filtered = filtered.filter((r) => {
        const reservationDate = new Date(r.reservationDate);
        if (filters.dateRange.from && reservationDate < filters.dateRange.from)
          return false;
        if (filters.dateRange.to && reservationDate > filters.dateRange.to)
          return false;
        return true;
      });
    }

    setFilteredReservations(filtered);
  };

  // 예약 선택 핸들러
  const handleSelectReservation = (reservation: Reservation) => {
    setSelectedReservation(reservation);
    setIsCreating(false);
  };

  // 생성 모드 진입 핸들러
  const handleCreate = () => {
    setSelectedReservation(null);
    setIsCreating(true);
  };

  const handleCloseDetail = () => {
    setIsCreating(false);
    setSelectedReservation(null);
  };

  // 삭제 핸들러
  const handleDelete = (id: string) => {
    setReservations((prev) => prev.filter((r) => r.id !== id));
    setFilteredReservations((prev) => prev.filter((r) => r.id !== id));
    if (selectedReservation?.id === id) {
      setSelectedReservation(null);
    }
  };

  // 저장 핸들러
  const handleSave = (data: Partial<Reservation>) => {
    if (selectedReservation) {
      const updated = reservations.map((r) =>
        r.id === selectedReservation.id ? { ...r, ...data } : r
      );
      setReservations(updated);
      setFilteredReservations(updated);
      setSelectedReservation({
        ...selectedReservation,
        ...data,
      } as Reservation);
    } else {
      // 새 예약 생성 로직 (ID 생성 등은 실제 백엔드 로직에 맞게 수정 필요)
      const newReservation: Reservation = {
        id: `RES${String(reservations.length + 1).padStart(3, "0")}`,
        reservationNo: data.reservationNo || "",
        reservationDate:
          data.reservationDate || new Date().toISOString().split("T")[0],
        // ... (나머지 필드 초기화)
        flightPeriodStart: data.flightPeriodStart || "",
        flightPeriodEnd: data.flightPeriodEnd || "",
        companyName: data.companyName || "",
        contactName: data.contactName || "",
        contactPhone: data.contactPhone || "",
        consultationAgent: data.consultationAgent || "",
        flightPurpose: data.flightPurpose || "",
        userType: data.userType || "external",
        permitStatus: data.permitStatus || "Pending",
        department: data.department || "",
        flightRegion: data.flightRegion || "",
        consultationNotes: data.consultationNotes || "",
        attachments: data.attachments || [],
        flightSegments: data.flightSegments || [],
        passengers: data.passengers || [],
      };
      setReservations([...reservations, newReservation]);
      setFilteredReservations([...filteredReservations, newReservation]);
      setIsCreating(false);
      setSelectedReservation(newReservation);
    }
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title="Charter reservation"
        description="Integrated management of regular/charter reservations"
      ></PageHeader>
      <div className="flex-1 overflow-hidden">
        <ResizablePanel
          leftPanelWidth={leftPanelWidth}
          onResize={setLeftPanelWidth}
          minWidth={30}
          maxWidth={70}
          leftPanel={
            <ReservationListPanel
              reservations={filteredReservations}
              selectedId={selectedReservation?.id || null}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onFilter={handleFilter}
              onSelect={handleSelectReservation}
              onCreate={handleCreate}
            />
          }
          // 🟩 오른쪽 패널: Detail Panel Component 또는 Placeholder
          rightPanel={
            selectedReservation || isCreating ? (
              <ReservationDetailPanel
                reservation={isCreating ? null : selectedReservation}
                onSave={handleSave}
                onClose={handleCloseDetail}
                onDelete={handleDelete}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 h-full bg-muted/10">
                <div className="text-center text-muted-foreground">
                  <p className="text-sm font-medium mb-2">
                    No Reservation Selected
                  </p>
                  <p className="text-xs mb-4">
                    Select a reservation from the list to view details
                  </p>
                  <Button onClick={handleCreate} variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Create New Reservation
                  </Button>
                </div>
              </div>
            )
          }
        />
      </div>
    </div>
  );
}
