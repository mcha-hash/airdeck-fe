"use client";

import * as React from "react";
import {
  DynamicFilters,
  FilterFieldConfig,
} from "@/components/common/dynamic-filters";
import { useAircraftList } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useReservationList } from "@/services/reservation";

interface ScheduleFiltersProps {
  onFilter: (filters: Record<string, any>) => void;
}

// BE/도메인 표준은 UPPERCASE_SNAKE (lib/status.ts SCHEDULE_STATUS, lib/validation.ts SCHEDULE_TRANSITIONS 와 동일).
// 필터 값이 그대로 BE 쿼리 파라미터로 전송되므로 케이스 일치 필수.
export const scheduleStatuses = [
  "All",
  "PENDING",
  "PLANNED",
  "CONFIRMED",
  "IN_FLIGHT",
  "FINISHED",
  "CANCELED",
];

export function ScheduleFilters({ onFilter }: ScheduleFiltersProps) {
  const aircraftsQuery = useAircraftList({});
  const heliportsQuery = useHeliportList({});
  const reservationsQuery = useReservationList({});

  const aircraftOptions = React.useMemo(
    () =>
      (aircraftsQuery.data ?? [])
        .map((a) => a.registrationNo)
        .filter((v): v is string => typeof v === "string" && v.length > 0)
        .sort((a, b) => a.localeCompare(b)),
    [aircraftsQuery.data]
  );

  const heliportOptions = React.useMemo(
    () =>
      (heliportsQuery.data ?? [])
        .map((h) => h.heliportCode)
        .filter((v): v is string => typeof v === "string" && v.length > 0)
        .sort((a, b) => a.localeCompare(b)),
    [heliportsQuery.data]
  );

  const contractOptions = React.useMemo(
    () =>
      (reservationsQuery.data ?? [])
        .map((r) => r.contractNo)
        .filter((v): v is string => typeof v === "string" && v.length > 0)
        .sort((a, b) => a.localeCompare(b)),
    [reservationsQuery.data]
  );

  const scheduleFilterConfig: FilterFieldConfig[] = React.useMemo(
    () => [
      {
        type: "combobox",
        name: "contractId",
        label: "Contract ID",
        placeholder: "계약 선택",
        options: contractOptions,
      },
      {
        type: "combobox",
        name: "aircraftId",
        label: "Aircraft Reg.",
        placeholder: "기체 선택",
        options: aircraftOptions,
      },
      {
        type: "combobox",
        name: "origin",
        label: "Origin",
        placeholder: "출발지 선택",
        options: heliportOptions,
      },
      {
        type: "combobox",
        name: "destination",
        label: "Destination",
        placeholder: "도착지 선택",
        options: heliportOptions,
      },
      {
        type: "select",
        name: "status",
        label: "Status",
        options: scheduleStatuses,
        minWidth: "120px",
      },
      {
        type: "date-range",
        name: "dateRange",
        label: "Scheduled Period",
        placeholder: "Select period",
        minWidth: "260px",
        defaultValue: { from: undefined, to: undefined },
        presets: ["today", "next7", "next30", "thisMonth"],
      },
    ],
    [contractOptions, aircraftOptions, heliportOptions]
  );

  return (
    <DynamicFilters filterConfig={scheduleFilterConfig} onFilter={onFilter} />
  );
}
