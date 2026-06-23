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
      label: { ko: "계약 번호", en: "Contract No." },
      placeholder: { ko: "계약 선택", en: "Select contract" },
      options: contractNoOptions,
      minWidth: "160px",
    },
    {
      type: "combobox",
      name: "companyName",
      label: { ko: "거래처", en: "Company" },
      placeholder: { ko: "거래처 선택", en: "Select company" },
      options: companyOptions,
      minWidth: "160px",
    },
    // status 필터는 status bar (ReservationStatusCards) 가 단일 컨트롤로 흡수.
    // 여기서는 contractNo / company / period 만.
    {
      type: "date-range",
      name: "dateRange",
      label: { ko: "비행 기간", en: "Flight Period" },
      placeholder: { ko: "기간 선택", en: "Select period" },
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
