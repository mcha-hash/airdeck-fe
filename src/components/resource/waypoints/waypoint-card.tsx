"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin } from "lucide-react";
import type { Waypoint } from "@/services/waypoint";
import { useLanguage } from "@/components/layout/language-provider";

interface WaypointCardProps {
  waypoint: Waypoint;
  isSelected: boolean;
  onSelect: (waypoint: Waypoint) => void;
}

export function WaypointCard({
  waypoint,
  isSelected,
  onSelect,
}: WaypointCardProps) {
  const { t } = useLanguage();
  const hasCoords =
    typeof waypoint.latitude === "number" &&
    typeof waypoint.longitude === "number";

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(waypoint)}
    >
      <CardContent className="p-4 space-y-2">
        {/* 헤더: 아이콘 + 이름 + 코드 배지 */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2 leading-tight min-w-0">
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">{waypoint.waypointName ?? "-"}</span>
          </h3>
          {waypoint.waypointCode ? (
            <Badge
              variant="outline"
              className="text-xs font-mono shrink-0 bg-muted/50 text-foreground border-border"
            >
              {waypoint.waypointCode}
            </Badge>
          ) : null}
        </div>

        {/* 좌표 메타 라인 */}
        {hasCoords ? (
          <div className="flex items-center gap-3 text-xs text-muted-foreground pl-6 font-mono">
            <span>
              {t({ ko: "위도", en: "Lat" })}{" "}
              <span className="text-foreground">
                {waypoint.latitude!.toFixed(4)}
              </span>
            </span>
            <span>
              {t({ ko: "경도", en: "Lon" })}{" "}
              <span className="text-foreground">
                {waypoint.longitude!.toFixed(4)}
              </span>
            </span>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
