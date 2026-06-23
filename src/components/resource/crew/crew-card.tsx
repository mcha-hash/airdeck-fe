"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, Plane, BadgeCheck, Calendar, HeartPulse, Clock } from "lucide-react";
import { useCrewPhoto, type Crew } from "@/services/crew";
import { StatusBadge } from "@/components/common/status-badge";
import { PhotoAvatar } from "@/components/common/photo-avatar";
import { PhotoLightbox } from "@/components/common/photo-lightbox";
import { CREW_STATUS, CREW_ROLE, MISSION_TYPE, getStatusConfig } from "@/lib/status";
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
        className="text-xs px-1 py-0 bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30"
      >
        {expiredLabel}
      </Badge>
    );
  if (days <= 30)
    return (
      <Badge
        variant="outline"
        className="text-xs px-1 py-0 bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:bg-yellow-500/20 dark:text-yellow-400 dark:border-yellow-500/30"
      >
        D-{days}
      </Badge>
    );
  return null;
}


export function CrewCard({ crew, isSelected, onSelect }: CrewCardProps) {
  const { t } = useLanguage();
  const hours = crew.totalFlightHours ?? 0;
  const hasHistory = hours > 0;
  const { ref, visible } = useLazyVisible<HTMLDivElement>();
  const photoQuery = useCrewPhoto(visible ? crew.id : null);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  const licenseText =
    [crew.licenseType, crew.licenseNo].filter(Boolean).join(" · ") || null;

  return (
    <div ref={ref}>
      <Card
        className={`py-0 cursor-pointer transition-all hover:shadow-md ${
          isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
        }`}
        onClick={() => onSelect(crew)}
      >
        <CardContent className="p-3">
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

            <div className="flex-1 min-w-0 space-y-2">
              {/* 헤더 한 줄: 이름 + nameEn + employeeNo + role 배지 + [status · 이력] */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold truncate flex-1 min-w-0">
                  {crew.crewName ?? "-"}
                </span>
                {crew.nameEn ? (
                  <span className="text-xs text-muted-foreground shrink-0 truncate max-w-[80px]">
                    {crew.nameEn}
                  </span>
                ) : null}
                {crew.employeeNo ? (
                  <span className="text-xs font-mono text-muted-foreground shrink-0">
                    {crew.employeeNo}
                  </span>
                ) : null}
                {crew.crewRole ? (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-xs px-1.5 h-5 shrink-0 font-normal uppercase",
                      getStatusConfig(CREW_ROLE, crew.crewRole)?.color ??
                        "border-gray-500/30 bg-gray-500/10 text-gray-600 dark:text-gray-400 dark:bg-gray-500/20 dark:border-gray-500/30"
                    )}
                  >
                    {crew.crewRole}
                  </Badge>
                ) : null}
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
                      className="text-xs gap-1 h-5 px-1.5 font-normal border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                      title={t({ ko: "비행 이력 있음 — 삭제 불가, 비활성화 권장", en: "Has flight history — cannot delete, deactivate instead" })}
                    >
                      <Plane className="h-3 w-3" />
                      {t({ ko: "이력", en: "Hist." })}
                    </Badge>
                  ) : null}
                </div>
              </div>

              {/* 메타 행: 아이콘 prefix, 값 있는 항목만 렌더 */}
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {licenseText ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <BadgeCheck className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs font-mono truncate">{licenseText}</span>
                  </span>
                ) : null}
                {crew.licenseExpiry ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Calendar className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs font-mono truncate">{crew.licenseExpiry}</span>
                    <ExpiryBadge dateStr={crew.licenseExpiry} expiredLabel={t({ ko: "만료", en: "Exp." })} />
                  </span>
                ) : null}
                {crew.medicalExpiry ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <HeartPulse className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="text-xs font-mono truncate">{crew.medicalExpiry}</span>
                    <ExpiryBadge dateStr={crew.medicalExpiry} expiredLabel={t({ ko: "만료", en: "Exp." })} />
                  </span>
                ) : null}
                {(crew.totalFlightHours != null) ? (
                  <span className="flex items-center gap-1 min-w-0">
                    <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span
                      className={cn(
                        "text-xs font-mono",
                        hasHistory ? "text-amber-700 dark:text-amber-400" : "text-foreground"
                      )}
                    >
                      {hours.toFixed(1)}h
                    </span>
                  </span>
                ) : null}
              </div>

              {/* 수행 가능 임무 배지 — 값 있는 경우만 렌더 */}
              {crew.availableMission && crew.availableMission.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {crew.availableMission.map((code) => (
                    <Badge
                      key={code}
                      variant="outline"
                      className={cn(
                        "px-1.5 font-mono text-xs",
                        getStatusConfig(MISSION_TYPE, code).color
                      )}
                    >
                      {code}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
