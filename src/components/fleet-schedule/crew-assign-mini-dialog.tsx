"use client";

import * as React from "react";
import { Users, X, Wand2, Sparkles, Link2 } from "lucide-react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { CrewCombobox } from "@/components/common/domain-comboboxes";
import {
  MISSION_TYPE,
  getStatusConfig,
  statusLabel,
} from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";
import { cn } from "@/lib/utils";
import {
  assignCrew,
  removeCrew,
  useAssignCrew,
  useRemoveCrew,
  scheduleKeys,
  type Schedule,
  type CrewAssignRequest,
} from "@/services/schedule";
import { useCrewList } from "@/services/crew";
import { collectTripLegs, filterLegsWithoutCrew } from "@/lib/trip-legs";
import { fillsSecondSeat } from "@/lib/crew-seat";
import {
  computeCandidatesByRole,
  autoAssignSeats,
  SINGLETON_MISSIONS,
  type CandidateInfo,
  type PickedCrew,
} from "@/lib/crew-candidates";
import { CrewRecommendPanel } from "@/components/common/crew-recommend-panel";
import { useQueryClient } from "@tanstack/react-query";

interface CrewAssignMiniDialogProps {
  schedule: Schedule | null;
  /** 같은 날짜·시간대 충돌 검사용 — Auto Assign 핸들러에서 사용. 미제공 시 충돌 검사 skip. */
  allSchedules?: Schedule[];
  /** 담당기종 매칭 advisory 배지용. 미제공 시 기종 배지 생략. */
  aircraftType?: string;
  onOpenChange: (open: boolean) => void;
}

