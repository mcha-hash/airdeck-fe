"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

// 시설 배지 색상 상수 (style-guide §배지 톤: /10 배경, /20 테두리)
export const FACILITY_BADGE_CLASSES = {
  fuel:     "bg-amber-500/10 text-amber-600 border-amber-500/20",
  night:    "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  obstacle: "bg-green-500/10 text-green-600 border-green-500/20",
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
    fuelAvailable  && { key: "fuel",     cls: FACILITY_BADGE_CLASSES.fuel,     label: t({ ko: "급유", en: "Fuel" }) },
    nightOps       && { key: "night",    cls: FACILITY_BADGE_CLASSES.night,    label: t({ ko: "야간", en: "Night" }) },
    obstacleFree   && { key: "obstacle", cls: FACILITY_BADGE_CLASSES.obstacle, label: t({ ko: "장애물無", en: "Clear" }) },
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
