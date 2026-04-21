"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Building2 } from "lucide-react";
import type { Company } from "@/services/company";
import { StatusBadge } from "@/components/common/status-badge";
import { COMPANY_STATUS } from "@/lib/status";

interface ClientCardProps {
  client: Company;
  isSelected: boolean;
  onSelect: (client: Company) => void;
}

export function ClientCard({ client, isSelected, onSelect }: ClientCardProps) {
  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/4" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(client)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              {client.companyName ?? "-"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {client.ceoName ?? "-"} · {client.businessNo ?? "-"}
            </p>
          </div>
          {client.status ? (
            <StatusBadge
              config={COMPANY_STATUS}
              value={(client.status ?? "").toUpperCase()}
            />
          ) : null}
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          {client.phone ?? client.contactPhone ?? "-"}
        </div>
      </CardContent>
    </Card>
  );
}
