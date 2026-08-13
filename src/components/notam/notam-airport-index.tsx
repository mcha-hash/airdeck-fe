"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, AlertTriangle, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { L } from "@/lib/i18n/common";

export interface NotamAirportEntry {
  location: string;
  count: number;
  /** 필터 적용 결과 중 경고(scope W) 등급 건수 — 1건 이상이면 배지를 경고색으로. */
  warnCount: number;
}

interface NotamAirportIndexProps {
  airports: NotamAirportEntry[];
  selectedLocation: string | null;
  onSelect: (location: string) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function NotamAirportIndex({
  airports,
  selectedLocation,
  onSelect,
  isLoading,
  isError,
  onRetry,
}: NotamAirportIndexProps) {
  const { t } = useLanguage();

  return (
    // data-demo-region: 시연 흐름 바(Shift+D)가 "공항별 수집·조회" 배지로
    // 이 공항 인덱스만 좁게 지목한다.
    <div
      className="h-full min-h-0 flex flex-col p-4 gap-2 overflow-hidden bg-card/30"
      data-demo-region="notam-search"
    >
      <div className="flex-none text-xs text-muted-foreground">
        {!isLoading && !isError
          ? t({ ko: `공항 ${airports.length}개`, en: `${airports.length} airports` })
          : ""}
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4 [&>[data-slot=scroll-area-viewport]>div]:!block">
        <div className="space-y-1">
          {isLoading ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="notam-loading"
              >
                <Loader2 className="h-6 w-6 mx-auto mb-3 animate-spin" />
                <p className="text-sm">
                  {t({ ko: "NOTAM 불러오는 중…", en: "Loading NOTAMs…" })}
                </p>
              </div>
            </Card>
          ) : isError ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="notam-error"
              >
                <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-destructive" />
                <p className="text-sm mb-3">
                  {t({ ko: "NOTAM을 불러오지 못했습니다.", en: "Failed to load NOTAMs." })}
                </p>
                {onRetry ? (
                  <Button size="sm" variant="outline" onClick={onRetry}>
                    {t(L.retry)}
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : airports.length === 0 ? (
            <Card className="p-8">
              <div
                className="text-center text-muted-foreground"
                data-testid="notam-empty"
              >
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">
                  {t({ ko: "표시할 공항이 없습니다", en: "No airports found" })}
                </p>
              </div>
            </Card>
          ) : (
            airports.map((a) => (
              <button
                key={a.location}
                type="button"
                onClick={() => onSelect(a.location)}
                className={cn(
                  "w-full flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
                  selectedLocation === a.location
                    ? "border-primary bg-primary/5 font-medium"
                    : "border-border hover:border-primary/50 hover:bg-accent/50",
                )}
              >
                <span className="flex items-center gap-2 font-mono">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                  {a.location}
                </span>
                {/* 경고 등급이 섞여 있으면 배지만 보고도 알 수 있게 — NOTAM 카드 배지와 같은 톤. */}
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs h-5 px-1.5",
                    a.warnCount > 0 &&
                      "bg-destructive/10 text-destructive border-destructive/20",
                  )}
                  title={
                    a.warnCount > 0
                      ? t({
                          ko: `경고 ${a.warnCount}건 포함`,
                          en: `includes ${a.warnCount} warning`,
                        })
                      : undefined
                  }
                >
                  {a.count}
                </Badge>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
