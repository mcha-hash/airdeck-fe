"use client";
import * as React from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

interface Props {
  date: string | null | undefined; // "YYYY-MM-DD"
  warnDays?: number; // 기본 30
  className?: string;
}

// 만료일 표시 규칙:
// - 만료(D ≤ 0): text-destructive + "EXPIRED" badge
// - 임박(0 < D ≤ warnDays): text-warning + "Dn" badge
// - 유효(D > warnDays): text-muted-foreground
// - null/undefined: "-" muted
export function ExpiryCell({ date, warnDays = 30, className }: Props) {
  const { t } = useLanguage();
  if (!date) {
    return <span className={cn("text-muted-foreground text-xs", className)}>-</span>;
  }
  let daysLeft: number;
  try {
    daysLeft = differenceInCalendarDays(parseISO(date), new Date());
  } catch {
    return <span className={cn("text-muted-foreground text-xs font-mono", className)}>{date}</span>;
  }
  if (daysLeft <= 0) {
    return (
      <span className={cn("inline-flex items-center gap-1.5", className)}>
        <span className="font-mono text-xs text-destructive">{date}</span>
        <Badge variant="outline" className="text-xs h-5 px-1.5 bg-destructive/10 text-destructive border-destructive/30">
          {t({ ko: "만료", en: "EXPIRED" })}
        </Badge>
      </span>
    );
  }
  if (daysLeft <= warnDays) {
    return (
      <span className={cn("inline-flex items-center gap-1.5", className)}>
        <span className="font-mono text-xs text-warning">{date}</span>
        <Badge variant="outline" className="text-xs h-5 px-1.5 bg-warning/10 text-warning border-warning/30 font-mono">
          D-{daysLeft}
        </Badge>
      </span>
    );
  }
  return <span className={cn("font-mono text-xs text-muted-foreground", className)}>{date}</span>;
}
