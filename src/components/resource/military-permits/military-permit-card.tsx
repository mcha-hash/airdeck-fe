"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Shield, ArrowRight, Calendar, Building2, GitBranch } from "lucide-react";
import type { MilitaryPermit } from "@/services/military-permit";
import { useLanguage } from "@/components/layout/language-provider";
import { StatusBadge } from "@/components/common/status-badge";
import { MILITARY_PERMIT_STATUS } from "@/lib/status";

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
      <CardContent className="p-3 space-y-2">
        {/* 헤더 한 줄: Shield 아이콘 + permitNo + status 배지 */}
        <div className="flex items-center gap-2 min-w-0">
          <Shield className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-sm font-mono font-semibold truncate flex-1 min-w-0">
            {permit.permitNo ?? "-"}
          </span>
          <StatusBadge
            config={MILITARY_PERMIT_STATUS}
            value={(permit.status ?? "").toUpperCase()}
            className="h-5 px-1.5 font-normal shrink-0"
          />
        </div>

        {/* 메타 행: 모든 메타를 한 flex wrap 영역으로 통합 */}
        {(hasRoute || hasValidity || permit.issuingAuthority || waypointCount > 0) ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {hasRoute ? (
              <span className="flex items-center gap-1 min-w-0">
                <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate">
                  {permit.departureHeliportId ?? "—"}
                  {" → "}
                  {permit.arrivalHeliportId ?? "—"}
                </span>
              </span>
            ) : null}
            {hasValidity ? (
              <span className="flex items-center gap-1 min-w-0">
                <Calendar className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate">
                  {permit.validFrom ?? "—"}{" ~ "}{permit.validTo ?? "—"}
                </span>
              </span>
            ) : null}
            {permit.issuingAuthority ? (
              <span className="flex items-center gap-1 min-w-0">
                <Building2 className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{permit.issuingAuthority}</span>
              </span>
            ) : null}
            {waypointCount > 0 ? (
              <span className="flex items-center gap-1 min-w-0">
                <GitBranch className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono">
                  {t("resource.military-permits.military-permit-card.viaWaypointcount", { waypointCount })}
                </span>
              </span>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
