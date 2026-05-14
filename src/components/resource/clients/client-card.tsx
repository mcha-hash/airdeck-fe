"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, User, Phone, Mail, MapPin, StickyNote } from "lucide-react";
import type { Company } from "@/services/company";
import { StatusBadge } from "@/components/common/status-badge";
import { COMPANY_STATUS } from "@/lib/status";

interface ClientCardProps {
  client: Company;
  isSelected: boolean;
  onSelect: (client: Company) => void;
}

export function ClientCard({ client, isSelected, onSelect }: ClientCardProps) {
  const phone = client.phone ?? client.contactPhone;
  const contact = client.contactPerson ?? client.ceoName;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(client)}
    >
      <CardContent className="p-3 space-y-2">
        {/* 헤더: Building2 + 회사명 + businessNo(인라인) + 배지들 */}
        <div className="flex items-center gap-2 min-w-0">
          <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-sm font-semibold truncate flex-1 min-w-0">
            {client.companyName ?? "-"}
          </span>
          {client.businessNo ? (
            <span className="text-xs font-mono text-muted-foreground shrink-0">
              {client.businessNo}
            </span>
          ) : null}
          <div className="flex items-center gap-1 shrink-0">
            {client.category ? (
              <Badge variant="outline" className="font-normal h-5 text-xs px-1.5">
                {client.category}
              </Badge>
            ) : null}
            {client.status ? (
              <StatusBadge
                config={COMPANY_STATUS}
                value={client.status.toUpperCase()}
              />
            ) : null}
          </div>
        </div>

        {/* 운영 정보 — 값 있는 항목만 아이콘 prefix 로 렌더 */}
        {(contact || phone || client.email || client.address) ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {contact ? (
              <span className="flex items-center gap-1 min-w-0">
                <User className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{contact}</span>
              </span>
            ) : null}
            {phone ? (
              <span className="flex items-center gap-1 min-w-0">
                <Phone className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate">{phone}</span>
              </span>
            ) : null}
            {client.email ? (
              <span className="flex items-center gap-1 min-w-0">
                <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{client.email}</span>
              </span>
            ) : null}
            {client.address ? (
              <span className="flex items-center gap-1 min-w-0">
                <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{client.address}</span>
              </span>
            ) : null}
          </div>
        ) : null}

        {/* 메모 */}
        {client.memo ? (
          <div className="flex items-center gap-1.5 min-w-0 mt-1.5">
            <StickyNote className="h-3 w-3 text-muted-foreground shrink-0" />
            <p className="text-xs text-muted-foreground truncate" title={client.memo}>
              {client.memo}
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
