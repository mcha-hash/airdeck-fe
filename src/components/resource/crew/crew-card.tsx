"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, Plane } from "lucide-react";
import { useCrewPhoto, type Crew } from "@/services/crew";
import { StatusBadge } from "@/components/common/status-badge";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { CREW_STATUS } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { useLazyVisible } from "@/hooks/use-lazy-visible";

interface CrewCardProps {
  crew: Crew;
  isSelected: boolean;
  onSelect: (crew: Crew) => void;
}

/** D+N 일 후 만료 여부 계산 */
function daysUntil(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.floor((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

/** 만료 경고 인라인 배지 */
function ExpiryBadge({
  dateStr,
  expiredLabel,
}: {
  dateStr: string | undefined;
  expiredLabel: string;
}) {
  const days = daysUntil(dateStr);
  if (days === null) return null;
  if (days < 0)
    return (
      <Badge
        variant="outline"
        className="text-xs px-1 py-0 bg-red-500/10 text-red-600 border-red-500/20"
      >
        {expiredLabel}
      </Badge>
    );
  if (days <= 30)
    return (
      <Badge
        variant="outline"
        className="text-xs px-1 py-0 bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
      >
        D-{days}
      </Badge>
    );
  return null;
}

/** crewRole 배지 색상 매핑 */
function roleBadgeClass(role: string | undefined): string {
  switch (role?.toUpperCase()) {
    case "PIC":
      return "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300";
    case "SIC":
      return "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300";
    case "MAINTENANCE":
    case "MECHANIC":
      return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    default:
      return "border-gray-500/30 bg-gray-500/10 text-gray-600 dark:text-gray-400";
  }
}

export function CrewCard({ crew, isSelected, onSelect }: CrewCardProps) {
  const { t } = useLanguage();
  const hours = crew.totalFlightHours ?? 0;
  const hasHistory = hours > 0;
  const { ref, visible } = useLazyVisible<HTMLDivElement>();
  const photoQuery = useCrewPhoto(visible ? crew.id : null);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  return (
    <div ref={ref}>
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(crew)}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <PhotoAvatar
            blob={photoQuery.data}
            name={crew.crewName}
            fallbackIcon={User}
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
              alt={crew.crewName ?? undefined}
            />
          )}
          <div className="flex-1 min-w-0 space-y-3">
        {/* 헤더: 이름·영문명·사번·Role 배지 ─── [Status · 이력 가로 한 줄] */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2 leading-tight min-w-0">
            <span className="truncate">{crew.crewName ?? "-"}</span>
            {crew.nameEn ? (
              <span className="text-xs font-normal text-muted-foreground truncate">
                {crew.nameEn}
              </span>
            ) : null}
            {crew.employeeNo ? (
              <span className="text-xs font-mono font-normal text-muted-foreground truncate">
                {crew.employeeNo}
              </span>
            ) : null}
            {crew.crewRole ? (
              <Badge
                variant="outline"
                className={cn(
                  "text-xs px-1.5 py-0 h-5 shrink-0 font-semibold uppercase tracking-wide",
                  roleBadgeClass(crew.crewRole)
                )}
              >
                {crew.crewRole}
              </Badge>
            ) : null}
          </h3>
          {/* 우측: 상태 + 이력 가로 한 줄 */}
          <div className="flex items-center gap-1 shrink-0">
            {crew.status ? (
              <StatusBadge
                config={CREW_STATUS}
                value={crew.status.toUpperCase()}
              />
            ) : null}
            {hasHistory ? (
              <Badge
                variant="outline"
                className="text-xs gap-1 border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                title={t({ ko: "비행 이력 있음 — 삭제 불가, 비활성화 권장", en: "Has flight history — cannot delete, deactivate instead" })}
              >
                <Plane className="h-3 w-3" />
                {t({ ko: "이력 있음", en: "Has History" })}
              </Badge>
            ) : null}
          </div>
        </div>

        {/* 핵심 운영 정보 — 4분할 가로 배치 */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-2">
          {/* 면허 종류 + 번호 */}
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground leading-none">
              {t({ ko: "면허", en: "License" })}
            </p>
            <p
              className="text-xs font-medium font-mono truncate text-foreground"
              title={[crew.licenseType, crew.licenseNo].filter(Boolean).join(" · ")}
            >
              {[crew.licenseType, crew.licenseNo].filter(Boolean).join(" · ") || "-"}
            </p>
          </div>

          {/* 면허 만료 */}
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground leading-none">
              {t({ ko: "면허만료", en: "License Exp." })}
            </p>
            <p className="text-xs font-medium font-mono truncate text-foreground flex items-center gap-1">
              <span className="truncate">{crew.licenseExpiry ?? "-"}</span>
              <ExpiryBadge dateStr={crew.licenseExpiry} expiredLabel={t({ ko: "만료", en: "Expired" })} />
            </p>
          </div>

          {/* 신검 만료 */}
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground leading-none">
              {t({ ko: "신검만료", en: "Medical Exp." })}
            </p>
            <p className="text-xs font-medium font-mono truncate text-foreground flex items-center gap-1">
              <span className="truncate">{crew.medicalExpiry ?? "-"}</span>
              <ExpiryBadge dateStr={crew.medicalExpiry} expiredLabel={t({ ko: "만료", en: "Expired" })} />
            </p>
          </div>

          {/* 총 비행시간 */}
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground leading-none">
              {t({ ko: "비행시간", en: "Flight Hours" })}
            </p>
            <p
              className={cn(
                "text-xs font-medium truncate font-mono",
                hasHistory
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-foreground"
              )}
            >
              {hours.toFixed(1)}h
            </p>
          </div>
        </div>
          </div>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}
