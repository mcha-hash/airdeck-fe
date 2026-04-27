"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { CrewScheduleTimelineView } from "@/components/crew-schedule/crew-schedule-timeline-view";
import { CrewScheduleDetailPanel } from "@/components/crew-schedule/crew-schedule-detail-panel";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useScheduleList } from "@/services/schedule";
import { useCrewList, type Crew } from "@/services/crew";

export default function CrewSchedulePage() {
  const [selectedItem, setSelectedItem] = React.useState<Crew | null>(null);

  const crewQuery = useCrewList({});
  const scheduleQuery = useScheduleList({});

  const crew = crewQuery.data ?? [];
  const schedules = scheduleQuery.data ?? [];

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title="Crew Schedule"
        description="Monitor and manage pilot duty rotations and flight assignments"
      />

      <div className="flex-1 overflow-hidden p-4">
        <div className="h-full bg-card border rounded-xl p-4 shadow-sm overflow-hidden flex flex-col">
          {crewQuery.isError || scheduleQuery.isError ? (
            <div
              className="flex-1 flex items-center justify-center text-sm text-destructive"
              data-testid="crew-schedule-error"
            >
              Failed to load crew/schedule data
            </div>
          ) : (
            <CrewScheduleTimelineView
              crew={crew}
              schedules={schedules}
              selectedId={selectedItem?.id ?? null}
              onSelect={setSelectedItem}
            />
          )}
        </div>
      </div>

      <Dialog
        open={!!selectedItem}
        onOpenChange={(open) => !open && setSelectedItem(null)}
      >
        <DialogContent className="max-w-2xl p-0 overflow-hidden h-[80vh]">
          {selectedItem && (
            <CrewScheduleDetailPanel
              crewMember={selectedItem}
              schedules={schedules}
              onClose={() => setSelectedItem(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
