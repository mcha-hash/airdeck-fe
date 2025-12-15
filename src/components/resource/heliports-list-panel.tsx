"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, MapPin } from "lucide-react";
import { HeliportsFilters } from "@/components/resource/heliports-filters";
import type { Heliport } from "@/types/mock-types";

interface HeliportsListPanelProps {
  heliports: Heliport[];
  selectedId: string | null;
  onFilter: (filters: any) => void;
  onSelect: (heliport: Heliport) => void;
  onCreate: () => void;
}

const typeColors: Record<string, string> = {
  heliport: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  hospital: "bg-red-500/10 text-red-600 border-red-500/20",
  private: "bg-green-500/10 text-green-600 border-green-500/20",
  offshore: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
};

export function HeliportsListPanel({
  heliports,
  selectedId,
  onFilter,
  onSelect,
  onCreate,
}: HeliportsListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <HeliportsFilters onFilter={onFilter} />
        {/* TODO: Create and add HeliportStatusCards component */}
        <div className="flex justify-end items-center gap-2">
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-2 h-4 w-4" />
            New Heliport
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {heliports.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <MapPin className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No heliports found</p>
              </div>
            </Card>
          ) : (
            heliports.map((heliport) => (
              <Card
                key={heliport.id}
                className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                  selectedId === heliport.id
                    ? "border-primary bg-primary/4"
                    : "hover:border-primary/50"
                }`}
                onClick={() => onSelect(heliport)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-foreground">
                        {heliport.name}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Code: {heliport.code}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs px-2 py-1 ${
                        typeColors[heliport.type] || ""
                      }`}
                    >
                      {heliport.type}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
                    <div className="flex items-center gap-2" title="Location">
                      <MapPin className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground">
                        {heliport.location}
                      </span>
                    </div>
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
