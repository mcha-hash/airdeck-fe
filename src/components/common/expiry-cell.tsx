"use client";
import * as React from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { AlertTriangle, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";

interface Props {
  date: string | null | undefined; // "YYYY-MM-DD"
  warnDays?: number; // 기본 30
  className?: string;
  variant?: "badge" | "parens"; // 기본 "badge" (기존 동작)
}

// 만료일 표시 규칙:
// - 만료(D ≤ 0): text-destructive + "EXPIRED" badge
// - 임박(0 < D ≤ warnDays): text-warning + "Dn" badge
// - 유효(D > warnDays): text-muted-foreground
// - null/undefined: "-" muted
export function ExpiryCell({ date, warnDays = 30, className, variant = "badge" }: Props) {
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

  if (variant === "parens") {
    if (daysLeft <= 0) {
      // 만료 — 아이콘 + 굵은 텍스트 + tinted bg chip 으로 즉시 인지되도록 강화.
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-sm border border-destructive/30 bg-destructive/10 px-1.5 py-0.5",
            className,
          )}
        >
          <AlertCircle className="h-3 w-3 text-destructive shrink-0" />
          <span className="font-mono text-xs font-semibold text-destructive">
            {date}
          </span>
          <span className="text-xs font-semibold text-destructive uppercase tracking-wide">
            ({t("common.expiry-cell.expired")})
          </span>
        </span>
      );
    }
    if (daysLeft <= warnDays) {
      // 임박 — 같은 chip 패턴, warning 톤. 잔여일 D-n 강조.
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-sm border border-warning/30 bg-warning/10 px-1.5 py-0.5",
            className,
          )}
        >
          <AlertTriangle className="h-3 w-3 text-warning shrink-0" />
          <span className="font-mono text-xs font-semibold text-warning">
            {date}
          </span>
          <span className="font-mono text-xs font-semibold text-warning">
            (D-{daysLeft})
          </span>
        </span>
      );
    }
    return (
      <span className={cn("inline-flex items-center gap-1.5", className)}>
        <span className="font-mono text-xs text-muted-foreground">{date}</span>
        <span className="font-mono text-xs text-muted-foreground">
          (D-{daysLeft})
        </span>
      </span>
    );
  }

  // variant === "badge" (기본)
  if (daysLeft <= 0) {
    return (
      <span className={cn("inline-flex items-center gap-1.5", className)}>
        <span className="font-mono text-xs text-destructive">{date}</span>
        <Badge variant="outline" className="text-xs h-5 px-1.5 bg-destructive/10 text-destructive border-destructive/30">
          {t("common.expiry-cell.expired")}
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
