"use client";

import * as React from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CrewScheduleFilters } from "./crew-schedule-filters";
import type { CrewMember, FlightSchedule } from "@/types/mock-types";
import { CrewScheduleTimelineView } from "./crew-schedule-timeline-view";

interface CrewScheduleListPanelProps {
  crew: CrewMember[];
  schedules: FlightSchedule[];
  selectedId: string | null;
  onFilter: (filters: any) => void;
  onSelect: (crewMember: CrewMember) => void;
}

export function CrewScheduleListPanel({
  crew,
  schedules,
  selectedId,
  onFilter,
  onSelect,
}: CrewScheduleListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none">
        <CrewScheduleFilters onFilter={onFilter} />
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        <CrewScheduleTimelineView
          crew={crew}
          schedules={schedules}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      </div>
    </div>
  );
}
