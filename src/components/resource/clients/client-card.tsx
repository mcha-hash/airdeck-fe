"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Building2 } from "lucide-react";
import type { Company } from "@/services/company";
import { StatusBadge } from "@/components/common/status-badge";
import { COMPANY_STATUS } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

interface ClientCardProps {
  client: Company;
  isSelected: boolean;
  onSelect: (client: Company) => void;
}

/** 4분할 셀 — 라벨(작게) + 값. 값 비어있으면 "-" 로 자리 유지. */
function Cell({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground leading-none">
        {label}
      </p>
      <p
        className={`text-xs font-medium truncate ${
          mono ? "font-mono" : ""
        } ${value ? "text-foreground" : "text-muted-foreground/60"}`}
        title={typeof value === "string" ? value : undefined}
      >
        {value || "-"}
      </p>
    </div>
  );
}

export function ClientCard({ client, isSelected, onSelect }: ClientCardProps) {
  const { t } = useLanguage();
  const phone = client.phone ?? client.contactPhone;
  const contact = client.contactPerson ?? client.ceoName;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(client)}
    >
      <CardContent className="p-4 space-y-3">
        {/* 헤더: 회사명 + 사업자번호(우측) + 상태 배지 */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2 leading-tight min-w-0">
            <Building2 className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate">{client.companyName ?? "-"}</span>
            {client.businessNo ? (
              <span className="text-xs font-mono font-normal text-muted-foreground truncate">
                {client.businessNo}
              </span>
            ) : null}
          </h3>
          {client.status ? (
            <StatusBadge
              config={COMPANY_STATUS}
              value={client.status.toUpperCase()}
            />
          ) : null}
        </div>

        {/* 핵심 운영 정보 — 4분할 가로 배치 */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-2">
          <Cell label={t({ ko: "담당자", en: "Contact" })} value={contact ?? ""} />
          <Cell label={t({ ko: "전화", en: "Phone" })} value={phone ?? ""} mono />
          <Cell label={t({ ko: "이메일", en: "Email" })} value={client.email ?? ""} />
          <Cell label={t({ ko: "주소", en: "Address" })} value={client.address ?? ""} />
        </div>
      </CardContent>
    </Card>
  );
}
