"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Plane,
  MapPin,
  CheckCircle,
  XCircle,
  Wrench,
  Ban,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { FleetFilters } from "@/components/resource/fleet/fleet-filters";
import type { Aircraft } from "@/types/mock-types";

interface FleetListPanelProps {
  aircrafts: Aircraft[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (aircraft: Aircraft) => void;
  onCreate: () => void;
}

const statusInfo: Record<
  Aircraft["status"],
  { color: string; icon: React.ElementType }
> = {
  available: {
    color: "bg-green-500/10 text-green-600 border-green-500/20",
    icon: CheckCircle,
  },
  "in-flight": {
    color: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    icon: Plane,
  },
  maintenance: {
    color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
    icon: Wrench,
  },
  grounded: {
    color: "bg-red-500/10 text-red-600 border-red-500/20",
    icon: Ban,
  },
};

export function FleetListPanel({
  aircrafts,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: FleetListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <FleetFilters onFilter={onFilter} />
        {/* TODO: Create and add FleetStatusCards component */}
        <div className="flex justify-end items-center gap-2">
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            <Button
              variant={viewMode === "card" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("card")}
            >
              <LayoutList className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2"
              onClick={() => onViewModeChange("grid")}
            >
              <TableOfContents className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Aircraft
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {aircrafts.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Plane className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No aircraft found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            aircrafts.map((aircraft) => {
              const StatusIcon = statusInfo[aircraft.status].icon;
              return (
                <Card
                  key={aircraft.id}
                  className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                    selectedId === aircraft.id
                      ? "border-primary bg-primary/4"
                      : "hover:border-primary/50"
                  }`}
                  onClick={() => onSelect(aircraft)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <h3 className="font-bold text-base text-foreground">
                          {aircraft.registrationMark}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {aircraft.model}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-xs px-2 py-1 flex items-center gap-1.5 ${
                          statusInfo[aircraft.status].color || ""
                        }`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {aircraft.status}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
                      <div
                        className="flex items-center gap-2"
                        title="Home Base"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        <span className="font-medium text-foreground">
                          {aircraft.homeBase}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Registration
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Model
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Home Base
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {aircrafts.map((aircraft) => {
                      const StatusIcon = statusInfo[aircraft.status].icon;
                      return (
                        <tr
                          key={aircraft.id}
                          className={`border-b border-border cursor-pointer transition-colors ${
                            selectedId === aircraft.id
                              ? "bg-primary/10"
                              : "hover:bg-muted/50"
                          }`}
                          onClick={() => onSelect(aircraft)}
                        >
                          <td className="px-3 py-2 font-medium">
                            {aircraft.registrationMark}
                          </td>
                          <td className="px-3 py-2">{aircraft.model}</td>
                          <td className="px-3 py-2">{aircraft.homeBase}</td>
                          <td className="px-3 py-2">
                            <Badge
                              variant="outline"
                              className={`text-xs px-2 py-0.5 flex items-center gap-1 ${
                                statusInfo[aircraft.status].color || ""
                              }`}
                            >
                              <StatusIcon className="h-3 w-3" />
                              {aircraft.status}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
