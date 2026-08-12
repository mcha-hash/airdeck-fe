import { PageHeader } from "@/components/common/page-header";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { TodayTimelineWidget } from "@/components/dashboard/today-timeline-widget";
import { DispatchSummaryCard } from "@/components/dashboard/dispatch-summary-card";
import { WeekdayFlightTimeChart } from "@/components/common/weekday-flight-time-chart-lazy";
import { DashboardPanelSwitcher } from "@/components/dashboard/dashboard-panel-switcher";
import { QuickActionPanel } from "@/components/dashboard/quick-action-panel";
import { ActionRequiredPanel } from "@/components/dashboard/action-required-panel";
import { DashboardRefreshBar } from "@/components/dashboard/dashboard-refresh-bar";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4 w-full h-full overflow-y-auto md:overflow-hidden">
      <PageHeader
        title={{ ko: "대시보드", en: "Dashboard" }}
        description={{
          ko: "당일 운항 현황과 자원 가용성을 한눈에 확인합니다",
          en: "At-a-glance view of today's operations and resource availability",
        }}
      >
        <DashboardRefreshBar />
      </PageHeader>

      <KpiRow />

      {/*
        모바일(~md): 스크롤은 루트(헤더·KPI 포함 전체)가 담당하는 단일 페이지 스크롤.
          → 그리드는 flex-1/overflow 없이 자연 높이로 흐른다(중첩 스크롤 트랩 제거).
        태블릿·데스크톱(md+): 2-pane 고정 높이 + 각 컬럼 내부 스크롤. flex-1 + overflow-hidden.
        md=1.6fr_1fr(태블릿 좁은 우측 완화), lg=2fr_1fr.
      */}
      <div className="grid grid-cols-1 gap-4 min-h-0 md:flex-1 md:grid-cols-[1.6fr_1fr] lg:grid-cols-[2fr_1fr] md:overflow-hidden">
        {/* 좌측 컬럼 */}
        {/*
          모바일: height auto, 페이지 스크롤. overflow visible.
          태블릿·데스크톱(md+): flex 컬럼 + 내부 스크롤. overflow-y-auto.
        */}
        <div className="flex flex-col gap-4 min-w-0 md:min-h-0 md:overflow-y-auto md:scrollbar-thin-themed">
          {/*
            flex-basis:0% 인 flex-[3] 는 부모(좌측 컬럼)가 확정 높이일 때만 동작한다.
            모바일(단일 컬럼)에서는 컬럼 높이가 auto 라 타임라인이 0 으로 붕괴해
            Dispatch/Action 카드에 깔리는 버그가 있었음 → 모바일은 확정 높이(44vh),
            태블릿·데스크톱(md+)은 flex 채움 + 최소 높이(strip+행) 바닥으로 짜부라짐 방지.
          */}
          {/* data-demo-region 은 시연 흐름 바(Shift+D)가 지목할 때만 쓰인다. */}
          <div
            className="h-[44vh] min-h-0 md:h-auto md:min-h-[280px] md:flex-[3]"
            data-demo-region="dashboard-timeline"
          >
            <TodayTimelineWidget />
          </div>
          {/* Dispatch Summary + 요일별 비행시간 — 1680px 미만에선 좌측 컬럼이 좁아
              차트가 눌리므로 세로(상하) 스택, 1680px 이상에서만 좌우 분할해 차트 폭 확보. */}
          <div className="shrink-0 grid grid-cols-1 min-[1680px]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4">
            <DispatchSummaryCard />
            <WeekdayFlightTimeChart />
          </div>
        </div>

        {/* 우측 컬럼 */}
        {/*
          모바일: 단일 컬럼으로 스택. 높이 auto, 페이지 스크롤.
          태블릿·데스크톱(md+): flex 컬럼 + 내부 패널별 높이 제어.
          DashboardPanelSwitcher: 모바일에서 flex-1 min-h-0 붕괴 방지 → 확정 높이(50vh) 부여.
        */}
        <div className="flex flex-col gap-4 min-w-0 md:min-h-0 md:overflow-y-auto md:scrollbar-thin-themed">
          <div className="shrink-0" data-demo-region="dashboard-action">
            <ActionRequiredPanel />
          </div>
          <div className="h-[50vh] min-h-0 md:h-auto md:min-h-[200px] md:flex-1">
            <DashboardPanelSwitcher />
          </div>
          <div className="shrink-0">
            <QuickActionPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
