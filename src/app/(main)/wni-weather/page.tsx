"use client";

// WNI 기상 — 운항관리사가 한 편의 저고도 기상을 한 화면에서 판단한다.
// 자료는 전부 백엔드(/api/v1/aip/wni/*)가 WNI 에서 가져와 가공한 것이다.
import * as React from "react";
import { format } from "date-fns";
import { PageHeader } from "@/components/common/page-header";
import { RequirePermission } from "@/components/common/require-permission";
import { WniFlightList } from "@/components/wni/wni-flight-list";
import { WniHeliportLowLevel } from "@/components/wni/wni-heliport-low-level";
import { WniRadar } from "@/components/wni/wni-radar-map";
import { WniRouteLowLevel } from "@/components/wni/wni-route-low-level";
import { WniStatusTable } from "@/components/wni/wni-status-table";
import { WniVerticalSection } from "@/components/wni/wni-vertical-section";
import {
  useWniBriefing,
  useWniDashboard,
  useWniVerticalSection,
} from "@/services/wni";

// ADMIN 전용 — 주소를 직접 쳐도 다른 역할은 들어오지 못한다.
export default function WniWeatherPage() {
  return (
    <RequirePermission module="setting">
      <WniWeatherContent />
    </RequirePermission>
  );
}

function WniWeatherContent() {
  const [date, setDate] = React.useState(() => format(new Date(), "yyyy-MM-dd"));
  const [pickedId, setPickedId] = React.useState<string | null>(null);

  const dashboard = useWniDashboard(date);
  const flights = dashboard.data?.flights;
  // 고른 편이 이 날짜 목록에 없으면(날짜를 바꿨거나 아직 안 골랐으면) 첫 편을 본다.
  const selected =
    flights?.find((f) => f.scheduleId === pickedId) ?? flights?.[0] ?? null;
  const selectedId = selected?.scheduleId ?? null;

  const briefing = useWniBriefing(selectedId);
  const verticalSection = useWniVerticalSection(selectedId);
  const hasSelection = selectedId != null;

  return (
    <div className="flex h-full w-full flex-col gap-0 overflow-hidden p-0">
      <PageHeader
        title={{ key: "wni.page.title" }}
        description={{ key: "wni.page.description" }}
      />
      <div
        data-testid="wni-page"
        className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1 max-md:mt-0"
      >
        <div className="grid items-start gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="xl:sticky xl:top-0">
            <WniFlightList
              date={date}
              onDateChange={setDate}
              flights={flights}
              isPending={dashboard.isPending}
              isError={dashboard.isError}
              onRetry={() => dashboard.refetch()}
              selectedId={selectedId}
              onSelect={setPickedId}
            />
          </div>
          <div className="min-w-0 space-y-4 pb-4">
            <WniRouteLowLevel query={briefing} hasSelection={hasSelection} />
            <WniVerticalSection
              query={verticalSection}
              hasSelection={hasSelection}
              departureCode={selected?.departureCode}
              arrivalCode={selected?.arrivalCode}
            />
            {/* 편이 바뀌면 출발 헬리포트부터 다시 본다. */}
            <WniHeliportLowLevel
              key={selectedId ?? "none"}
              departureCode={selected?.departureCode}
              arrivalCode={selected?.arrivalCode}
            />
            <WniRadar routePoints={hasSelection ? briefing.data?.route?.points : undefined} />
            <WniStatusTable />
          </div>
        </div>
      </div>
    </div>
  );
}
