import { Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// VIP 배지 색상 — amber 톤(/10 배경·/20 테두리). grid·card 공통 사용.
const VIP_BADGE_COLOR =
  "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30";

/** VIP 유형(vipType) 배지. 동적 마스터(vip_type.code) 대응 — 고정 enum 맵 불필요.
 *  code 도 name 도 없으면 null 반환. */
export function VipTypeBadge({
  code,
  name,
  className,
}: {
  code?: string;
  name?: string;
  className?: string;
}) {
  const label = name ?? code;
  if (!label) return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 text-xs px-1.5 font-normal shrink-0 gap-1",
        VIP_BADGE_COLOR,
        className
      )}
    >
      <Crown className="h-3 w-3 shrink-0" />
      {label}
    </Badge>
  );
}
