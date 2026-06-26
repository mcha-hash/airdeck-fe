"use client";

import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, Layers, Scale } from "lucide-react";
import type { Heliport } from "@/services/heliport";
import { StatusBadge } from "@/components/common/status-badge";
import { HELIPORT_STATUS } from "@/lib/status";
import { HeliportCategoryBadge } from "./heliport-category-badge";
import { HeliportFacilityBadges } from "./heliport-facility-badges";

interface HeliportCardProps {
  heliport: Heliport;
  isSelected: boolean;
  onSelect: (heliport: Heliport) => void;
}

export function HeliportCard({
  heliport,
  isSelected,
  onSelect,
}: HeliportCardProps) {
  const location = heliport.region ?? heliport.address;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(heliport)}
    >
      <CardContent className="p-3 space-y-2">
        {/* 헤더 한 줄: 코드 + 헬리포트명 인라인 + 야간/연료 배지 + status 배지 */}
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-sm font-mono font-semibold shrink-0">
            {heliport.heliportCode ?? "-"}
          </span>
          {heliport.heliportName ? (
            <span className="text-xs text-muted-foreground truncate flex-1 min-w-0">
              {heliport.heliportName}
            </span>
          ) : (
            <span className="flex-1 min-w-0" />
          )}
          <div className="flex items-center gap-1 shrink-0">
            <HeliportFacilityBadges
              fuelAvailable={heliport.fuelAvailable}
              nightOps={heliport.nightOps}
              obstacleFree={heliport.obstacleFree}
            />
            <HeliportCategoryBadge heliportType={heliport.heliportType} />
            <StatusBadge
              config={HELIPORT_STATUS}
              value={(heliport.status ?? "").toUpperCase()}
            />
          </div>
        </div>

        {/* 메타 행: 아이콘 prefix, 값 있는 항목만 렌더 */}
        {(location || heliport.operatingHours || heliport.surfaceType || heliport.maxWeightTon != null) ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {location ? (
              <span className="flex items-center gap-1 min-w-0">
                <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{location}</span>
              </span>
            ) : null}
            {heliport.operatingHours ? (
              <span className="flex items-center gap-1 min-w-0">
                <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{heliport.operatingHours}</span>
              </span>
            ) : null}
            {heliport.surfaceType ? (
              <span className="flex items-center gap-1 min-w-0">
                <Layers className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{heliport.surfaceType}</span>
              </span>
            ) : null}
            {typeof heliport.maxWeightTon === "number" ? (
              <span className="flex items-center gap-1 min-w-0">
                <Scale className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate">{heliport.maxWeightTon}t</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
