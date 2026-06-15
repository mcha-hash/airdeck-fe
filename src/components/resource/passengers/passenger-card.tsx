"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, UserCircle, Phone, Mail, Crown } from "lucide-react";
import { usePassengerPhoto, type Passenger } from "@/services/passenger";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { NationalityFlag } from "@/components/common/nationality-flag";
import { useLanguage } from "@/components/layout/language-provider";
import { useLazyVisible } from "@/hooks/use-lazy-visible";

interface PassengerCardProps {
  passenger: Passenger;
  /** 부모에서 companyId(businessNo)→companyName 으로 해석한 거래처명. 미해석 시 raw 표시. */
  companyName?: string;
  /** 부모에서 vipType(code)→VIP 타입명으로 해석한 라벨. 미해석 시 code 표시. */
  vipTypeName?: string;
  isSelected: boolean;
  onSelect: (passenger: Passenger) => void;
}

export function PassengerCard({
  passenger,
  companyName,
  vipTypeName,
  isSelected,
  onSelect,
}: PassengerCardProps) {
  const { t } = useLanguage();
  const intExt = passenger.internalExternal?.toUpperCase();
  const intExtBadge =
    intExt === "INTERNAL"
      ? { label: t({ ko: "내부", en: "Internal" }), cls: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30" }
      : intExt === "EXTERNAL"
        ? { label: t({ ko: "외부", en: "External" }), cls: "bg-purple-500/10 text-purple-600 border-purple-500/20 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30" }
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
        <CardContent className="p-3">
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
              {/* 헤더 한 줄: 이름 + nameEn + internal/external 배지 */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold truncate flex-1 min-w-0">
                  {passenger.passengerName ?? "-"}
                </span>
                {passenger.nameEn ? (
                  <span className="text-xs text-muted-foreground shrink-0 truncate max-w-[100px]">
                    ({passenger.nameEn})
                  </span>
                ) : null}
                {intExtBadge ? (
                  <Badge
                    variant="outline"
                    className={`h-5 text-xs px-1.5 font-normal shrink-0 ${intExtBadge.cls}`}
                  >
                    {intExtBadge.label}
                  </Badge>
                ) : null}
                {passenger.vipType ? (
                  <Badge
                    variant="outline"
                    className="h-5 text-xs px-1.5 font-normal shrink-0 gap-1 bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30"
                  >
                    <Crown className="h-3 w-3 shrink-0" />
                    {vipTypeName ?? passenger.vipType}
                  </Badge>
                ) : null}
              </div>

              {/* 메타 행: 아이콘 prefix (기존 컴팩트 구조 유지) */}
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
                  <NationalityFlag nationality={passenger.nationality} />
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
