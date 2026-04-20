"use client";
import * as React from "react";
import { PageHeader } from "@/components/common/page-header";
import { CrewScheduleTimelineView } from "@/components/crew-schedule/crew-schedule-timeline-view";
import { CrewScheduleDetailPanel } from "@/components/crew-schedule/crew-schedule-detail-panel";
import { mockFlightSchedules } from "@/data/mock-data";
import type { CrewMember } from "@/types/mock-types";
import { Dialog, DialogContent } from "@/components/ui/dialog";

// NOTE: Phase 3 (crew-schedule-controller 연동) 전까지 crew 목록은 비어 있음.
// 승무원 연동은 src/services/crew.ts 참조.
const EMPTY_CREW: CrewMember[] = [];

export default function CrewSchedulePage() {
  const [selectedItem, setSelectedItem] = React.useState<CrewMember | null>(null);
  const [crew] = React.useState<CrewMember[]>(EMPTY_CREW);
  const [schedules] = React.useState(mockFlightSchedules);

  const handleSelectItem = (item: CrewMember) => {
    setSelectedItem(item);
  };

  const handleSave = (data: Partial<CrewMember>) => {
    // In a real app, this would update the store/DB
    console.log("Saving crew schedule update:", data);
    setSelectedItem(null);
  };

  return (
    <div className="flex flex-col gap-0 p-0 w-full h-full overflow-hidden">
      <PageHeader
        title="Crew Schedule"
        description="Monitor and manage pilot duty rotations and flight assignments"
      />
      
      <div className="flex-1 overflow-hidden p-4">
        <div className="h-full bg-card border rounded-xl p-4 shadow-sm overflow-hidden flex flex-col">
          <CrewScheduleTimelineView
            crew={crew}
            schedules={schedules}
            selectedId={selectedItem?.id || null}
            onSelect={handleSelectItem}
          />
        </div>
      </div>

      {/* Details in a Modal */}
      <Dialog open={!!selectedItem} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden h-[80vh]">
          {selectedItem && (
            <CrewScheduleDetailPanel
              crewMember={selectedItem}
              onClose={() => setSelectedItem(null)}
              onSave={handleSave}
              onDelete={() => {}}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