export function CrewAssignMiniDialog({
  schedule,
  allSchedules = [],
  // aircraftType prop은 외부 시그니처 유지 목적으로 선언되어 있으나 현재 UI에서 미사용.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  aircraftType: _aircraftType,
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
  // 추천 패널 토글 — 기본 닫힘
  const [showRecommend, setShowRecommend] = React.useState(false);
  // 추천 패널 — 선택된 mission(좌석) + 단일 선택 employeeNo
  const [recommendMission, setRecommendMission] = React.useState<string>("C");
  const [selectedRecommend, setSelectedRecommend] = React.useState<string>("");
  // 선택 확정 진행 표시
  const [confirmingRecommend, setConfirmingRecommend] = React.useState(false);

  // schedule.crew 사용 — invalidate 후 list 가 재fetch 되어 최신 반영
  const crews = schedule?.crew ?? [];

  // 연결편(멀티레그) 레그 — BE 정본 tripId 기준(스케줄 상세 승무원 탭과 동일 기준).
  // 배정/해제/자동배정/추천확정을 전 레그에 전파한다(배지는 timeline 이 대표 편 1개로 통합).
  // 표시(현재 배정)는 대표(열린) 편 기준 — 이 흐름에서 배정은 항상 전 레그 동기화되므로 정합.
  const chainLegs: Schedule[] = open ? collectTripLegs(allSchedules, schedule) : [];
  const chainIds = chainLegs
    .map((l) => l.id)
    .filter((id): id is string => !!id);
  const isChain = chainIds.length > 1;

  // 체인(또는 단일) 대상 편들의 crew/detail 캐시 + lists 무효화.
  const invalidateChain = () => {
    const ids = isChain ? chainIds : scheduleId ? [scheduleId] : [];
    for (const id of ids) {
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
    }
    qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
  };

  // 수동 추가 폼 — mission(좌석) 기반. role 은 선택된 승무원 crewRole 로 자동 전송.
  const [mission, setMission] = React.useState<string>("C");
  const [crewId, setCrewId] = React.useState<string>("");

  // schedule 변경 시 (Dialog 재오픈) 결손 좌석(mission) 자동 선택 + 입력 reset + 추천 패널 닫기
  React.useEffect(() => {
    if (!open) return;
    const currentCrews = schedule?.crew ?? [];
    const nextMission = !currentCrews.some(
      (c) => (c.mission ?? "").toUpperCase() === "C",
    )
      ? "C"
      : !currentCrews.some((c) => fillsSecondSeat(c.mission))
        ? "F"
        : "C";
    setMission(nextMission);
    setCrewId("");
    setShowRecommend(false);
    setRecommendMission(nextMission);
    setSelectedRecommend("");
  }, [schedule, open]);

  // 사번 → 크루 마스터 lookup
  const crewByEmployeeNo = new Map<
    string,
    { crewName?: string; crewRole?: string }
  >();
  for (const c of crewMaster) {
    if (c.employeeNo)
      crewByEmployeeNo.set(c.employeeNo, {
        crewName: c.crewName,
        crewRole: c.crewRole,
      });
  }

  const assignedKeys = crews
    .map((c) => c.crewId)
    .filter((k): k is string => typeof k === "string" && k.length > 0);

  // 수동 추가 콤보박스용 — 이미 배정된 crew 와 동승금지(hatecrew) 충돌하는 사번(양방향).
  // 제외하지 않고 경고 배지로 표시(선택 시 BE 409 가 최종 차단).
  const assignedKeySet = new Set(assignedKeys);
  const assignedHatecrewUnionAdd = new Set<string>();
  for (const c of crewMaster) {
    if (c.employeeNo && assignedKeySet.has(c.employeeNo)) {
      for (const hc of c.hatecrew ?? []) assignedHatecrewUnionAdd.add(hc);
    }
  }
  const hatecrewWarnKeys = crewMaster
    .filter(
      (c) =>
        c.employeeNo &&
        !assignedKeySet.has(c.employeeNo) &&
        ((c.hatecrew ?? []).some((hc) => assignedKeySet.has(hc)) ||
          assignedHatecrewUnionAdd.has(c.employeeNo)),
    )
    .map((c) => c.employeeNo!);

  // 현재 좌석(mission)이 singleton(C/F)인데 이미 차있으면 disable
  const currentMissionTaken =
    SINGLETON_MISSIONS.has(mission) &&
    crews.some((c) => (c.mission ?? "").toUpperCase() === mission);

  // legId → 표시 라벨(구간 순번+경로) — 부분 실패 토스트가 어느 구간인지 보여주는 용도.
  const legLabel = (legId: string): string => {
    const leg = chainLegs.find((l) => l.id === legId);
    return leg
      ? `${leg.legSequence ?? "?"}(${leg.departureHeliportId ?? "?"}→${leg.arrivalHeliportId ?? "?"})`
      : legId;
  };

  // 추천 패널용 후보 계산 (showRecommend 일 때만 유효하게 사용)
  const recommendCandidates: Record<string, CandidateInfo[]> =
    showRecommend && schedule
      ? computeCandidatesByRole({
          crewMaster,
          crews,
          allSchedules,
          schedule,
          targetRoles: [recommendMission],
          tripLegs: isChain ? chainLegs : undefined,
        })
      : {};

  // ─── Auto Assign — v2 룰 ────────────────────────────────────────────────────
  const handleAutoAssign = async () => {
    if (!schedule || !scheduleId) return;

    // 결손 판정 범위 — 연결편이면 전 레그, 아니면 현재 편만. 현재 편은 최신 crews prop 을,
    // 나머지 레그는 chainLegs 조회 결과의 crew 를 본다.
    const effectiveLegs = isChain ? chainLegs : [schedule];
    const legCrew = (leg: Schedule) =>
      leg.id === scheduleId ? crews : (leg.crew ?? []);
    // 부기장(F) 좌석은 교관·심사관·학생 임무가 앉아 있어도 채워진 것으로 본다(훈련·검정비행).
    const seatFilled = (c: { mission?: string | null }, m: "C" | "F") =>
      m === "F"
        ? fillsSecondSeat(c.mission)
        : (c.mission ?? "").toUpperCase() === m;
    const missingLegIdsByMission: Record<string, string[]> = {};
    for (const m of ["C", "F"] as const) {
      missingLegIdsByMission[m] = effectiveLegs
        .filter((l) => l.id && !legCrew(l).some((c) => seatFilled(c, m)))
        .map((l) => l.id as string);
    }
    const targetRoles = (["C", "F"] as const).filter(
      (r) => missingLegIdsByMission[r].length > 0,
    );
    if (targetRoles.length === 0) {
      toast.info(
        t("fleet-schedule.crew-assign-mini-dialog.captainCAndFirst"),
      );
      return;
    }

    // 공유 헬퍼로 후보 계산 — 연결편이면 trip 전체 구간 기준 가용성.
    const candidatesByRole = computeCandidatesByRole({
      crewMaster,
      crews,
      allSchedules,
      schedule,
      targetRoles,
      tripLegs: isChain ? chainLegs : undefined,
    });

    if (targetRoles.every((r) => candidatesByRole[r].length === 0)) {
      toast.warning(
        t("fleet-schedule.crew-assign-mini-dialog.noEligibleCandidatesActive"),
      );
      return;
    }

    // ─── Silent retry — BE 가 거부하면 다음 후보로 자동 fallback (공용 규칙) ──
    setAutoAssigning(true);
    let picked: PickedCrew[] = [];
    let rejectedRoles: string[] = [];
    // 좌석별 실제로 채운 구간 수 — 완료 토스트에 노출.
    const filledLegCountBySeat: Record<string, number> = {};
    try {
      const outcome = await autoAssignSeats({
        candidatesByMission: candidatesByRole,
        crewMaster,
        targetMissions: [...targetRoles],
        // BE 검증(1차 배정)은 그 좌석의 첫 결손 레그로 보낸다 — 이미 채워진 레그로 보내면
        // 항상 거부돼 후보가 남아 있어도 실패로 처리되는 게 이번 수정의 핵심 버그였다.
        assign: (body) => {
          const primaryLegId = missingLegIdsByMission[body.mission]?.[0] ?? scheduleId;
          return assignCrew(primaryLegId, body, { skipErrorToast: true });
        },
      });
      picked = outcome.picked;
      rejectedRoles = outcome.rejectedMissions;
      for (const p of picked) {
        const missingIds = missingLegIdsByMission[p.seat] ?? [];
        filledLegCountBySeat[p.seat] = missingIds.length > 0 ? 1 : 0;
        const restIds = missingIds.slice(1);
        if (restIds.length > 0) {
          const results = await Promise.allSettled(
            restIds.map((id) =>
              assignCrew(
                id,
                { crewId: p.crewId, role: p.role, mission: p.seat },
                { skipErrorToast: true },
              ),
            ),
          );
          filledLegCountBySeat[p.seat] +=
            results.filter((r) => r.status === "fulfilled").length;
        }
      }
    } finally {
      setAutoAssigning(false);
      // mutation hook 우회로 직접 호출 — react-query cache 수동 invalidate.
      invalidateChain();
    }

    // 결과 요약 toast
    if (picked.length === 0) {
      toast.warning(
        t("fleet-schedule.crew-assign-mini-dialog.autoAssignFailedAll"),
      );
      return;
    }
    const summary = picked
      .map((p) =>
        t("fleet-schedule.crew-assign-mini-dialog.pickSummary", {
          seat: p.seat,
          name: p.name,
          legs: filledLegCountBySeat[p.seat] ?? 1,
          hours: p.recentHours.toFixed(1),
        }),
      )
      .join(", ");
    if (rejectedRoles.length > 0) {
      toast.warning(
        t("fleet-schedule.crew-assign-mini-dialog.autoAssignedSummaryenP", { summary, roles: rejectedRoles.join("/") }),
      );
    } else {
      toast.success(
        t("fleet-schedule.crew-assign-mini-dialog.autoAssignedSummaryen", { summary }),
      );
    }
  };

  const handleAdd = async () => {
    if (!crewId || !mission) {
      toast.error(
        t("fleet-schedule.crew-assign-mini-dialog.pleaseSelectMissionAnd"),
      );
      return;
    }
    if (currentMissionTaken) {
      toast.error(
        t("fleet-schedule.crew-assign-mini-dialog.missionMissionSeatIs", { mission }),
      );
      return;
    }
    // role = 선택된 승무원의 crewRole 자동, mission = 좌석.
    const crewRole = (
      crewByEmployeeNo.get(crewId)?.crewRole ?? ""
    ).toUpperCase();
    const body: CrewAssignRequest = {
      crewId,
      role: crewRole || mission,
      mission,
    };
    try {
      if (isChain) {
        // 이미 같은 승무원이 배정된 편은 호출하지 않는다. 보내면 BE 가 중복으로 거부해
        // "실패" 로 집계되는데 실제로는 원하는 상태에 이미 도달해 있다.
        const targetIds = filterLegsWithoutCrew(chainLegs, chainIds, crewId);
        const skipped = chainIds.length - targetIds.length;
        if (targetIds.length === 0) {
          toast.info(
            t("fleet-schedule.crew-assign-mini-dialog.alreadyAssignedToEvery"),
          );
          return;
        }
        const skippedText =
          skipped > 0
            ? t("fleet-schedule.crew-assign-mini-dialog.skippedLegsAlreadyAssigned", { skipped })
            : "";
        const results = await Promise.allSettled(
          targetIds.map((id) =>
            assignCrew(id, body, { skipErrorToast: true }),
          ),
        );
        invalidateChain();
        const ok = results.filter((r) => r.status === "fulfilled").length;
        const failedIds = targetIds.filter(
          (_, i) => results[i]?.status === "rejected",
        );
        const fail = failedIds.length;
        if (ok > 0) {
          toast.success(
            fail === 0
              ? t("fleet-schedule.crew-assign-mini-dialog.crewAssignedToOk", { ok, skippedText })
              : t("fleet-schedule.crew-assign-mini-dialog.okLegsAssignedFail", { ok, fail, p: failedIds.map(legLabel).join(", ") }),
          );
          setCrewId("");
        } else {
          toast.error(
            t("fleet-schedule.crew-assign-mini-dialog.failedToAssignCrew"),
          );
        }
        return;
      }
      await assignMutation.mutateAsync(body);
      toast.success(
        t("fleet-schedule.crew-assign-mini-dialog.crewAssigned"),
      );
      setCrewId("");
    } catch (err) {
      console.error("[crew-assign-mini] failed", err);
    }
  };

  const handleRemove = async (targetCrewId: string) => {
    try {
      if (isChain) {
        const results = await Promise.allSettled(
          chainIds.map((id) =>
            removeCrew(id, targetCrewId, { skipErrorToast: true }),
          ),
        );
        invalidateChain();
        const ok = results.filter((r) => r.status === "fulfilled").length;
        const failedIds = chainIds.filter(
          (_, i) => results[i]?.status === "rejected",
        );
        const fail = failedIds.length;
        if (ok > 0) {
          toast.success(
            fail === 0
              ? t("fleet-schedule.crew-assign-mini-dialog.crewUnassignedFromConnected")
              : t("fleet-schedule.crew-assign-mini-dialog.okLegsUnassignedFail", { ok, fail, p: failedIds.map(legLabel).join(", ") }),
          );
        } else {
          toast.error(
            t("fleet-schedule.crew-assign-mini-dialog.failedToUnassignCrew"),
          );
        }
        return;
      }
      await removeMutation.mutateAsync(targetCrewId);
      toast.success(
        t("fleet-schedule.crew-assign-mini-dialog.crewUnassigned"),
      );
    } catch (err) {
      console.error("[crew-remove-mini] failed", err);
    }
  };

  // 추천 카드 클릭 → 단일 토글 (하단 폼 무관)
  const handleRecommendSelect = (empNo: string) => {
    setSelectedRecommend((prev) => (prev === empNo ? "" : empNo));
  };

  // 선택 확정 — selectedRecommend 1명 배정
  const handleConfirmRecommend = async () => {
    if (!scheduleId || !selectedRecommend) return;

    // singleton(C/F)인데 이미 좌석 차있으면 차단
    if (
      SINGLETON_MISSIONS.has(recommendMission) &&
      crews.some((c) => (c.mission ?? "").toUpperCase() === recommendMission)
    ) {
      toast.error(
        t("fleet-schedule.crew-assign-mini-dialog.missionRecommendmissionIsAlready", { recommendMission }),
      );
      return;
    }

    const crewRole = (
      crewByEmployeeNo.get(selectedRecommend)?.crewRole ?? recommendMission
    ).toUpperCase();

    setConfirmingRecommend(true);
    try {
      await assignCrew(scheduleId, {
        crewId: selectedRecommend,
        role: crewRole,
        mission: recommendMission,
      });
      // 연결편이면 나머지 레그에도 동일 배정 전파 (best-effort).
      if (isChain) {
        await Promise.allSettled(
          chainIds
            .filter((id) => id !== scheduleId)
            .map((id) =>
              assignCrew(
                id,
                {
                  crewId: selectedRecommend,
                  role: crewRole,
                  mission: recommendMission,
                },
                { skipErrorToast: true },
              ),
            ),
        );
      }
      setSelectedRecommend("");
      invalidateChain();
      toast.success(t("fleet-schedule.crew-assign-mini-dialog.assigned"));
    } catch (err) {
      console.error(
        `[confirm-recommend] failed ${recommendMission}=${selectedRecommend}`,
        err,
      );
    } finally {
      setConfirmingRecommend(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "sm:max-w-[420px] max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto] transition-[max-width] duration-200",
          showRecommend && "sm:max-w-[820px]",
        )}
      >
        <DialogHeader className="pb-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-base font-semibold">
                {t("fleet-schedule.crew-assign-mini-dialog.crewAssignment")}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                <span className="font-mono font-medium text-foreground">
                  {schedule?.scheduleNo ?? "-"}
                </span>
                {schedule?.departureHeliportId &&
                  schedule?.arrivalHeliportId && (
                    <span className="font-mono ml-1.5">
                      · {schedule.departureHeliportId} →{" "}
                      {schedule.arrivalHeliportId}
                    </span>
                  )}
                {schedule?.flightDate && (
                  <span className="ml-1.5">· {schedule.flightDate}</span>
                )}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* 연결편 고지 — 이 다이얼로그의 배정·해제는 전 레그에 전파되므로 적용 범위를 먼저 알린다.
            구간 선택이 필요하면 스케줄 상세의 승무원 탭(포함 구간 체크리스트)을 쓴다. */}
        {isChain && (
          <div className="flex items-start gap-2 rounded-md border border-info/20 bg-info/10 px-2.5 py-2 text-xs text-info">
            <Link2 className="h-3.5 w-3.5 shrink-0 mt-px" />
            <span className="min-w-0">
              {t("fleet-schedule.crew-assign-mini-dialog.connectedTripWithChainidscount", { chainIdsCount: chainIds.length })}
            </span>
          </div>
        )}

        {/* 본문: 좌측 = 기존 섹션, 우측 = 추천 패널 (showRecommend 시 가로 확장) */}
        <div className="flex flex-col md:flex-row gap-4 min-h-0">
          {/* 좌측: 기존 섹션 전체 — 고정 폭(추천 펼침 시에도 Assigned 영역이 넓어지지 않도록 flex-1 대신 고정).
              px-1.5: overflow-y-auto 가 가로축까지 clip 하므로 콤보박스/셀렉트 포커스 링·보더가 잘리지 않게 좌우 여백 확보. */}
          <div className="w-full md:flex-1 md:basis-0 min-w-0 min-h-0 overflow-y-auto px-1.5 space-y-0">
            {/* 현재 배정 리스트 */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t("fleet-schedule.crew-assign-mini-dialog.assigned_2")}
                  </h3>
                  <span className="text-xs font-mono text-muted-foreground">
                    ({crews.length})
                  </span>
                </div>
                {/* Auto Assign + Recommend 버튼 행 */}
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={handleAutoAssign}
                    disabled={autoAssigning || assignMutation.isPending}
                    title={t("fleet-schedule.crew-assign-mini-dialog.autoFillEmptyCaptain")}
                    data-testid="crew-auto-assign-button"
                  >
                    <Wand2
                      className={cn(
                        "h-3.5 w-3.5",
                        autoAssigning && "animate-spin",
                      )}
                    />
                    {autoAssigning
                      ? t("fleet-schedule.crew-assign-mini-dialog.assigning")
                      : t("fleet-schedule.crew-assign-mini-dialog.autoAssign")}
                  </Button>
                  <Button
                    type="button"
                    variant={showRecommend ? "default" : "outline"}
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => {
                      setShowRecommend((v) => {
                        if (v) {
                          // 패널을 닫을 때 선택 초기화
                          setSelectedRecommend("");
                        }
                        return !v;
                      });
                    }}
                    aria-pressed={showRecommend}
                    title={t("fleet-schedule.crew-assign-mini-dialog.showRecommendedCandidatesAlongside")}
                    data-testid="crew-recommend-button"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t("fleet-schedule.crew-assign-mini-dialog.recommend")}
                  </Button>
                </div>
              </div>
              {crews.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-5 text-center text-muted-foreground">
                  <Users className="h-8 w-8 opacity-20" />
                  <p className="text-xs">
                    {t("fleet-schedule.crew-assign-mini-dialog.noCrewAssigned")}
                  </p>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {crews.map((c, idx) => {
                    const cid = c.crewId ?? `__idx_${idx}`;
                    const seat = (c.mission ?? "").toUpperCase();
                    const missionConfig = MISSION_TYPE[seat];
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
                            missionConfig?.color,
                          )}
                        >
                          {seat || "—"}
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
                          aria-label={t("fleet-schedule.crew-assign-mini-dialog.remove")}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <Separator className="my-3" />

            {/* 추가 폼 */}
            <section className="space-y-3">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t("fleet-schedule.crew-assign-mini-dialog.addCrew")}
              </h3>
              <div className="flex flex-col gap-2">
                <Select
                  value={mission}
                  onValueChange={(v) => {
                    setMission(v);
                    setCrewId("");
                  }}
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(MISSION_TYPE).map((k) => {
                      const taken =
                        SINGLETON_MISSIONS.has(k) &&
                        crews.some(
                          (c) => (c.mission ?? "").toUpperCase() === k,
                        );
                      return (
                        <SelectItem key={k} value={k} disabled={taken}>
                          <span className="inline-flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-4 px-1 font-mono text-xs leading-none",
                                getStatusConfig(MISSION_TYPE, k).color,
                              )}
                            >
                              {k}
                            </Badge>
                            <span>{statusLabel(t, MISSION_TYPE[k].label)}</span>
                            {taken ? (
                              <span className="text-muted-foreground text-xs">
                                {t("fleet-schedule.crew-assign-mini-dialog.assigned_3")}
                              </span>
                            ) : null}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <CrewCombobox
                  value={crewId}
                  onChange={(v) => setCrewId(v ?? "")}
                  missionFilter={mission}
                  excludeEmployeeNos={assignedKeys}
                  warnEmployeeNos={hatecrewWarnKeys}
                  className="h-9"
                  placeholder={t("fleet-schedule.crew-assign-mini-dialog.searchEligibleCrew")}
                />
              </div>
              <Button
                onClick={handleAdd}
                disabled={
                  !crewId || currentMissionTaken || assignMutation.isPending
                }
                className="w-full"
              >
                {currentMissionTaken
                  ? t("fleet-schedule.crew-assign-mini-dialog.missionMissionAlreadyAssigned", { mission })
                  : t("fleet-schedule.crew-assign-mini-dialog.add")}
              </Button>
            </section>
          </div>

          {/* 우측: 추천 패널 */}
          {showRecommend && (
            <div className="md:border-l md:pl-4 md:flex-1 md:basis-0 min-w-0 shrink-0 flex flex-col min-h-0">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                {t("fleet-schedule.crew-assign-mini-dialog.recommendations")}
              </h3>
              {/* mission Select — ScrollArea 바깥(고정 헤더)에 둬 보더/포커스 링 클리핑 회피 + 스크롤 시 고정 */}
              <div className="flex items-center gap-2 mb-3 px-0.5">
                <span className="text-xs text-muted-foreground shrink-0">
                  {t("fleet-schedule.crew-assign-mini-dialog.mission")}
                </span>
                <Select
                  value={recommendMission}
                  onValueChange={(v) => {
                    setRecommendMission(v);
                    setSelectedRecommend("");
                  }}
                >
                  <SelectTrigger className="h-8 text-xs flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.keys(MISSION_TYPE).map((k) => {
                      const taken =
                        SINGLETON_MISSIONS.has(k) &&
                        crews.some(
                          (c) => (c.mission ?? "").toUpperCase() === k,
                        );
                      return (
                        <SelectItem key={k} value={k} disabled={taken}>
                          <span className="inline-flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-4 px-1 font-mono text-xs leading-none",
                                getStatusConfig(MISSION_TYPE, k).color,
                              )}
                            >
                              {k}
                            </Badge>
                            <span>{statusLabel(t, MISSION_TYPE[k].label)}</span>
                            {taken ? (
                              <span className="text-muted-foreground text-xs">
                                {t("fleet-schedule.crew-assign-mini-dialog.assigned_3")}
                              </span>
                            ) : null}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <ScrollArea className="flex-1 min-h-0 -mr-2 pr-2">
                <CrewRecommendPanel
                  candidates={recommendCandidates}
                  crews={crews}
                  crewMaster={crewMaster}
                  flightDate={schedule?.flightDate}
                  mission={recommendMission}
                  selected={selectedRecommend}
                  onSelect={handleRecommendSelect}
                />
              </ScrollArea>
              {/* 선택 확정 버튼 */}
              <div className="mt-2 pt-2 border-t shrink-0">
                <Button
                  className="w-full"
                  onClick={handleConfirmRecommend}
                  disabled={!selectedRecommend || confirmingRecommend}
                >
                  {confirmingRecommend
                    ? t("fleet-schedule.crew-assign-mini-dialog.assigning")
                    : t("fleet-schedule.crew-assign-mini-dialog.assignSelected")}
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("fleet-schedule.crew-assign-mini-dialog.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
