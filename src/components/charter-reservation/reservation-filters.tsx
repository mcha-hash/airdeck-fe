"use client";

import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
  getPresetRange,
} from "@/components/common/dynamic-filters";
import { RESERVATION_STATUS } from "@/lib/status";

interface ReservationFiltersProps {
  onFilter: (filters: FilterRecord) => void;
  companyOptions?: readonly string[];
  contractNoOptions?: readonly string[];
}

// 중앙 상수 단일 출처 — RESERVATION_STATUS 키 순서(DRAFT→CONFIRMED→EXECUTING→COMPLETED→CANCELED)와 일치.
// 필터 값이 그대로 BE 쿼리 파라미터로 전송되므로 케이스 일치 필수.
export const reservationStatuses = ["All", ...Object.keys(RESERVATION_STATUS)];

export function ReservationFilters({
  onFilter,
  companyOptions = [],
  contractNoOptions = [],
}: ReservationFiltersProps) {
  const reservationFilterConfig: FilterFieldConfig[] = [
    {
      type: "combobox",
      name: "contractNo",
      label: { key: "charter-reservation.reservation-filters.label" },
      placeholder: { key: "charter-reservation.reservation-filters.placeholder" },
      options: contractNoOptions,
      minWidth: "160px",
    },
    {
      type: "combobox",
      name: "companyName",
      label: { key: "charter-reservation.reservation-filters.label_2" },
      placeholder: { key: "charter-reservation.reservation-filters.placeholder_2" },
      options: companyOptions,
      minWidth: "160px",
    },
    // status 필터는 status bar (ReservationStatusCards) 가 단일 컨트롤로 흡수.
    // 여기서는 contractNo / company / period 만.
    {
      type: "date-range",
      name: "dateRange",
      label: { key: "charter-reservation.reservation-filters.label_3" },
      placeholder: { key: "charter-reservation.reservation-filters.placeholder_3" },
      minWidth: "260px",
      // 디폴트: 오늘 ~ +29일 (next30 preset). 예약은 운항보다 호흡이 길어 진행 중/예정 계약을 한 번에 본다.
      defaultValue: getPresetRange("next30"),
      presets: ["today", "next7", "next30", "thisMonth"],
    },
  ];

  return (
    <DynamicFilters filterConfig={reservationFilterConfig} onFilter={onFilter} />
  );
}
