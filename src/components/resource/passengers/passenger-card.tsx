"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, UserCircle, Phone, Mail, Globe } from "lucide-react";
import { usePassengerPhoto, type Passenger } from "@/services/passenger";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { useLanguage } from "@/components/layout/language-provider";
import { useLazyVisible } from "@/hooks/use-lazy-visible";

interface PassengerCardProps {
  passenger: Passenger;
  /** 부모에서 companyId(businessNo)→companyName 으로 해석한 거래처명. 미해석 시 raw 표시. */
  companyName?: string;
  isSelected: boolean;
  onSelect: (passenger: Passenger) => void;
}

export function PassengerCard({
  passenger,
  companyName,
  isSelected,
  onSelect,
}: PassengerCardProps) {
  const { t } = useLanguage();
  const intExt = passenger.internalExternal?.toUpperCase();
  const intExtBadge =
    intExt === "INTERNAL"
      ? { label: t({ ko: "내부", en: "Internal" }), cls: "bg-blue-500/10 text-blue-600 border-blue-500/20" }
      : intExt === "EXTERNAL"
        ? { label: t({ ko: "외부", en: "External" }), cls: "bg-purple-500/10 text-purple-600 border-purple-500/20" }
        : null;
  const { ref, visible } = useLazyVisible<HTMLDivElement>();
  const photoQuery = usePassengerPhoto(visible ? passenger.id : null);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  return (
    <div ref={ref}>
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(passenger)}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <PhotoAvatar
            blob={photoQuery.data}
            name={passenger.passengerName}
            fallbackIcon={UserCircle}
            size={40}
            onClick={
              photoQuery.data
                ? (e) => {
                    e.stopPropagation();
                    setLightboxOpen(true);
                  }
                : undefined
            }
            clickLabel={t({ ko: "사진 보기", en: "View photo" })}
          />
          {photoQuery.data && (
            <PhotoLightbox
              open={lightboxOpen}
              onOpenChange={setLightboxOpen}
              blob={photoQuery.data}
              alt={passenger.passengerName ?? undefined}
            />
          )}
          <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="font-bold text-base flex items-center gap-2 leading-tight">
              <span className="truncate">{passenger.passengerName ?? "-"}</span>
              {passenger.nameEn ? (
                <span className="text-xs font-normal text-muted-foreground truncate">
                  ({passenger.nameEn})
                </span>
              ) : null}
            </h3>
          </div>
          {intExtBadge && (
            <Badge variant="outline" className={`text-xs shrink-0 ${intExtBadge.cls}`}>
              {intExtBadge.label}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {passenger.email ? (
            <span className="flex items-center gap-1 min-w-0">
              <Mail className="h-3 w-3 shrink-0" />
              <span className="font-mono truncate">{passenger.email}</span>
            </span>
          ) : null}
          {passenger.phone ? (
            <span className="flex items-center gap-1">
              <Phone className="h-3 w-3 shrink-0" />
              <span className="font-mono">{passenger.phone}</span>
            </span>
          ) : null}
          {passenger.nationality ? (
            <span className="flex items-center gap-1">
              <Globe className="h-3 w-3 shrink-0" />
              {passenger.nationality}
            </span>
          ) : null}
          {(companyName || passenger.companyId) ? (
            <span className="flex items-center gap-1 min-w-0">
              <Building2 className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {companyName ?? passenger.companyId}
              </span>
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
