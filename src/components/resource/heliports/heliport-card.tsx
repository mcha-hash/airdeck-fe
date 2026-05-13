"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, Layers, Scale } from "lucide-react";
import type { Heliport } from "@/services/heliport";
import { StatusBadge } from "@/components/common/status-badge";
import { HELIPORT_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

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
  const { t } = useLanguage();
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
            {heliport.nightOps != null ? (
              <Badge
                variant="outline"
                className={
                  heliport.nightOps
                    ? "h-5 text-xs px-1.5 font-normal border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300 dark:bg-blue-500/20 dark:border-blue-500/30"
                    : "h-5 text-xs px-1.5 font-normal border-gray-400/30 bg-gray-500/10 text-gray-500 dark:bg-gray-500/20 dark:text-gray-400"
                }
              >
                {t({ ko: "야간", en: "Night" })} {heliport.nightOps ? "✓" : "✗"}
              </Badge>
            ) : null}
            {heliport.fuelAvailable != null ? (
              <Badge
                variant="outline"
                className={
                  heliport.fuelAvailable
                    ? "h-5 text-xs px-1.5 font-normal border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300 dark:bg-green-500/20 dark:border-green-500/30"
                    : "h-5 text-xs px-1.5 font-normal border-gray-400/30 bg-gray-500/10 text-gray-500 dark:bg-gray-500/20 dark:text-gray-400"
                }
              >
                {t({ ko: "연료", en: "Fuel" })} {heliport.fuelAvailable ? "✓" : "✗"}
              </Badge>
            ) : null}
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
