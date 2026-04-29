"use client";

import { useEffect, useState, useMemo } from "react";
import { useDailyFlightLogStore } from "@/store/use-daily-flight-log-store";
import { mockDailyFlightLogs } from "@/data/mock-daily-flight-log";
import { DailyFlightLogCard } from "./daily-flight-log-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { 
  LayoutList, 
  TableOfContents, 
  Plus,
  FileText 
} from "lucide-react";
import { DailyFlightLogFilters } from "./daily-flight-log-filters";
import type { FilterRecord } from "@/components/common/dynamic-filters";
import { DataTable, ColumnDef } from "@/components/common/data-table";
import { DailyFlightLog } from "@/types/documentation";
import { Card } from "@/components/ui/card";
import { isWithinInterval, parseISO } from "date-fns";
import { toast } from "sonner";
import { useLanguage } from "@/components/layout/language-provider";

const columns: ColumnDef<DailyFlightLog>[] = [
  {
    header: "Date",
    accessorKey: "date",
    cellClassName: "font-medium",
  },
  {
    header: "ID",
    accessorKey: "id",
    cellClassName: "text-xxs font-mono text-muted-foreground",
  },
  {
    header: "PIC",
    cell: (log) => log.flightCrews[0]?.pic || "-",
  },
  {
    header: "Modifier",
    accessorKey: "modifier",
  },
  {
    header: "Updated At",
    cell: (log) => new Date(log.updatedAt).toLocaleDateString(),
  }
];

export function DailyFlightLogListPanel() {
  const { t } = useLanguage();
  const { logs, setLogs, selectedLog, setSelectedLog } = useDailyFlightLogStore();
  const [viewMode, setViewMode] = useState<"card" | "grid">("card");
  const [filters, setFilters] = useState<FilterRecord>({});

  useEffect(() => {
    // Simulate API fetch
    setLogs(mockDailyFlightLogs);
  }, [setLogs]);

  const filteredLogs = useMemo(() => {
    const dateRange = filters.dateRange;
    const isDateRangeObj = (v: unknown): v is { from?: Date; to?: Date } =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const drFrom = isDateRangeObj(dateRange) ? dateRange.from : undefined;
    const drTo = isDateRangeObj(dateRange) ? dateRange.to : undefined;
    const crewSearch = typeof filters.crew === "string" ? filters.crew : undefined;
    const routeSearch = typeof filters.route === "string" ? filters.route : undefined;
    const modifierSearch = typeof filters.modifier === "string" ? filters.modifier : undefined;

    return logs.filter((log) => {
      // Date Range Filter
      if (drFrom || drTo) {
        const logDate = parseISO(log.date);
        const from = drFrom;
        const to = drTo || from; // If only from is selected

        if (from && to) {
          if (!isWithinInterval(logDate, { start: from, end: to })) {
            return false;
          }
        }
      }

      // Crew Filter (Search in all routes)
      if (crewSearch) {
        const search = crewSearch.toLowerCase();
        const hasCrew = log.flightCrews.some(
          (c) =>
            c.pic.toLowerCase().includes(search) ||
            c.sic.toLowerCase().includes(search)
        );
        if (!hasCrew) return false;
      }

      // Route Filter
      if (routeSearch) {
        const search = routeSearch.toLowerCase();
        const hasRoute = log.flightCrews.some((c) =>
          c.route.toLowerCase().includes(search)
        );
        if (!hasRoute) return false;
      }

      // Modifier Filter
      if (modifierSearch) {
        const search = modifierSearch.toLowerCase();
        if (!log.modifier.toLowerCase().includes(search)) return false;
      }

      return true;
    });
  }, [logs, filters]);

  const handleCreate = () => {
    const newLog: DailyFlightLog = {
      id: `LOG-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      modifier: "Current User",
      morningDuty: "",
      dayDuty: "",
      eveningDuty: "",
      nightDuty: "",
      flightCrews: [],
      performance: {
        regularRoutes: "",
        specialNotes: "",
        trainingAndEvaluation: ""
      },
      weather: {
        departure: "",
        destination: "",
        route: ""
      },
      notams: ""
    };
    
    setLogs([newLog, ...logs]);
    setSelectedLog(newLog);
    toast.success(t({ ko: "새로운 일일 운항 일지가 생성되었습니다.", en: "New daily flight log created." }));
  };

  return (
    <div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
      <div className="flex-none space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">{t({ ko: "일간 비행 일지", en: "Daily Flight Log" })}</h2>
        </div>
        
        <DailyFlightLogFilters onFilter={setFilters} />

        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => setViewMode("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" onClick={handleCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Log
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-1">
        <div className="space-y-3 pb-4">
          {filteredLogs.length === 0 ? (
            <Card className="p-8 bg-background/50">
              <div className="text-center text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">No flight logs found</p>
                <p className="text-xs">Try adjusting your filters</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
              {filteredLogs.map((log) => (
                <DailyFlightLogCard
                  key={log.id}
                  log={log}
                  isSelected={selectedLog?.id === log.id}
                  onClick={() => setSelectedLog(log)}
                />
              ))}
            </div>
          ) : (
            <div className="bg-background rounded-lg">
              <DataTable
                data={filteredLogs}
                columns={columns}
                selectedId={selectedLog?.id || null}
                onRowClick={setSelectedLog}
              />
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
