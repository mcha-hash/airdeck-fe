import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// heliportType 약어 + 톤. REGISTERED=Type A(정규/ICAO), OFF_AIRPORT=Type B(장외).
// 필터 옵션 소스로 재사용될 수 있도록 export.
export const CATEGORY_META: Record<string, { abbr: string; className: string }> = {
  REGISTERED: {
    abbr: "A",
    className: "bg-violet-500/10 text-violet-600 border-violet-500/20",
  },
  OFF_AIRPORT: {
    abbr: "B",
    className: "bg-teal-500/10 text-teal-600 border-teal-500/20",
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
