"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/components/layout/language-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type LangMap = { ko: string; en: string };

type Tint = "default" | "success" | "warning" | "destructive";

// 카드 자체 배경 — styleguide §3 색상 패턴(/5 배경 + /30 보더) 준수.
// 좌측 컬러 바 금지(사용자 메모리), 보더 + 옅은 틴트로만 시각 구분.
const TINT_CARD: Record<Tint, string> = {
  default: "",
  success: "bg-green-500/5 border-green-500/30 dark:bg-green-500/15",
  warning: "bg-yellow-500/5 border-yellow-500/30 dark:bg-yellow-500/15",
  destructive: "bg-red-500/5 border-red-500/30 dark:bg-red-500/15",
};

// 우상단 아이콘 배지 — /10 배경 + 토널 텍스트 (styleguide §3 status 패턴)
const TINT_ICON: Record<Tint, string> = {
  default: "bg-muted text-muted-foreground",
  success: "bg-green-500/10 text-green-600 dark:bg-green-500/20 dark:text-green-400",
  warning: "bg-yellow-500/10 text-yellow-600 dark:bg-yellow-500/20 dark:text-yellow-400",
  destructive: "bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400",
};

interface DashboardKpiCardProps {
  label: LangMap;
  value: ReactNode;
  hint?: LangMap | string;
  badge?: ReactNode;
  icon?: ReactNode;
  tint?: Tint;
  href?: string;
  /**
   * `href` 없이도 클릭 가능 컨텍스트(예: 외부 Popover trigger 의 자식) 일 때 true.
   * hover 가용·커서 표시를 활성화하되 내부적으로 Link 는 만들지 않음.
   */
  interactive?: boolean;
  loading?: boolean;
  error?: boolean;
  testId?: string;
  tooltip?: LangMap;  // 클릭 시 동작 안내 (예: "기체 관리로 이동")
}

export function DashboardKpiCard({
  label,
  value,
  hint,
  badge,
  icon,
  tint = "default",
  href,
  interactive,
  loading,
  error,
  testId,
  tooltip,
}: DashboardKpiCardProps) {
  const { t } = useLanguage();

  const hintText =
    typeof hint === "string" ? hint : hint ? t(hint) : undefined;

  const showFooter = (hintText || badge) && !loading && !error;

  const body = (
    <CardContent className="flex h-full flex-col gap-0.5 p-2 sm:gap-1 sm:p-3">
      <div className="flex items-start justify-between gap-1">
        <span className="line-clamp-1 text-xs font-medium text-muted-foreground leading-tight">
          {t(label)}
        </span>
        {icon && (
          <div
            className={cn(
              "flex h-4 w-4 shrink-0 items-center justify-center rounded-md sm:h-5 sm:w-5",
              TINT_ICON[tint]
            )}
          >
            {icon}
          </div>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-5 w-12 sm:h-6 sm:w-16" />
      ) : error ? (
        <span className="text-base font-bold text-destructive leading-tight sm:text-xl">
          —
        </span>
      ) : (
        <span className="text-base font-bold tabular-nums leading-tight sm:text-xl">
          {value}
        </span>
      )}

      {showFooter && (
        <div className="mt-auto flex items-center justify-between gap-1">
          {hintText ? (
            <span className="line-clamp-1 text-xs text-muted-foreground leading-tight">
              {hintText}
            </span>
          ) : (
            <span />
          )}
          {badge && <div className="shrink-0">{badge}</div>}
        </div>
      )}
    </CardContent>
  );

  // Card 기본 py-2 + gap-4 제거 → CardContent 의 padding 만 사용해 컴팩트화.
  // transition-all 로 base Card 의 shadow 전환과 KPI 카드의 colors 전환을 모두 보존
  // (`transition-colors` 만 두면 base Card 의 `transition-shadow duration-150` 가 덮여 그림자 호버가 끊김).
  const isInteractive = Boolean(href) || Boolean(interactive);
  const cardClass = cn(
    "h-full py-0 gap-0 transition-all duration-150",
    TINT_CARD[tint],
    isInteractive &&
      "cursor-pointer hover:bg-muted/50 hover:border-primary/50 hover:shadow-md"
  );

  const rendered = href ? (
    // prefetch={false}: 대시보드 KPI 카드 19개가 각 라우트 CSS/JS 를 일괄 prefetch 하면
    // "preloaded but not used" 콘솔 경고가 다수 발생 → 끔. 클릭 시 라우트 로딩(미세 지연) 감수.
    <Link
      href={href}
      prefetch={false}
      data-testid={testId}
      className="block h-full"
    >
      <Card className={cardClass}>{body}</Card>
    </Link>
  ) : (
    <Card className={cardClass} data-testid={testId}>
      {body}
    </Card>
  );

  if (!tooltip) return rendered;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{rendered}</TooltipTrigger>
      <TooltipContent
        side="bottom"
        hideArrow
        className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
      >
        <p className="font-semibold">{t(tooltip)}</p>
      </TooltipContent>
    </Tooltip>
  );
}
