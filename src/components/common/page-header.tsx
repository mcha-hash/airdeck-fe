"use client";

import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/components/layout/language-provider";

// 한영 번역 맵 타입 — language-provider 의 LangMap 과 동일 구조
type LangMap = { ko: string; en: string };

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">
            {resolve(title, t)}
          </h2>
          {description && (
            <p className="text-sm text-muted-foreground">
              {resolve(description, t)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">{children}</div>
      </div>
      <Separator />
    </div>
  );
}
