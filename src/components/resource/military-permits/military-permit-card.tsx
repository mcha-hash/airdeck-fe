"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";
import type { MilitaryPermit } from "@/services/military-permit";
import { useLanguage } from "@/components/layout/language-provider";

interface MilitaryPermitCardProps {
  permit: MilitaryPermit;
  isSelected: boolean;
  onSelect: (permit: MilitaryPermit) => void;
}

export function MilitaryPermitCard({
  permit,
  isSelected,
  onSelect,
}: MilitaryPermitCardProps) {
  const { t } = useLanguage();

  const hasRoute =
    Boolean(permit.departureHeliportId) || Boolean(permit.arrivalHeliportId);
  const hasValidity = Boolean(permit.validFrom) || Boolean(permit.validTo);
  const waypointCount = permit.waypointSequence?.length ?? 0;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(permit)}
    >
      <CardContent className="p-4 space-y-2">
        {/* 헤더: 아이콘 + permitNo + 상태 배지 */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2 leading-tight min-w-0">
            <Shield className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate font-mono">{permit.permitNo ?? "-"}</span>
          </h3>
          {permit.status ? (
            <Badge
              variant="outline"
              className="text-xs shrink-0 bg-muted/50 text-foreground border-border"
            >
              {permit.status}
            </Badge>
          ) : null}
        </div>

        {/* 노선 메타 라인 */}
        {hasRoute ? (
          <div className="text-xs text-muted-foreground pl-6 font-mono">
            <span className="text-foreground">
              {permit.departureHeliportId ?? "—"}
            </span>
            {" → "}
            <span className="text-foreground">
              {permit.arrivalHeliportId ?? "—"}
            </span>
          </div>
        ) : null}

        {/* 유효기간 메타 라인 */}
        {hasValidity ? (
          <div className="text-xs text-muted-foreground pl-6 font-mono">
            {t({ ko: "유효", en: "Valid" })}{" "}
            <span className="text-foreground">{permit.validFrom ?? "—"}</span>
            {" ~ "}
            <span className="text-foreground">{permit.validTo ?? "—"}</span>
          </div>
        ) : null}

        {/* 발급 부대 메타 라인 */}
        {permit.issuingAuthority ? (
          <div className="text-xs text-muted-foreground pl-6">
            {permit.issuingAuthority}
          </div>
        ) : null}

        {/* 경유 웨이포인트 카운트 */}
        {waypointCount > 0 ? (
          <div className="pl-6">
            <Badge
              variant="secondary"
              className="text-xs px-1.5 py-0"
            >
              {t({ ko: `경유 ${waypointCount}`, en: `Via ${waypointCount}` })}
            </Badge>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
