"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Plane, Users, Scale, Clock, Hash } from "lucide-react";
import { useAircraftPhoto, type Aircraft } from "@/services/aircraft";
import { StatusBadge } from "@/components/common/status-badge";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { FLEET_STATUS, AIRCRAFT_TYPE } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { useLazyVisible } from "@/hooks/use-lazy-visible";

interface FleetCardProps {
  aircraft: Aircraft;
  isSelected: boolean;
  onSelect: (aircraft: Aircraft) => void;
}

export function FleetCard({ aircraft, isSelected, onSelect }: FleetCardProps) {
  const { t } = useLanguage();
  const { ref, visible } = useLazyVisible<HTMLDivElement>();
  const photoQuery = useAircraftPhoto(
    visible ? aircraft.registrationNo : null
  );
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  // aircraftModel · manufacturer 결합 텍스트 (모델명 없으면 제조사만)
  const modelText = [aircraft.aircraftModel, aircraft.manufacturer].filter(Boolean).join(" · ");

  return (
    <div ref={ref}>
      <Card
        className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
          isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
        }`}
        onClick={() => onSelect(aircraft)}
      >
        <CardContent className="p-3">
          <div className="flex items-start gap-3">
            <PhotoAvatar
              blob={photoQuery.data}
              name={aircraft.registrationNo}
              fallbackIcon={Plane}
              size={40}
              onClick={
                photoQuery.data
                  ? (e) => {
                      e.stopPropagation();
                      setLightboxOpen(true);
                    }
                  : undefined
              }
              clickLabel={t("resource.fleet.fleet-card.viewPhoto")}
            />
            {photoQuery.data && (
              <PhotoLightbox
                open={lightboxOpen}
                onOpenChange={setLightboxOpen}
                blob={photoQuery.data}
                alt={aircraft.registrationNo ?? undefined}
              />
            )}

            <div className="flex-1 min-w-0 space-y-2">
              {/* 헤더 한 줄: 등록번호 + 기종·제조사 인라인 + status 배지 */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-mono font-semibold truncate flex-1 min-w-0">
                  {aircraft.registrationNo ?? "-"}
                </span>
                {/* 기종 배지 + 모델·제조사 텍스트 분리 */}
                {aircraft.aircraftType ? (
                  <StatusBadge config={AIRCRAFT_TYPE} value={aircraft.aircraftType.toUpperCase()} />
                ) : null}
                {modelText ? (
                  <span className="text-xs text-muted-foreground shrink-0 truncate max-w-[120px]">
                    {modelText}
                  </span>
                ) : null}
                <StatusBadge
                  config={FLEET_STATUS}
                  value={(aircraft.status ?? "").toUpperCase()}
                />
              </div>

              {/* 메타 행: 아이콘 prefix, 값 있는 항목만 렌더 */}
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {typeof aircraft.maxPassenger === "number" ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Users className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs truncate">
                      {t("resource.fleet.fleet-card.maxpassengerPax", { maxPassenger: aircraft.maxPassenger })}
                    </span>
                  </span>
                ) : null}
                {typeof aircraft.maxWeightKg === "number" ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Scale className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs font-mono truncate">
                      {aircraft.maxWeightKg.toLocaleString()}kg
                    </span>
                  </span>
                ) : null}
                {typeof aircraft.totalFlightHours === "number" ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs font-mono truncate">
                      {aircraft.totalFlightHours.toFixed(1)}h
                    </span>
                  </span>
                ) : null}
                {aircraft.aocNo ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Hash className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs font-mono truncate">{aircraft.aocNo}</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
