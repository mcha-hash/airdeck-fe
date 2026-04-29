import React from "react";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import {
  DynamicFilters,
  type FilterFieldConfig,
} from "../dynamic-filters";

const dateRangeConfig: FilterFieldConfig[] = [
  {
    type: "date-range",
    name: "dateRange",
    label: "Period",
    placeholder: "Select period",
    defaultValue: { from: undefined, to: undefined },
    presets: ["today", "next7", "next30", "thisMonth"],
  },
];

describe("DynamicFilters date-range presets", () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-04-27T09:00:00"));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it("presets 가 ToggleGroup 으로 렌더된다", () => {
    renderWithProviders(<DynamicFilters filterConfig={dateRangeConfig} onFilter={jest.fn()} />);
    expect(screen.getByTestId("dateRange-presets")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Next 7d" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Next 30d" })).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "This Month" })
    ).toBeInTheDocument();
  });

  it("Today 클릭 → Search 시 onFilter 가 today 일자 from/to 로 호출된다", () => {
    const onFilter = jest.fn();
    renderWithProviders(<DynamicFilters filterConfig={dateRangeConfig} onFilter={onFilter} />);

    fireEvent.click(screen.getByRole("radio", { name: "Today" }));
    fireEvent.click(screen.getByRole("button", { name: /search/i }));

    expect(onFilter).toHaveBeenCalledTimes(1);
    const arg = onFilter.mock.calls[0][0] as {
      dateRange: { from: Date; to: Date };
    };
    expect(arg.dateRange.from.getFullYear()).toBe(2026);
    expect(arg.dateRange.from.getMonth()).toBe(3); // April (0-indexed)
    expect(arg.dateRange.from.getDate()).toBe(27);
    expect(arg.dateRange.to.getDate()).toBe(27);
  });

  it("Next 7d 클릭 → from=today, to=today+6 으로 세팅된다", () => {
    const onFilter = jest.fn();
    renderWithProviders(<DynamicFilters filterConfig={dateRangeConfig} onFilter={onFilter} />);

    fireEvent.click(screen.getByRole("radio", { name: "Next 7d" }));
    fireEvent.click(screen.getByRole("button", { name: /search/i }));

    const arg = onFilter.mock.calls[0][0] as {
      dateRange: { from: Date; to: Date };
    };
    expect(arg.dateRange.from.getDate()).toBe(27);
    expect(arg.dateRange.to.getMonth()).toBe(4); // 5월
    expect(arg.dateRange.to.getDate()).toBe(3);
  });

  it("This Month 클릭 → 이번 달 1일~말일로 세팅된다", () => {
    const onFilter = jest.fn();
    renderWithProviders(<DynamicFilters filterConfig={dateRangeConfig} onFilter={onFilter} />);

    fireEvent.click(screen.getByRole("radio", { name: "This Month" }));
    fireEvent.click(screen.getByRole("button", { name: /search/i }));

    const arg = onFilter.mock.calls[0][0] as {
      dateRange: { from: Date; to: Date };
    };
    expect(arg.dateRange.from.getMonth()).toBe(3);
    expect(arg.dateRange.from.getDate()).toBe(1);
    expect(arg.dateRange.to.getMonth()).toBe(3);
    expect(arg.dateRange.to.getDate()).toBe(30);
  });

  it("Today 활성화 후 동일 항목 다시 클릭해도 unselect 되지 않는다", () => {
    renderWithProviders(<DynamicFilters filterConfig={dateRangeConfig} onFilter={jest.fn()} />);

    const today = screen.getByRole("radio", { name: "Today" });
    fireEvent.click(today);
    expect(today).toHaveAttribute("data-state", "on");

    fireEvent.click(today);
    expect(today).toHaveAttribute("data-state", "on");
  });

  it("presets 미지정 시 ToggleGroup 이 렌더되지 않는다", () => {
    const noPresetConfig: FilterFieldConfig[] = [
      {
        type: "date-range",
        name: "dateRange",
        label: "Period",
        defaultValue: { from: undefined, to: undefined },
      },
    ];
    renderWithProviders(<DynamicFilters filterConfig={noPresetConfig} onFilter={jest.fn()} />);
    expect(screen.queryByTestId("dateRange-presets")).not.toBeInTheDocument();
  });
});
