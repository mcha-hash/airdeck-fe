"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getStatusConfig, type StatusConfig } from "@/lib/status";

interface StatusBadgeProps {
  config: Record<string, StatusConfig>;
  value: string | undefined;
  className?: string;
}

export function StatusBadge({ config, value, className }: StatusBadgeProps) {
  const resolved = getStatusConfig(config, value);
  const Icon = resolved.icon;

  return (
    <Badge
      variant="outline"
      className={cn("text-xs", resolved.color, className)}
    >
      {Icon ? (
        <span className="flex items-center gap-1">
          <Icon className="h-3 w-3" />
          {resolved.label}
        </span>
      ) : (
        resolved.label
      )}
    </Badge>
  );
}
