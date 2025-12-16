"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus,
  Building2,
  User,
  Phone,
  LayoutList,
  TableOfContents,
} from "lucide-react";
import { ClientsFilters } from "@/components/resource/clients/clients-filters";
import type { Client } from "@/types/mock-types";

interface ClientsListPanelProps {
  clients: Client[];
  selectedId: string | null;
  viewMode: "card" | "grid";
  onViewModeChange: (mode: "card" | "grid") => void;
  onFilter: (filters: any) => void;
  onSelect: (client: Client) => void;
  onCreate: () => void;
}

const statusColors: Record<string, string> = {
  active: "bg-green-500/10 text-green-600 border-green-500/20",
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  expired: "bg-red-500/10 text-red-600 border-red-500/20",
};

export function ClientsListPanel({
  clients,
  selectedId,
  viewMode,
  onViewModeChange,
  onFilter,
  onSelect,
  onCreate,
}: ClientsListPanelProps) {
  return (
    <div className="h-full min-h-0 flex flex-col p-4 pl-0 gap-4 overflow-hidden">
      <div className="flex-none space-y-4">
        <ClientsFilters onFilter={onFilter} />
        {/* TODO: Create and add ClientStatusCards component */}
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
            New Client
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0 pr-4">
        <div className="space-y-2 pb-0">
          {clients.length === 0 ? (
            <Card className="p-8">
              <div className="text-center text-muted-foreground">
                <Building2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No clients found</p>
              </div>
            </Card>
          ) : viewMode === "card" ? (
            clients.map((client) => (
              <Card
                key={client.id}
                className={`py-0 cursor-pointer transition-all hover:shadow-md group ${
                  selectedId === client.id
                    ? "border-primary bg-primary/4"
                    : "hover:border-primary/50"
                }`}
                onClick={() => onSelect(client)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <h3 className="font-bold text-base text-foreground">
                        {client.companyName}
                      </h3>
                      <div className="text-sm text-muted-foreground flex items-center gap-2">
                        <User className="h-3.5 w-3.5" />
                        {client.contactPerson}
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-xs px-2 py-1 ${
                        statusColors[client.contractStatus] || ""
                      }`}
                    >
                      {client.contractStatus}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-start text-xs text-muted-foreground">
                    <div
                      className="flex items-center gap-2"
                      title="Contact Phone"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground">
                        {client.contactPhone}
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
                        Company Name
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Contact Person
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Contact Phone
                      </th>
                      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.map((client) => (
                      <tr
                        key={client.id}
                        className={`border-b border-border cursor-pointer transition-colors ${
                          selectedId === client.id
                            ? "bg-primary/10"
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => onSelect(client)}
                      >
                        <td className="px-3 py-2 font-medium">
                          {client.companyName}
                        </td>
                        <td className="px-3 py-2">{client.contactPerson}</td>
                        <td className="px-3 py-2">{client.contactPhone}</td>
                        <td className="px-3 py-2">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-0.5 ${
                              statusColors[client.contractStatus] || ""
                            }`}
                          >
                            {client.contractStatus}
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
