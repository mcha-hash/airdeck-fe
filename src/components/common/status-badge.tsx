"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getStatusConfig, type StatusConfig } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface StatusBadgeProps {
  config: Record<string, StatusConfig>;
  value: string | undefined;
  className?: string;
}

export function StatusBadge({ config, value, className }: StatusBadgeProps) {
  const { t } = useLanguage();
  const resolved = getStatusConfig(config, value);
  const Icon = resolved.icon;

  // label 이 string 이면 그대로, LangMap 이면 현재 언어로 해석
  const labelText =
    typeof resolved.label === "string" ? resolved.label : t(resolved.label);

  return (
    <Badge
      variant="outline"
      className={cn("text-xs", resolved.color, className)}
    >
      {Icon ? (
        <span className="flex items-center gap-1">
          <Icon className="h-3 w-3" />
          {labelText}
        </span>
      ) : (
        labelText
      )}
    </Badge>
  );
}
