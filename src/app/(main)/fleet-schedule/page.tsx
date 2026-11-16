"use client";
import * as React from "react";
import { useSearchParams } from "@/lib/navigation";
import { PageHeader } from "@/components/common/page-header";
import { FleetScheduleTimelineView } from "@/components/fleet-schedule/fleet-schedule-timeline-view";
import { FleetScheduleDetailPanel } from "@/components/fleet-schedule/fleet-schedule-detail-panel";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useScheduleList } from "@/services/schedule";
import { useAircraftList, type Aircraft } from "@/services/aircraft";
import { useLanguage } from "@/components/layout/language-provider";

function FleetSchedulePageInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [selectedItem, setSelectedItem] = React.useState<Aircraft | null>(null);
  // 타임라인이 현재 보고 있는 시작일 — 다이얼로그 windowed 비행시간의 reference 로 전달.
  const [timelineStartDate, setTimelineStartDate] = React.useState<Date | undefined>(undefined);

  const aircraftQuery = useAircraftList({});
  const scheduleQuery = useScheduleList({});

  const aircrafts = aircraftQuery.data ?? [];
  const schedules = scheduleQuery.data ?? [];

  // 외부 진입 (?schedule=<id>) — 해당 스케줄의 flightDate 로 타임라인 시작 + bar scrollIntoView + FlightPopover 자동 오픈.
  // aircraft 행 강조 / bar ring 효과는 명시적 미적용 (사용자 요청).
  const focusScheduleId = searchParams.get("schedule");
  const targetSchedule = focusScheduleId
    ? schedules.find((s) => s.id === focusScheduleId)
    : undefined;
  const initialStartDate = targetSchedule?.flightDate
    ? new Date(targetSchedule.flightDate)
    : undefined;

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "기단 스케줄", en: "Fleet Schedule" }}
        description={{
          ko: "기체별 운항 배정과 가동률을 관리합니다",
          en: "Monitor and manage aircraft-level flight assignments and utilization",
        }}
      />

      <div className="flex-1 overflow-hidden py-4">
        <div className="h-full bg-card border rounded-xl p-4 shadow-sm overflow-hidden flex flex-col">
          {aircraftQuery.isError || scheduleQuery.isError ? (
            <div
              className="flex-1 flex items-center justify-center text-sm text-destructive"
              data-testid="fleet-schedule-error"
            >
              {t({
                ko: "기체/스케줄 데이터를 불러오지 못했습니다",
                en: "Failed to load aircraft/schedule data",
              })}
            </div>
          ) : (
            <FleetScheduleTimelineView
              aircrafts={aircrafts}
              schedules={schedules}
              selectedId={selectedItem?.registrationNo ?? null}
              onSelect={setSelectedItem}
              onStartDateChange={setTimelineStartDate}
              initialStartDate={initialStartDate}
              highlightedScheduleId={focusScheduleId}
              isLoading={aircraftQuery.isPending || scheduleQuery.isPending}
            />
          )}
        </div>
      </div>

      <Dialog
        open={!!selectedItem}
        onOpenChange={(open) => !open && setSelectedItem(null)}
      >
        <DialogContent className="sm:max-w-4xl p-0 overflow-hidden h-[80vh]">
          {/* Radix Dialog 는 a11y 위해 Title 필수 — 시각 헤더는 패널 내부에 이미 있어 sr-only 로만 노출. */}
          <DialogTitle className="sr-only">
            {t({ ko: "기체 상세", en: "Aircraft Detail" })}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t({
              ko: "기체 정보와 운항 배정 상세",
              en: "Aircraft info and flight assignments",
            })}
          </DialogDescription>
          {selectedItem && (
            <FleetScheduleDetailPanel
              aircraft={selectedItem}
              schedules={schedules}
              referenceDate={timelineStartDate}
              onClose={() => setSelectedItem(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// useSearchParams 가 prerender 시 CSR bailout — Suspense wrap 으로 정적 셸 분리.
export default function FleetSchedulePage() {
  return (
    <React.Suspense>
      <FleetSchedulePageInner />
    </React.Suspense>
  );
}
