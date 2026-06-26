"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { CrewScheduleTimelineView } from "@/components/crew-schedule/crew-schedule-timeline-view";
import { CrewScheduleDetailPanel } from "@/components/crew-schedule/crew-schedule-detail-panel";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useScheduleList } from "@/services/schedule";
import { useCrewList, type Crew } from "@/services/crew";
import { useLanguage } from "@/components/layout/language-provider";

export default function CrewSchedulePage() {
  const { t } = useLanguage();
  const [selectedItem, setSelectedItem] = React.useState<Crew | null>(null);
  // 타임라인이 현재 보고 있는 시작일 — 다이얼로그 windowed 비행시간의 reference 로 전달.
  const [timelineStartDate, setTimelineStartDate] = React.useState<Date | undefined>(undefined);

  const crewQuery = useCrewList({});
  const scheduleQuery = useScheduleList({});

  const crew = crewQuery.data ?? [];
  const schedules = scheduleQuery.data ?? [];

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title={{ ko: "승무원 스케줄", en: "Crew Schedule" }}
        description={{
          ko: "조종사 근무 로테이션과 운항 배정을 관리합니다",
          en: "Monitor and manage pilot duty rotations and flight assignments",
        }}
      />

      <div className="flex-1 overflow-hidden py-4">
        <div className="h-full bg-card border rounded-xl p-4 shadow-sm overflow-hidden flex flex-col">
          {crewQuery.isError || scheduleQuery.isError ? (
            <div
              className="flex-1 flex items-center justify-center text-sm text-destructive"
              data-testid="crew-schedule-error"
            >
              {t({
                ko: "크루/스케줄 데이터를 불러오지 못했습니다",
                en: "Failed to load crew/schedule data",
              })}
            </div>
          ) : (
            <CrewScheduleTimelineView
              crew={crew}
              schedules={schedules}
              selectedId={selectedItem?.id ?? null}
              onSelect={setSelectedItem}
              onStartDateChange={setTimelineStartDate}
              isLoading={crewQuery.isPending || scheduleQuery.isPending}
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
            {t({ ko: "승무원 상세", en: "Crew Detail" })}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t({
              ko: "승무원 정보와 운항 배정 상세",
              en: "Crew member info and flight assignments",
            })}
          </DialogDescription>
          {selectedItem && (
            <CrewScheduleDetailPanel
              crewMember={selectedItem}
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
