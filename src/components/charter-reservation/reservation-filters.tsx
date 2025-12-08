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
import { CalendarIcon, Search, X, Filter } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { flightPurposes, permitStatuses } from "../../data/mock-data";

interface ReservationFiltersProps {
  onFilter: (filters: {
    reservationNo: string;
    companyName: string;
    flightPurpose: string;
    permitStatus: string;
    dateRange: { from: Date | undefined; to: Date | undefined };
  }) => void;
}

const createDefaultDateRange = () => {
  const from = new Date();
  const to = new Date();
  to.setDate(to.getDate() + 1);
  return { from, to };
};

export function ReservationFilters({ onFilter }: ReservationFiltersProps) {
  const [reservationNo, setReservationNo] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [flightPurpose, setFlightPurpose] = React.useState("All");
  const [permitStatus, setPermitStatus] = React.useState("All");
  const [dateRange, setDateRange] = React.useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>(() => createDefaultDateRange());

  const handleSearch = () => {
    onFilter({
      reservationNo,
      companyName,
      flightPurpose: flightPurpose,
      permitStatus,
      dateRange,
    });
  };

  const handleClear = () => {
    setReservationNo("");
    setCompanyName("");
    setFlightPurpose("All");
    setPermitStatus("All");
    setDateRange(createDefaultDateRange());
    onFilter({
      reservationNo: "",
      companyName: "",
      flightPurpose: "All",
      permitStatus: "All",
      dateRange: { from: undefined, to: undefined },
    });
  };

  const hasFilters =
    reservationNo ||
    companyName ||
    flightPurpose !== "All" ||
    permitStatus !== "All" ||
    dateRange.from ||
    dateRange.to;

  return (
    <Card>
      <CardContent className="p-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[140px] space-y-1">
              <Label
                htmlFor="reservationNo"
                className="text-[10px] font-medium text-muted-foreground"
              >
                Reservation No.
              </Label>
              <Input
                id="reservationNo"
                placeholder="RES-2024-001"
                value={reservationNo}
                onChange={(e) => setReservationNo(e.target.value)}
                className="h-8 text-sm"
              />
            </div>

            <div className="flex-1 min-w-[140px] space-y-1">
              <Label
                htmlFor="companyName"
                className="text-[10px] font-medium text-muted-foreground"
              >
                Company
              </Label>
              <Input
                id="companyName"
                placeholder="Company name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-8 text-sm"
              />
            </div>

            <div className="flex-1 min-w-[120px] space-y-1">
              <Label className="text-[10px] font-medium text-muted-foreground">
                Purpose
              </Label>
              <Select value={flightPurpose} onValueChange={setFlightPurpose}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {flightPurposes.map((purpose) => (
                    <SelectItem key={purpose} value={purpose}>
                      {purpose}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[120px] space-y-1">
              <Label className="text-[10px] font-medium text-muted-foreground">
                Status
              </Label>
              <Select value={permitStatus} onValueChange={setPermitStatus}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {permitStatuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 min-w-[200px] space-y-1">
              <Label className="text-[10px] font-medium text-muted-foreground">
                Flight Period
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-8 w-full justify-start text-left font-normal text-sm",
                      !dateRange.from && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {dateRange.from ? (
                      dateRange.to ? (
                        <>
                          {format(dateRange.from, "MM/dd")} ~{" "}
                          {format(dateRange.to, "MM/dd")}
                        </>
                      ) : (
                        format(dateRange.from, "MM/dd/yyyy")
                      )
                    ) : (
                      "Select period"
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange.from}
                    selected={dateRange}
                    onSelect={(range) =>
                      setDateRange({ from: range?.from, to: range?.to })
                    }
                    numberOfMonths={2}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-center gap-1.5">
              <Button onClick={handleSearch} size="sm" className="h-8 text-xs">
                <Search className="mr-1.5 h-3.5 w-3.5" />
                Search
              </Button>
              {hasFilters && (
                <Button
                  onClick={handleClear}
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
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
