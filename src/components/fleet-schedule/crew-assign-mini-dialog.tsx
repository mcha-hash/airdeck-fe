"use client";

import * as React from "react";
import { Users, X, Wand2 } from "lucide-react";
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
  assignCrew,
  useAssignCrew,
  useRemoveCrew,
  formatLocalTime,
  scheduleKeys,
  type Schedule,
  type CrewAssignRequest,
} from "@/services/schedule";
import { useCrewList } from "@/services/crew";
import { useQueryClient } from "@tanstack/react-query";

// PIC/SIC 는 한 스케줄당 최대 1명만 배정. MECHANIC 은 다수 허용.
const SINGLETON_ROLES = new Set(["PIC", "SIC"]);

interface CrewAssignMiniDialogProps {
  schedule: Schedule | null;
  /** 같은 날짜·시간대 충돌 검사용 — Auto Assign 핸들러에서 사용. 미제공 시 충돌 검사 skip. */
  allSchedules?: Schedule[];
  onOpenChange: (open: boolean) => void;
}

// HH:mm 두 시각의 분 차이 — 자정 wrap 보정. invalid 면 null.
function toMinutes(hhmm: string | undefined | null): number | null {
  if (!hhmm) return null;
  const m = hhmm.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
}

/** 두 [s,e) 구간이 겹치는지 (반-개구간) — 자정 wrap 미고려 (운항 시간이 24h 미만 가정). */
function overlaps(s1: number, e1: number, s2: number, e2: number): boolean {
  return !(e1 <= s2 || s1 >= e2);
}

