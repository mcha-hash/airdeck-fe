"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarIcon, Search, Filter } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker"; // 🟩 DateRange 타입 import

export type FilterFieldConfig = {
  type: "text" | "select" | "date-range";
  name: string;
  label: string;
  placeholder?: string;
  options?: readonly string[];
  defaultValue?: any;
  minWidth?: string;
};

interface DynamicFiltersProps {
  filterConfig: FilterFieldConfig[];
  onFilter: (filters: Record<string, any>) => void;
}

const createDefaultDateRange = () => {
  const from = new Date();
  const to = new Date();
  to.setDate(to.getDate() + 1);
  return { from, to };
};

const getInitialState = (config: FilterFieldConfig[]) => {
  const initialState: Record<string, any> = {};
  config.forEach((field) => {
    if (field.defaultValue) {
      initialState[field.name] = field.defaultValue;
    } else {
      switch (field.type) {
        case "text":
          initialState[field.name] = "";
          break;
        case "select":
          initialState[field.name] = "All";
          break;
        case "date-range":
          initialState[field.name] = createDefaultDateRange();
          break;
        default:
          initialState[field.name] = "";
          break;
      }
    }
  });
  return initialState;
};

export function DynamicFilters({
  filterConfig,
  onFilter,
}: DynamicFiltersProps) {
  const [filters, setFilters] = React.useState<Record<string, any>>(() =>
    getInitialState(filterConfig)
  );

  const handleValueChange = (name: string, value: any) => {
    setFilters((prev) => {
      const fieldConfig = filterConfig.find((f) => f.name === name);
      if (fieldConfig?.type === "date-range" && value === undefined) {
        return { ...prev, [name]: { from: undefined, to: undefined } };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleSearch = () => {
    onFilter(filters);
  };

  const handleClear = () => {
    const initialState = getInitialState(filterConfig);
    setFilters(initialState);
    const clearedForOnFilter = { ...initialState };
    // For date range, onFilter expects undefined when cleared
    const dateRangeField = filterConfig.find((f) => f.type === "date-range");
    if (dateRangeField) {
      clearedForOnFilter[dateRangeField.name] = {
        from: undefined,
        to: undefined,
      };
    }
    onFilter(clearedForOnFilter);
  };

  const hasFilters = Object.entries(filters).some(([key, value]) => {
    const field = filterConfig.find((f) => f.name === key);
    if (!field) return false;
    if (field.type === "select") return value !== "All";
    if (field.type === "date-range") return !!value.from || !!value.to;
    return !!value;
  });

  const renderField = (field: FilterFieldConfig, idx: number) => {
    const {
      type,
      name,
      label,
      placeholder,
      options,
      minWidth = "140px",
    } = field;
    const value = filters[name];

    return (
      <div key={`${name}-${idx}`} className="flex-1 space-y-1" style={{ minWidth }}>
        <Label
          htmlFor={name}
          className="text-xxs font-medium text-muted-foreground"
        >
          {label}
        </Label>
        {(() => {
          switch (type) {
            case "text":
              return (
                <Input
                  id={name}
                  placeholder={placeholder}
                  value={value}
                  onChange={(e) => handleValueChange(name, e.target.value)}
                  className="h-8 text-sm"
                />
              );
            case "select":
              return (
                <Select
                  value={value}
                  onValueChange={(val) => handleValueChange(name, val)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.isArray(options) && options.map((option, idx) => (
                      <SelectItem key={`${name}-${option}-${idx}`} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              );
            case "date-range":
              const dateRange = value as { from?: Date; to?: Date };
              return (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "h-8 w-full justify-start text-left font-normal text-sm",
                        !dateRange?.from && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                      {dateRange?.from ? (
                        dateRange.to ? (
                          <>
                            {format(dateRange.from, "MM/dd")} ~{" "}
                            {format(dateRange.to, "MM/dd")}
                          </>
                        ) : (
                          format(dateRange.from, "MM/dd/yyyy")
                        )
                      ) : (
                        placeholder || "Select period"
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="range"
                      defaultMonth={dateRange?.from}
                      selected={dateRange as DateRange}
                      onSelect={(range) => handleValueChange(name, range)}
                      numberOfMonths={2}
                    />
                  </PopoverContent>
                </Popover>
              );
            default:
              return null;
          }
        })()}
      </div>
    );
  };

  return (
    <Card>
      <CardContent className="p-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            {filterConfig.map((field, idx) => renderField(field, idx))}
            <div className="flex items-center gap-1.5">
              <Button onClick={handleSearch} size="sm" className="h-8 text-sm">
                <Search className="mr-1.5 h-3.5 w-3.5" />
                Search
              </Button>
              {hasFilters && (
                <Button
                  onClick={handleClear}
                  variant="ghost"
                  size="sm"
                  className="h-8 text-sm"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
