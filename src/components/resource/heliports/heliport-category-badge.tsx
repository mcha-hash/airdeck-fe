import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// heliportType 약어 + 톤. REGISTERED=Type A(정규/ICAO), OFF_AIRPORT=Type B(장외).
// 필터 옵션 소스로 재사용될 수 있도록 export.
export const CATEGORY_META: Record<string, { abbr: string; className: string }> = {
  // REGISTERED(Type A): 헬리포트 유형 카테고리 → KEEP violet. dark: 변형 누락 보정.
  REGISTERED: {
    abbr: "A",
    className: "bg-violet-500/10 text-violet-600 border-violet-500/20 dark:bg-violet-500/20 dark:text-violet-400 dark:border-violet-500/30",
  },
  // OFF_AIRPORT(Type B): 헬리포트 유형 카테고리 → KEEP teal. dark: 변형 누락 보정.
  OFF_AIRPORT: {
    abbr: "B",
    className: "bg-teal-500/10 text-teal-600 border-teal-500/20 dark:bg-teal-500/20 dark:text-teal-400 dark:border-teal-500/30",
  },
};

/** 헬리포트 분류(heliportType)를 (A)/(B) 뱃지로 표시. 미설정/미지정 값은 null. */
export function HeliportCategoryBadge({
  heliportType,
  className,
}: {
  heliportType?: string;
  className?: string;
}) {
  const meta = heliportType ? CATEGORY_META[heliportType] : undefined;
  if (!meta) return null;
  return (
    <Badge
      variant="outline"
      className={cn("text-xs h-5 px-1.5", meta.className, className)}
    >
      {meta.abbr}
    </Badge>
  );
}
