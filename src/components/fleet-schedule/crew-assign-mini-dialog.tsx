"use client";

import * as React from "react";
import { Users, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CrewCombobox } from "@/components/common/domain-comboboxes";
import { CREW_ROLE, statusLabel } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";
import {
  useAssignCrew,
  useRemoveCrew,
  type Schedule,
  type CrewAssignRequest,
} from "@/services/schedule";
import { useCrewList } from "@/services/crew";

// PIC/SIC 는 한 스케줄당 최대 1명만 배정. MECHANIC 은 다수 허용.
const SINGLETON_ROLES = new Set(["PIC", "SIC"]);

interface CrewAssignMiniDialogProps {
  schedule: Schedule | null;
  onOpenChange: (open: boolean) => void;
}

export function CrewAssignMiniDialog({
  schedule,
  onOpenChange,
}: CrewAssignMiniDialogProps) {
  const { t } = useLanguage();
  const open = schedule !== null;
  const scheduleId = schedule?.id ?? "";

  const assignMutation = useAssignCrew(scheduleId);
  const removeMutation = useRemoveCrew(scheduleId);
  const { data: crewMaster = [] } = useCrewList({});

  // schedule.crew 사용 — invalidate 후 list 가 재fetch 되어 최신 반영
  const crews = schedule?.crew ?? [];

  const [role, setRole] = React.useState<string>("PIC");
  const [crewId, setCrewId] = React.useState<string>("");

  // schedule 변경 시 (Dialog 재오픈) 결손 role 자동 선택 + 입력 reset
  React.useEffect(() => {
    if (!open) return;
    const currentCrews = schedule?.crew ?? [];
    const nextRole = !currentCrews.some(
      (c) => (c.role ?? "").toUpperCase() === "PIC",
    )
      ? "PIC"
      : !currentCrews.some((c) => (c.role ?? "").toUpperCase() === "SIC")
        ? "SIC"
        : "MECHANIC";
    setRole(nextRole);
    setCrewId("");
  }, [schedule, open]);

  // 사번 → 크루 마스터 lookup
  const crewByEmployeeNo = new Map<string, { crewName?: string }>();
  for (const c of crewMaster) {
    if (c.employeeNo) crewByEmployeeNo.set(c.employeeNo, { crewName: c.crewName });
  }

  const assignedKeys = crews
    .map((c) => c.crewId)
    .filter((k): k is string => typeof k === "string" && k.length > 0);

  // 현재 role 이 singleton 인데 이미 차있으면 disable
  const currentRoleTaken =
    SINGLETON_ROLES.has(role) &&
    crews.some((c) => (c.role ?? "").toUpperCase() === role);

  const handleAdd = async () => {
    if (!crewId || !role) {
      toast.error(
        t({
          ko: "역할과 승무원을 선택해주세요.",
          en: "Please select role and crew.",
        }),
      );
      return;
    }
    if (currentRoleTaken) {
      toast.error(
        t({
          ko: `${role} 는 이미 배정되어 있습니다.`,
          en: `${role} is already assigned.`,
        }),
      );
      return;
    }
    const body: CrewAssignRequest = { crewId, role };
    try {
      await assignMutation.mutateAsync(body);
      toast.success(
        t({ ko: "승무원이 배정되었습니다.", en: "Crew assigned." }),
      );
      setCrewId("");
    } catch (err) {
      console.error("[crew-assign-mini] failed", err);
    }
  };

  const handleRemove = async (targetCrewId: string) => {
    try {
      await removeMutation.mutateAsync(targetCrewId);
      toast.success(
        t({ ko: "승무원이 해제되었습니다.", en: "Crew unassigned." }),
      );
    } catch (err) {
      console.error("[crew-remove-mini] failed", err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader className="pb-1">
          <DialogTitle className="text-base font-semibold">
            {t({ ko: "승무원 배정", en: "Crew Assignment" })}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            <span className="font-mono font-medium text-foreground">
              {schedule?.scheduleNo ?? "-"}
            </span>
            {schedule?.departureHeliportId && schedule?.arrivalHeliportId && (
              <span className="font-mono ml-1.5">
                · {schedule.departureHeliportId} → {schedule.arrivalHeliportId}
              </span>
            )}
            {schedule?.flightDate && (
              <span className="ml-1.5">· {schedule.flightDate}</span>
            )}
          </DialogDescription>
        </DialogHeader>

        {/* 현재 배정 리스트 */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5">
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {t({ ko: "현재 배정", en: "Assigned" })}
            </h3>
            <span className="text-xs font-mono text-muted-foreground">
              ({crews.length})
            </span>
          </div>
          {crews.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-5 text-center text-muted-foreground">
              <Users className="h-8 w-8 opacity-20" />
              <p className="text-xs">
                {t({ ko: "배정된 승무원 없음", en: "No crew assigned" })}
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {crews.map((c, idx) => {
                const cid = c.crewId ?? `__idx_${idx}`;
                const r = (c.role ?? "").toUpperCase();
                const roleConfig = CREW_ROLE[r];
                const master = c.crewId
                  ? crewByEmployeeNo.get(c.crewId)
                  : undefined;
                return (
                  <li
                    key={cid}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs h-5 px-1.5 font-semibold uppercase shrink-0",
                        roleConfig?.color,
                      )}
                    >
                      {r || "—"}
                    </Badge>
                    <span className="text-sm font-medium flex-1 min-w-0 truncate">
                      {master?.crewName ?? (
                        <span className="font-mono font-normal text-muted-foreground">
                          {c.crewId ?? "—"}
                        </span>
                      )}
                    </span>
                    {c.crewId && (
                      <span className="text-xs text-muted-foreground font-mono shrink-0">
                        {c.crewId}
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={() => c.crewId && handleRemove(c.crewId)}
                      disabled={
                        !c.crewId ||
                        (removeMutation.isPending &&
                          removeMutation.variables === c.crewId)
                      }
                      aria-label={t({ ko: "해제", en: "Remove" })}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Separator className="my-1" />

        {/* 추가 폼 */}
        <section className="space-y-3">
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            {t({ ko: "승무원 추가", en: "Add Crew" })}
          </h3>
          <div className="flex flex-col gap-2">
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(CREW_ROLE).map((k) => (
                  <SelectItem key={k} value={k}>
                    {statusLabel(t, CREW_ROLE[k].label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <CrewCombobox
              value={crewId}
              onChange={(v) => setCrewId(v ?? "")}
              roleFilter={role}
              excludeEmployeeNos={assignedKeys}
              className="h-9"
              placeholder={t({ ko: "승무원 검색", en: "Search crew" })}
            />
          </div>
          <Button
            onClick={handleAdd}
            disabled={!crewId || currentRoleTaken || assignMutation.isPending}
            className="w-full"
          >
            {currentRoleTaken
              ? t({
                  ko: `${role} 는 이미 배정됨`,
                  en: `${role} already assigned`,
                })
              : t({ ko: "추가", en: "Add" })}
          </Button>
        </section>

        <DialogFooter className="mt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t({ ko: "닫기", en: "Close" })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
