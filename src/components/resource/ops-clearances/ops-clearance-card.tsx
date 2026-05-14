"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stamp, Plane, Calendar, UserCheck } from "lucide-react";
import type { OpsClearance } from "@/services/ops-clearance";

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
  const hasValidity = Boolean(clearance.validFrom) || Boolean(clearance.validTo);
  const displaySchedule = scheduleLabel ?? clearance.scheduleId;

  return (
    <Card
      className={`py-0 cursor-pointer transition-all hover:shadow-md ${
        isSelected ? "border-primary bg-primary/5 shadow-md" : "hover:border-primary/50"
      }`}
      onClick={() => onSelect(clearance)}
    >
      <CardContent className="p-3 space-y-2">
        {/* 헤더 한 줄: Stamp 아이콘 + clearanceNo + status 배지 */}
        <div className="flex items-center gap-2 min-w-0">
          <Stamp className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="text-sm font-mono font-semibold truncate flex-1 min-w-0">
            {clearance.clearanceNo ?? "-"}
          </span>
          {clearance.status ? (
            <Badge
              variant="outline"
              className="h-5 text-xs px-1.5 font-normal shrink-0 bg-muted/50 text-foreground border-border"
            >
              {clearance.status}
            </Badge>
          ) : null}
        </div>

        {/* 메타 행: 아이콘 prefix, 값 있는 항목만 렌더 */}
        {(displaySchedule || hasValidity || clearance.approver) ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {displaySchedule ? (
              <span className="flex items-center gap-1 min-w-0">
                <Plane className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate">{displaySchedule}</span>
              </span>
            ) : null}
            {hasValidity ? (
              <span className="flex items-center gap-1 min-w-0">
                <Calendar className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs font-mono truncate">
                  {clearance.validFrom ?? "—"}{" ~ "}{clearance.validTo ?? "—"}
                </span>
              </span>
            ) : null}
            {clearance.approver ? (
              <span className="flex items-center gap-1 min-w-0">
                <UserCheck className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="text-xs truncate">{clearance.approver}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