export function CrewAssignMiniDialog({
  schedule,
  allSchedules = [],
  onOpenChange,
}: CrewAssignMiniDialogProps) {
  const { t } = useLanguage();
  const open = schedule !== null;
  const scheduleId = schedule?.id ?? "";

  const qc = useQueryClient();
  const assignMutation = useAssignCrew(scheduleId);
  const removeMutation = useRemoveCrew(scheduleId);
  const { data: crewMaster = [] } = useCrewList({});
  // Auto Assign 진행 표시 (silent retry 동안 버튼 spinner)
  const [autoAssigning, setAutoAssigning] = React.useState(false);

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

  // ─── Auto Assign — v2 룰 ────────────────────────────────────────────────────
  // 필터: crewRole == role · status == ACTIVE · 같은 날짜·시간대 비충돌
  //       · licenseExpiry >= flightDate (만료 가드, 값 없으면 통과)
  //       · medicalExpiry >= flightDate (만료 가드, 값 없으면 통과)
  // 정렬: 최근 30일 비행시간 asc → 동률 시 employeeNo asc (FDP 부담 균등화 + deterministic fallback)
  // 매칭: 빈 자리만 채움 (PIC + SIC). 이미 배정된 role 은 건너뜀. 후보 부족 시 가능한 만큼만.
  const handleAutoAssign = async () => {
    if (!schedule || !scheduleId) return;
    const flightDate = schedule.flightDate;
    const myEtd = toMinutes(formatLocalTime(schedule.etd));
    const myEta = toMinutes(formatLocalTime(schedule.eta));

    // 결손 role 식별 (PIC/SIC 중 빈 자리)
    const targetRoles = (["PIC", "SIC"] as const).filter(
      (r) => !crews.some((c) => (c.role ?? "").toUpperCase() === r),
    );
    if (targetRoles.length === 0) {
      toast.info(
        t({
          ko: "PIC/SIC 가 모두 배정되어 있습니다.",
          en: "PIC and SIC are already assigned.",
        }),
      );
      return;
    }

    // 시간대 충돌 lookup — 같은 날짜의 다른 schedule 에 이미 PIC/SIC 로 배정된 employeeNo 집합
    const busyEmployeeNos = new Set<string>();
    if (flightDate && myEtd != null && myEta != null) {
      for (const other of allSchedules) {
        if (!other.id || other.id === scheduleId) continue;
        if (other.flightDate !== flightDate) continue;
        if ((other.status ?? "").toUpperCase() === "CANCELED") continue;
        const oEtd = toMinutes(formatLocalTime(other.etd));
        const oEta = toMinutes(formatLocalTime(other.eta));
        if (oEtd == null || oEta == null) continue;
        if (!overlaps(myEtd, myEta, oEtd, oEta)) continue;
        for (const c of other.crew ?? []) {
          const r = (c.role ?? "").toUpperCase();
          if ((r === "PIC" || r === "SIC") && c.crewId) {
            busyEmployeeNos.add(c.crewId);
          }
        }
      }
    }

    // 이미 이 schedule 에 다른 role 로 배정된 사람도 제외 (한 명이 PIC + SIC 동시 불가)
    const selfAssigned = new Set(
      crews.map((c) => c.crewId).filter((k): k is string => !!k),
    );

    // 만료일 가드 — flightDate 이상이면 유효. 값 없으면 가드 skip (BE 마이그레이션 중 데이터 부재 허용).
    // YYYY-MM-DD string lexicographic compare 로 충분 (Date 객체 변환 불요).
    const expiryOk = (expiry: string | undefined | null): boolean => {
      if (!expiry || !flightDate) return true;
      return expiry >= flightDate;
    };

    // 최근 30일 비행시간 계산 — flightDate 기준 [-30d, flightDate]. CANCELED 제외, 자정 wrap 보정.
    // 후보 필터 통과한 인원만 호출 (전체 crew 순회 비용 회피).
    const calcRecent30dHours = (employeeNo: string): number => {
      if (!flightDate) return 0;
      const ref = new Date(flightDate);
      if (Number.isNaN(ref.getTime())) return 0;
      const cutoff = new Date(ref);
      cutoff.setDate(ref.getDate() - 30);
      let mins = 0;
      for (const s of allSchedules) {
        if (!s.flightDate) continue;
        if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
        const d = new Date(s.flightDate);
        if (Number.isNaN(d.getTime())) continue;
        if (d < cutoff || d > ref) continue;
        if (!(s.crew ?? []).some((c) => c.crewId === employeeNo)) continue;
        const etdM = toMinutes(formatLocalTime(s.etd));
        const etaM = toMinutes(formatLocalTime(s.eta));
        if (etdM == null || etaM == null) continue;
        let diff = etaM - etdM;
        if (diff < 0) diff += 24 * 60;
        mins += diff;
      }
      return mins / 60;
    };

    // role 별 후보 전체 추출 + v2 정렬. silent retry 에서 사용할 sorted candidate list.
    const candidatesByRole: Record<"PIC" | "SIC", typeof crewMaster> = {
      PIC: [],
      SIC: [],
    };
    const hoursCache = new Map<string, number>();
    const recentHours = (empNo: string) => {
      const cached = hoursCache.get(empNo);
      if (cached != null) return cached;
      const h = calcRecent30dHours(empNo);
      hoursCache.set(empNo, h);
      return h;
    };
    for (const role of targetRoles) {
      const eligible = crewMaster.filter((c) => {
        if (!c.employeeNo) return false;
        if (selfAssigned.has(c.employeeNo)) return false;
        if ((c.status ?? "").toUpperCase() !== "ACTIVE") return false;
        if ((c.crewRole ?? "").toUpperCase() !== role) return false;
        if (!expiryOk(c.licenseExpiry)) return false;
        if (!expiryOk(c.medicalExpiry)) return false;
        // 시간대 충돌 후보는 정렬에서 뒤로 (가장 안 적합) — 완전 제외하지 않고 BE 가
        // 후보 부족 시 그래도 시도. 단 deterministic 우선순위는 비충돌 → 충돌 순.
        return true;
      });
      const sorted = [...eligible].sort((a, b) => {
        // 1순위: busy(시간대 충돌) 아닌 사람 우선
        const ba = busyEmployeeNos.has(a.employeeNo!) ? 1 : 0;
        const bb = busyEmployeeNos.has(b.employeeNo!) ? 1 : 0;
        if (ba !== bb) return ba - bb;
        // 2순위: 최근 30일 비행시간 적은 순 (FDP 분산)
        const ha = recentHours(a.employeeNo!);
        const hb = recentHours(b.employeeNo!);
        if (ha !== hb) return ha - hb;
        // 3순위: 사번 asc (deterministic fallback)
        return (a.employeeNo ?? "").localeCompare(b.employeeNo ?? "");
      });
      candidatesByRole[role] = sorted;
    }

    if (
      targetRoles.every((r) => candidatesByRole[r].length === 0)
    ) {
      toast.warning(
        t({
          ko: "배정 가능한 후보가 없습니다. (ACTIVE · 역할 매칭 · 면허/신검 유효)",
          en: "No eligible candidates (ACTIVE · role match · license/medical valid).",
        }),
      );
      return;
    }

    // ─── Silent retry — BE 가 거부 (예: 같은 날짜 1배정 룰) 하면 다음 후보로 자동 fallback ──
    // skipErrorToast=true 로 BE 메시지 toast 억제 + 정렬된 후보를 순차 시도. role 당 최대 MAX_TRY 명.
    // 마지막에 누가 배정됐는지 / 누가 실패했는지 summary 만 표시.
    const MAX_TRY_PER_ROLE = 10;
    setAutoAssigning(true);
    const picked: {
      crewId: string;
      role: "PIC" | "SIC";
      name: string;
      recentHours: number;
    }[] = [];
    const rejectedRoles: string[] = [];
    const usedThisRun = new Set<string>();
    try {
      for (const role of targetRoles) {
        const sorted = candidatesByRole[role].filter(
          (c) => c.employeeNo && !usedThisRun.has(c.employeeNo),
        );
        let assigned = false;
        for (const candidate of sorted.slice(0, MAX_TRY_PER_ROLE)) {
          const empNo = candidate.employeeNo!;
          try {
            await assignCrew(
              scheduleId,
              { crewId: empNo, role },
              { skipErrorToast: true },
            );
            picked.push({
              crewId: empNo,
              role,
              name: candidate.crewName ?? empNo,
              recentHours: recentHours(empNo),
            });
            usedThisRun.add(empNo);
            assigned = true;
            break;
          } catch (err) {
            // BE 거부 (같은 날짜 1배정 등). silent 로그 + 다음 후보 시도.
            console.warn(
              `[auto-assign] BE rejected ${role}=${empNo}, trying next`,
              err,
            );
            continue;
          }
        }
        if (!assigned) rejectedRoles.push(role);
      }
    } finally {
      setAutoAssigning(false);
      // mutation hook 우회로 직접 호출 — react-query cache 수동 invalidate.
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    }

    // 결과 요약 toast
    if (picked.length === 0) {
      toast.warning(
        t({
          ko: `자동 배정 실패 — 모든 후보가 BE 룰에 의해 거부되었습니다 (같은 날짜 중복 배정 등). 수동 배정으로 진행해 주세요.`,
          en: `Auto-assign failed — all candidates rejected by BE rules (e.g. same-day duplicate). Use manual assignment.`,
        }),
      );
      return;
    }
    const summary = picked
      .map((p) => `${p.role}=${p.name}(30d ${p.recentHours.toFixed(1)}h)`)
      .join(", ");
    if (rejectedRoles.length > 0) {
      toast.warning(
        t({
          ko: `자동 배정: ${summary} (${rejectedRoles.join("/")} 후보 모두 BE 거부 — 수동 확인 필요)`,
          en: `Auto-assigned: ${summary} (${rejectedRoles.join("/")} all rejected by BE — manual check needed)`,
        }),
      );
    } else {
      toast.success(
        t({
          ko: `자동 배정 완료: ${summary}`,
          en: `Auto-assigned: ${summary}`,
        }),
      );
    }
  };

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
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "현재 배정", en: "Assigned" })}
              </h3>
              <span className="text-xs font-mono text-muted-foreground">
                ({crews.length})
              </span>
            </div>
            {/* Auto Assign — PIC/SIC 빈 자리 자동 채움.
                룰: status=ACTIVE · crewRole 매칭 · 같은 날짜·시간대 비충돌. 정렬: employeeNo asc. */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={handleAutoAssign}
              disabled={autoAssigning || assignMutation.isPending}
              title={t({
                ko: "PIC/SIC 빈 자리를 자동으로 채웁니다. BE 가 거부하면 다음 후보로 자동 재시도 (ACTIVE · 면허·신검 유효 · 시간대 비충돌 우선 · 최근 30일 비행시간 적은 순)",
                en: "Auto-fill empty PIC/SIC with silent retry on BE rejection (ACTIVE · license/medical valid · prefer no time conflict · sorted by recent 30d hours asc)",
              })}
              data-testid="crew-auto-assign-button"
            >
              <Wand2
                className={cn(
                  "h-3.5 w-3.5",
                  autoAssigning && "animate-spin",
                )}
              />
              {autoAssigning
                ? t({ ko: "배정 중…", en: "Assigning…" })
                : t({ ko: "자동 배정", en: "Auto Assign" })}
            </Button>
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
