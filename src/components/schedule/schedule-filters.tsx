"use client";

import * as React from "react";
import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";
import { useAircraftList } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useReservationList } from "@/services/reservation";

interface ScheduleFiltersProps {
  onFilter: (filters: FilterRecord) => void;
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
        label: { ko: "계약 ID", en: "Contract ID" },
        placeholder: { ko: "계약 선택", en: "Select contract" },
        options: contractOptions,
      },
      {
        type: "combobox",
        name: "aircraftId",
        label: { ko: "기체 등록번호", en: "Aircraft Reg." },
        placeholder: { ko: "기체 선택", en: "Select aircraft" },
        options: aircraftOptions,
      },
      {
        type: "combobox",
        name: "origin",
        label: { ko: "출발지", en: "Origin" },
        placeholder: { ko: "출발지 선택", en: "Select origin" },
        options: heliportOptions,
      },
      {
        type: "combobox",
        name: "destination",
        label: { ko: "도착지", en: "Destination" },
        placeholder: { ko: "도착지 선택", en: "Select destination" },
        options: heliportOptions,
      },
      {
        type: "select",
        name: "status",
        label: { ko: "상태", en: "Status" },
        options: scheduleStatuses,
        minWidth: "120px",
      },
      {
        type: "date-range",
        name: "dateRange",
        label: { ko: "운항 기간", en: "Scheduled Period" },
        placeholder: { ko: "기간 선택", en: "Select period" },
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
