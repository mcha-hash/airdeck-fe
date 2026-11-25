"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface PassengerManifestFiltersProps {
  onFilter: (filters: FilterRecord) => void;
}

const passengerManifestFilterConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: { key: "documentation.passenger-manifest.passenger-manifest-filters.label" },
    placeholder: { key: "documentation.passenger-manifest.passenger-manifest-filters.placeholder" },
    minWidth: "220px",
  },
  {
    type: "text",
    name: "scheduleNo",
    label: { key: "documentation.passenger-manifest.passenger-manifest-filters.label_2" },
    placeholder: "SCH-2026-...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "aerodrome",
    label: { key: "documentation.passenger-manifest.passenger-manifest-filters.label_3" },
    placeholder: "RKSS / RKPC...",
    minWidth: "160px",
  },
  {
    type: "text",
    name: "filename",
    label: { key: "documentation.passenger-manifest.passenger-manifest-filters.label_4" },
    placeholder: "manifest-...",
    minWidth: "160px",
  },
];

export function PassengerManifestFilters({ onFilter }: PassengerManifestFiltersProps) {
  return (
    <DynamicFilters filterConfig={passengerManifestFilterConfig} onFilter={onFilter} />
  );
}
