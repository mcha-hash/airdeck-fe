"use client";

"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UserCircle, Weight, Luggage } from "lucide-react";
import type { Passenger } from "@/services/passenger";
import { useLanguage } from "@/components/layout/language-provider";

interface PassengerCardProps {
  passenger: Passenger;
  isSelected: boolean;
  onSelect: (passenger: Passenger) => void;
}

export function PassengerCard({
  passenger,
  isSelected,
  onSelect,
}: PassengerCardProps) {
  const { t } = useLanguage();
  /* PassengerResponse 현재 스키마: id, passengerId, passengerName,
     passengerWeight, baggageWeight, seatNo, boardingStatus */

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(passenger)}
    >
      <CardContent className="p-4 space-y-3">
        {/* 헤더: 승객명 + 탑승 상태 배지 */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-bold text-base flex items-center gap-2 leading-tight">
              <UserCircle className="h-4 w-4 text-primary shrink-0" />
              <span className="truncate">{passenger.passengerName ?? "-"}</span>
            </h3>
            {/* 좌석번호 */}
            {passenger.seatNo ? (
              <p className="text-xs font-mono text-muted-foreground pl-6">
                {t({ ko: "좌석", en: "Seat" })} {passenger.seatNo}
              </p>
            ) : null}
          </div>
          {/* 탑승 상태 배지 */}
          {passenger.boardingStatus ? (
            <Badge variant="outline" className="text-xs shrink-0">
              {passenger.boardingStatus}
            </Badge>
          ) : null}
        </div>

        {/* 핵심 운영 정보 (W&B 계산용) */}
        {(typeof passenger.passengerWeight === "number" ||
          typeof passenger.baggageWeight === "number") ? (
          <div className="space-y-1.5 pl-1">
            {typeof passenger.passengerWeight === "number" ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Weight className="h-3 w-3 shrink-0" />
                <span>{t({ ko: "체중", en: "Weight" })} {passenger.passengerWeight} kg</span>
              </div>
            ) : null}
            {typeof passenger.baggageWeight === "number" ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Luggage className="h-3 w-3 shrink-0" />
                <span>{t({ ko: "수하물", en: "Baggage" })} {passenger.baggageWeight} kg</span>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
