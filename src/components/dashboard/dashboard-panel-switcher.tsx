"use client";

import type { Msg } from "@/lib/i18n";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/components/layout/language-provider";
import { AircraftStatusView } from "./aircraft-status-panel";
import { RouteWeatherView } from "./route-weather-view";

type LangMap = Msg;

interface PanelView {
  id: string;
  title: LangMap;
  render: () => React.ReactNode;
}

const VIEWS: PanelView[] = [
  {
    id: "aircraft-status",
    title: { key: "dashboard.dashboard-panel-switcher.title" },
    render: () => <AircraftStatusView />,
  },
  {
    id: "route-weather",
    title: { key: "dashboard.dashboard-panel-switcher.title_2" },
    render: () => <RouteWeatherView />,
  },
];

const PREV_LABEL: LangMap = { key: "dashboard.dashboard-panel-switcher.prevLabel" };
const NEXT_LABEL: LangMap = { key: "dashboard.dashboard-panel-switcher.nextLabel" };

/**
 * 우측 패널 슬롯을 좌/우 화살표로 여러 뷰(항공기 현황 / 노선 날씨) 간 전환하는 셸.
 * Card/CardHeader/CardContent 를 여기서 소유하고, 각 뷰는 콘텐츠만 반환한다.
 * 비활성 뷰는 렌더 트리에서 완전히 제외되어 언마운트된다(맵 등 무거운 리소스 보호).
 */
export function DashboardPanelSwitcher() {
  const { t } = useLanguage();
  // 기본 표시 뷰 = 노선 날씨. (id 로 찾아 배열 순서 변경에도 안전)
  const [activeView, setActiveView] = React.useState(() =>
    Math.max(
      0,
      VIEWS.findIndex((v) => v.id === "route-weather")
    )
  );

  const goPrev = () =>
    setActiveView((v) => (v - 1 + VIEWS.length) % VIEWS.length);
  const goNext = () => setActiveView((v) => (v + 1) % VIEWS.length);

  const view = VIEWS[activeView];

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden">
      <CardHeader
        className="flex shrink-0 flex-row items-center justify-between gap-2"
        aria-live="polite"
      >
        <CardTitle className="text-sm font-semibold">{t(view.title)}</CardTitle>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={goPrev}
            aria-label={t(PREV_LABEL)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-1 px-0.5">
            {VIEWS.map((v, idx) => (
              <span
                key={v.id}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  idx === activeView ? "bg-primary" : "bg-muted-foreground/30"
                )}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={goNext}
            aria-label={t(NEXT_LABEL)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent key={view.id} className="min-h-0 flex-1 p-0">
        {view.render()}
      </CardContent>
    </Card>
  );
}
