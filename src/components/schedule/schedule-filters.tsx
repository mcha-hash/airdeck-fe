"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
  getPresetRange,
} from "@/components/common/dynamic-filters";
import { useAircraftList, excludeRetiredAircraft } from "@/services/aircraft";
import { useHeliportList } from "@/services/heliport";
import { useReservationList } from "@/services/reservation";
import { SCHEDULE_STATUS } from "@/lib/status";

interface ScheduleFiltersProps {
  onFilter: (filters: FilterRecord) => void;
  /** URL ?date= 진입 시 필터 UI 의 운항 기간을 동기화하기 위한 외부 주입 값. */
  valueOverrides?: FilterRecord;
}

// BE/도메인 표준은 UPPERCASE_SNAKE (lib/status.ts SCHEDULE_STATUS, lib/validation.ts SCHEDULE_TRANSITIONS 와 동일).
// 필터 값이 그대로 BE 쿼리 파라미터로 전송되므로 케이스 일치 필수.
export const scheduleStatuses = ["All", ...Object.keys(SCHEDULE_STATUS)];

export function ScheduleFilters({
  onFilter,
  valueOverrides,
}: ScheduleFiltersProps) {
  const aircraftsQuery = useAircraftList({});
  const heliportsQuery = useHeliportList({});
  const reservationsQuery = useReservationList({});

  // 퇴역(RETIRED) 기체는 필터 옵션에서도 제외 — 운영 화면에선 resource/Fleet 외 노출 안 함.
  const aircraftOptions = excludeRetiredAircraft(aircraftsQuery.data ?? [])
    .map((a) => a.registrationNo)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .sort((a, b) => a.localeCompare(b));

  const heliportOptions = (heliportsQuery.data ?? [])
    .map((h) => h.heliportCode)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .sort((a, b) => a.localeCompare(b));

  const contractOptions = (reservationsQuery.data ?? [])
    .map((r) => r.contractNo)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .sort((a, b) => a.localeCompare(b));

  const scheduleFilterConfig: FilterFieldConfig[] = [
    {
      type: "combobox",
      name: "contractId",
      label: { key: "schedule.schedule-filters.label" },
      placeholder: { key: "schedule.schedule-filters.placeholder" },
      options: contractOptions,
    },
    {
      type: "combobox",
      name: "aircraftId",
      label: { key: "schedule.schedule-filters.label_2" },
      placeholder: { key: "schedule.schedule-filters.placeholder_2" },
      options: aircraftOptions,
    },
    {
      type: "combobox",
      name: "origin",
      label: { key: "schedule.schedule-filters.label_3" },
      placeholder: { key: "schedule.schedule-filters.placeholder_3" },
      options: heliportOptions,
    },
    {
      type: "combobox",
      name: "destination",
      label: { key: "schedule.schedule-filters.label_4" },
      placeholder: { key: "schedule.schedule-filters.placeholder_4" },
      options: heliportOptions,
    },
    // status 필터는 status bar (ScheduleStatusCards) 가 단일 컨트롤로 흡수.
    {
      type: "date-range",
      name: "dateRange",
      label: { key: "schedule.schedule-filters.label_5" },
      placeholder: { key: "schedule.schedule-filters.placeholder_5" },
      minWidth: "260px",
      // 디폴트: 오늘 ~ +6일 (next7 preset 과 동일). 운항 list 진입 시 1주일치만 보여줌.
      defaultValue: getPresetRange("next7"),
      presets: ["today", "next7", "next30", "thisMonth"],
    },
  ];

  return (
    <DynamicFilters
      filterConfig={scheduleFilterConfig}
      onFilter={onFilter}
      valueOverrides={valueOverrides}
    />
  );
}
