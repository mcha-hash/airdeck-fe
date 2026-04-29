"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stamp } from "lucide-react";
import type { OpsClearance } from "@/services/ops-clearance";
import { useLanguage } from "@/components/layout/language-provider";

interface OpsClearanceCardProps {
  clearance: OpsClearance;
  scheduleLabel: string | undefined;
  isSelected: boolean;
  onSelect: (clearance: OpsClearance) => void;
}

export function OpsClearanceCard({
  clearance,
  scheduleLabel,
  isSelected,
  onSelect,
}: OpsClearanceCardProps) {
  const { t } = useLanguage();

  const hasValidity = Boolean(clearance.validFrom) || Boolean(clearance.validTo);
  const displaySchedule = scheduleLabel ?? clearance.scheduleId;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(clearance)}
    >
      <CardContent className="p-4 space-y-2">
        {/* 헤더: 아이콘 + clearanceNo + 상태 배지 */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-base flex items-center gap-2 leading-tight min-w-0">
            <Stamp className="h-4 w-4 text-primary shrink-0" />
            <span className="truncate font-mono">{clearance.clearanceNo ?? "-"}</span>
          </h3>
          {clearance.status ? (
            <Badge
              variant="outline"
              className="text-xs shrink-0 bg-muted/50 text-foreground border-border"
            >
              {clearance.status}
            </Badge>
          ) : null}
        </div>

        {/* 스케줄 메타 라인 */}
        {displaySchedule ? (
          <div className="text-xs text-muted-foreground pl-6 font-mono truncate">
            <span className="text-foreground">{displaySchedule}</span>
          </div>
        ) : null}

        {/* 유효기간 메타 라인 */}
        {hasValidity ? (
          <div className="text-xs text-muted-foreground pl-6 font-mono">
            {t({ ko: "유효", en: "Valid" })}{" "}
            <span className="text-foreground">{clearance.validFrom ?? "—"}</span>
            {" ~ "}
            <span className="text-foreground">{clearance.validTo ?? "—"}</span>
          </div>
        ) : null}

        {/* 승인자 메타 라인 */}
        {clearance.approver ? (
          <div className="text-xs text-muted-foreground pl-6">
            {clearance.approver}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
