"use client";

import {
  ALL_OPTION,
  DynamicFilters,
  FilterFieldConfig,
  getPresetRange,
} from "@/components/common/dynamic-filters";

export interface TransactionLogFilterValues {
  keyword?: string;
  endpoint?: string;
  action?: string;
  range?: { from?: Date; to?: Date };
}

interface TransactionLogFiltersProps {
  onFilter: (filters: TransactionLogFilterValues) => void;
  endpoints: string[];
  actions: string[];
}

export function TransactionLogFilters({
  onFilter,
  endpoints,
  actions,
}: TransactionLogFiltersProps) {
  const config: FilterFieldConfig[] = [
    {
      type: "text",
      name: "keyword",
      label: { key: "transaction-logs.transaction-log-filters.label" },
      placeholder: { key: "transaction-logs.transaction-log-filters.placeholder" },
    },
    {
      type: "combobox",
      name: "endpoint",
      label: { key: "transaction-logs.transaction-log-filters.label_2" },
      options: endpoints,
      minWidth: "200px",
    },
    {
      type: "select",
      name: "action",
      label: { key: "transaction-logs.transaction-log-filters.label_3" },
      options: [ALL_OPTION, ...actions],
      minWidth: "120px",
    },
    {
      type: "date-range",
      name: "range",
      label: { key: "transaction-logs.transaction-log-filters.label_4" },
      minWidth: "240px",
      defaultValue: getPresetRange("today"),
      presets: ["today", "next7", "next30", "thisMonth"],
    },
  ];

  return (
    <DynamicFilters
      filterConfig={config}
      onFilter={(record) => {
        const keyword = typeof record.keyword === "string" ? record.keyword : "";
        const endpoint =
          typeof record.endpoint === "string" ? record.endpoint : "";
        const action =
          typeof record.action === "string" && record.action !== "All"
            ? record.action
            : undefined;
        const range = record.range as
          | { from?: Date; to?: Date }
          | undefined;
        onFilter({
          keyword: keyword || undefined,
          endpoint: endpoint || undefined,
          action,
          range,
        });
      }}
    />
  );
}
