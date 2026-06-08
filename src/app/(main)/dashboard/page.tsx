import { PageHeader } from "@/components/common/page-header";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { TodayTimelineWidget } from "@/components/dashboard/today-timeline-widget";
import { DispatchSummaryCard } from "@/components/dashboard/dispatch-summary-card";
import { AircraftStatusPanel } from "@/components/dashboard/aircraft-status-panel";
import { QuickActionPanel } from "@/components/dashboard/quick-action-panel";
import { ActionRequiredPanel } from "@/components/dashboard/action-required-panel";
import { DashboardRefreshBar } from "@/components/dashboard/dashboard-refresh-bar";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4 w-full h-full overflow-hidden">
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

      <div className="flex-1 grid gap-4 lg:grid-cols-[2fr_1fr] min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* 좌측 컬럼 */}
        <div className="flex flex-col gap-4 min-h-0">
          <div className="flex-[3] min-h-0">
            <TodayTimelineWidget />
          </div>
          <div className="shrink-0">
            <DispatchSummaryCard />
          </div>
        </div>

        {/* 우측 컬럼 */}
        <div className="flex flex-col gap-4 min-h-0 overflow-y-auto">
          <div className="shrink-0">
            <ActionRequiredPanel />
          </div>
          <div className="flex-1 min-h-0">
            <AircraftStatusPanel />
          </div>
          <div className="shrink-0">
            <QuickActionPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
