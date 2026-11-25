"use client";

import type { Msg } from "@/lib/i18n";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";

// 한영 번역 맵 타입 — language-provider 의 LangMap 과 동일 구조
type LangMap = Msg;

interface PageHeaderProps {
  title: string | LangMap;
  description?: string | LangMap;
  children?: React.ReactNode; // 우측 버튼 영역
}

// string 이면 그대로, LangMap 이면 현재 언어로 해석
function resolve(
  value: string | LangMap | undefined,
  t: (m: LangMap) => string
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string") return value;
  return t(value);
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
  const { t } = useLanguage();
  // 모바일(<md)에서는 제목·설명이 LNB/내비와 중복되어 세로 공간만 차지 → 숨김.
  // 액션(children)이 없으면 헤더(구분선 포함) 전체를 모바일에서 제거하고,
  // 액션이 있으면 액션 바는 유지한다(데스크톱은 기존과 동일).
  const hasActions = Boolean(children);

  return (
    <div className={cn("space-y-4", !hasActions && "hidden md:block")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="hidden md:flex items-baseline gap-3">
          <h2 className="text-2xl font-bold tracking-tight shrink-0">
            {resolve(title, t)}
          </h2>
          {description && (
            <p className="text-sm text-muted-foreground min-w-0">
              {resolve(description, t)}
            </p>
          )}
        </div>
        {hasActions && (
          <div className="flex flex-wrap items-center gap-2">{children}</div>
        )}
      </div>
      <Separator className={cn(!hasActions && "hidden md:block")} />
    </div>
  );
}
