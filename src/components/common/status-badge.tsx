"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getStatusConfig, type StatusConfig } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface StatusBadgeProps {
  config: Record<string, StatusConfig>;
  value: string | undefined;
  className?: string;
  /**
   * 맵 label 대신 표시할 텍스트(코드 약어 등). 색상·아이콘은 config 기반 유지.
   * 예: crew 역할/임무를 좁은 grid 에서 "C"/"F" 약어로 보여주되 색상은 맵에서 가져올 때.
   */
  label?: string;
}

export function StatusBadge({ config, value, className, label }: StatusBadgeProps) {
  const { t } = useLanguage();
  const resolved = getStatusConfig(config, value);
  const Icon = resolved.icon;

  // label prop 이 있으면 우선(약어 등), 없으면 맵 label(string 그대로 / LangMap 은 현재 언어로 해석)
  const labelText =
    label ??
    (typeof resolved.label === "string" ? resolved.label : t(resolved.label));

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
