"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, User, Users, Building2 } from "lucide-react";
import { PassengersFilters } from "@/components/resource/passengers-filters";
import type { Passenger } from "@/types/mock-types";

interface PassengersListPanelProps {
  passengers: Passenger[];
  selectedId: string | null;
  onFilter: (filters: any) => void;
  onSelect: (passenger: Passenger) => void;
  onCreate: () => void;
}

const groupColors: Record<string, string> = {
  internal: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  external: "bg-green-500/10 text-green-600 border-green-500/20",
};

export function PassengersListPanel({
  passengers,
  selectedId,
  onFilter,
  onSelect,
  onCreate,
}: PassengersListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <PassengersFilters onFilter={onFilter} />
        {/* TODO: Create and add PassengerStatusCards component if needed */}
        <div className="flex justify-end items-center gap-2">
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Passenger
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {passengers.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No passengers found</p>
              </div>
            </Card>
          ) : (
            passengers.map((passenger) => (
              <Card
                key={passenger.id}
                className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                  selectedId === passenger.id
                    ? "border-primary bg-primary/4"
                    : "hover:border-primary/50"
                }`}
                onClick={() => onSelect(passenger)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-foreground">
                        {passenger.name}
                      </h3>
                      <div className="text-sm text-muted-foreground flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5" />
                        {passenger.company}
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs px-2 py-1 ${
                        groupColors[passenger.group] || ""
                      }`}
                    >
                      {passenger.group}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
                    <p>DOB: {passenger.dob}</p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
