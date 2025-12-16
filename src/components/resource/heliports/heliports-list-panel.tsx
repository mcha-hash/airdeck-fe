"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, MapPin, LayoutList, TableOfContents } from "lucide-react";
import { HeliportsFilters } from "@/components/resource/heliports/heliports-filters";
import type { Heliport } from "@/types/mock-types";

interface HeliportsListPanelProps {
  heliports: Heliport[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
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
  viewMode,
  onViewModeChange,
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
          ) : viewMode === "card" ? (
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
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Code
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Name
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Location
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Type
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {heliports.map((heliport) => (
                      <tr
                        key={heliport.id}
                        className={`border-b border-border cursor-pointer transition-colors ${
                          selectedId === heliport.id
                            ? "bg-primary/10"
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => onSelect(heliport)}
                      >
                        <td className="px-3 py-2 whitespace-nowrap">
                          {heliport.code}
                        </td>
                        <td className="px-3 py-2 font-medium">
                          {heliport.name}
                        </td>
                        <td className="px-3 py-2">{heliport.location}</td>
                        <td className="px-3 py-2">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-0.5 ${
                              typeColors[heliport.type] || ""
                            }`}
                          >
                            {heliport.type}
                          </Badge>
                        </td>
                      </tr>
                    ))}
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
