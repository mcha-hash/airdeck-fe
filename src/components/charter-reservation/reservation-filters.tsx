"use client";

import * as React from "react";
import {
  DynamicFilters,
  FilterFieldConfig,
  FilterRecord,
} from "@/components/common/dynamic-filters";

interface ReservationFiltersProps {
  onFilter: (filters: FilterRecord) => void;
  companyOptions?: readonly string[];
  contractNoOptions?: readonly string[];
}

// BE/도메인 표준은 UPPERCASE_SNAKE (lib/status.ts RESERVATION_STATUS — ERD v2.0.0 5단계와 동일).
// 필터 값이 그대로 BE 쿼리 파라미터로 전송되므로 케이스 일치 필수.
export const reservationStatuses = [
  "All",
  "DRAFT",
  "CONFIRMED",
  "EXECUTING",
  "COMPLETED",
  "CANCELED",
];

export function ReservationFilters({
  onFilter,
  companyOptions = [],
  contractNoOptions = [],
}: ReservationFiltersProps) {
  const reservationFilterConfig: FilterFieldConfig[] = React.useMemo(
    () => [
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
      {
        type: "select",
        name: "status",
        label: { ko: "상태", en: "Status" },
        options: reservationStatuses,
        minWidth: "120px",
      },
      {
        type: "date-range",
        name: "dateRange",
        label: { ko: "비행 기간", en: "Flight Period" },
        placeholder: { ko: "기간 선택", en: "Select period" },
        minWidth: "200px",
        defaultValue: { from: undefined, to: undefined },
      },
    ],
    [companyOptions, contractNoOptions]
  );

  return (
    <DynamicFilters filterConfig={reservationFilterConfig} onFilter={onFilter} />
  );
}
