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
import {
  CalendarIcon,
  Search,
  Filter,
  ChevronsUpDown,
  Check,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker"; // 🟩 DateRange 타입 import

export type FilterFieldConfig = {
  type: "text" | "select" | "combobox" | "date-range";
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
        case "combobox":
          initialState[field.name] = "";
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
    if (field.type === "combobox") return !!value;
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
            case "combobox":
              return (
                <ComboboxField
                  name={name}
                  placeholder={placeholder}
                  options={options ?? []}
                  value={value as string}
                  onChange={(v) => handleValueChange(name, v)}
                />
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

interface ComboboxFieldProps {
  name: string;
  placeholder?: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}

function ComboboxField({
  name,
  placeholder,
  options,
  value,
  onChange,
}: ComboboxFieldProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={name}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-8 w-full justify-between text-sm font-normal"
        >
          <span className={cn("truncate", !value && "text-muted-foreground")}>
            {value || placeholder || "Select"}
          </span>
          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="p-0"
        align="start"
        style={{ width: "var(--radix-popover-trigger-width)" }}
      >
        <div className="p-2 border-b border-border">
          <Input
            placeholder="Search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 text-sm"
            autoFocus
          />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          <button
            type="button"
            className={cn(
              "w-full text-left text-sm rounded-sm px-2 py-1.5 hover:bg-accent flex items-center justify-between text-muted-foreground",
              !value && "bg-accent/50"
            )}
            onClick={() => {
              onChange("");
              setQuery("");
              setOpen(false);
            }}
          >
            <span>All</span>
            {!value && <Check className="h-3.5 w-3.5" />}
          </button>
          {filtered.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-4">
              No matches
            </div>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt}
                type="button"
                className={cn(
                  "w-full text-left text-sm rounded-sm px-2 py-1.5 hover:bg-accent flex items-center justify-between",
                  value === opt && "bg-accent"
                )}
                onClick={() => {
                  onChange(opt);
                  setQuery("");
                  setOpen(false);
                }}
              >
                <span className="truncate">{opt}</span>
                {value === opt && (
                  <Check className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
