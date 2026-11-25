"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 시설 배지 색상 상수 (style-guide §배지 톤: /10 배경, /20 테두리)
export const FACILITY_BADGE_CLASSES = {
  // 급유(fuel): 시설 카테고리 → KEEP amber. dark: 변형 누락 보정.
  fuel:     "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30",
  // 야간운항(night): 시설 카테고리 → KEEP indigo. dark: 변형 누락 보정.
  night:    "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:bg-indigo-500/20 dark:text-indigo-400 dark:border-indigo-500/30",
  // 장애물無(obstacle): 정상/안전 의미색 → success 토큰.
  obstacle: "bg-success/10 text-success border-success/20",
} as const;

interface HeliportFacilityBadgesProps {
  fuelAvailable?: boolean | null;
  nightOps?: boolean | null;
  obstacleFree?: boolean | null;
  className?: string;
}

/**
 * 연료·야간·장애물無 시설 배지. true 인 항목만 렌더.
 * 모두 falsy 이면 null 반환 → 호출부에서 "-" 처리 가능.
 */
export function HeliportFacilityBadges({
  fuelAvailable,
  nightOps,
  obstacleFree,
  className,
}: HeliportFacilityBadgesProps) {
  const { t } = useLanguage();

  const items = [
    fuelAvailable  && { key: "fuel",     cls: FACILITY_BADGE_CLASSES.fuel,     label: t("resource.heliports.heliport-facility-badges.fuel") },
    nightOps       && { key: "night",    cls: FACILITY_BADGE_CLASSES.night,    label: t("resource.heliports.heliport-facility-badges.night") },
    obstacleFree   && { key: "obstacle", cls: FACILITY_BADGE_CLASSES.obstacle, label: t("resource.heliports.heliport-facility-badges.clear") },
  ].filter(Boolean) as { key: string; cls: string; label: string }[];

  if (items.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {items.map((item) => (
        <Badge key={item.key} variant="outline" className={cn("text-xs h-5 px-1.5 font-normal", item.cls)}>
          {item.label}
        </Badge>
      ))}
    </div>
  );
}
