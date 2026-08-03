"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  Users,
  Trash2,
  Phone,
  IdCard,
  Clock,
  BadgeCheck,
  AlertTriangle,
  Link2,
  Wand2,
  Sparkles,
  Loader2,
} from "lucide-react";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { FormGrid } from "@/components/common/form-grid";
import { ConfirmationModal } from "@/components/common/confirm-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import {
  useScheduleList,
  assignCrew,
  scheduleKeys,
  type Schedule,
  type ScheduleCrew,
  type CrewAssignRequest,
} from "@/services/schedule";
import type { Crew } from "@/services/crew";
import { collectTripLegs, filterLegsWithoutCrew } from "@/lib/trip-legs";
import { computeConnectedFlights } from "@/lib/connected-flights";
import {
  computeCandidatesByRole,
  computeBusyEmployeeNos,
  autoAssignSeats,
  SINGLETON_MISSIONS,
} from "@/lib/crew-candidates";
import { CrewRecommendPanel } from "@/components/common/crew-recommend-panel";
import { useQueryClient } from "@tanstack/react-query";
import { CREW_ROLE, MISSION_TYPE, statusLabel, getStatusConfig } from "@/lib/status";

// 좌석(임무) C/F 는 한 스케줄당 최대 1명만 배정. 그 외(DISP·S·T·H·O·미지정)는 복수 허용.
// 제한은 신분(crewRole)이 아니라 임무(좌석)에 건다 — C-rank 기장이 별도 F 임무로 탑승 가능해야 함.
// 상수는 crew-candidates 와 공유(타임라인 미니 다이얼로그와 동일 기준).

interface ScheduleCrewTabProps {
  isCreating: boolean;
  crews: ScheduleCrew[];
  crewList: (Crew & { employeeNo: string })[];
  isCrewListPending: boolean;
  /**
   * legIds — 연결편 일괄 적용 대상. 미전달/단일이면 현재 편에만 적용.
   * legLabels — legId → 표시 라벨(구간 순번+경로). 일부 실패 시 부모 토스트가 어느 구간인지 보여주는 용도.
   */
  onAssign: (
    body: CrewAssignRequest,
    legIds?: string[],
    legLabels?: Record<string, string>,
    /** 이미 같은 승무원이 배정돼 있어 대상에서 뺀 구간 수 */
    skipped?: number,
  ) => Promise<void>;
  onRemove: (
    crewId: string,
    legIds?: string[],
    legLabels?: Record<string, string>,
  ) => void;
  isAssignPending: boolean;
  /** 스케줄이 CONFIRMED 상태인지 — 승무원 미배정 시 경고 UI 노출 판단에 사용 */
  isConfirmed: boolean;
  /** 연결편 레그 수집(tripId·flightDate·aircraftId)용 — 신규 생성 중이면 null */
  schedule: Schedule | null;
}

// 자격 만료 경고 — 30일 이내 또는 만료 시 반환.
function checkExpiry(
  dateStr: string | undefined
): { tone: "warn" | "expired"; daysLeft: number } | null {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(dateStr);
  expiry.setHours(0, 0, 0, 0);
  const daysLeft = Math.floor(
    (expiry.getTime() - today.getTime()) / 86_400_000
  );
  if (daysLeft < 0) return { tone: "expired", daysLeft };
  if (daysLeft <= 30) return { tone: "warn", daysLeft };
  return null;
}

export function ScheduleCrewTab({
  isCreating,
  crews,
  crewList,
  isCrewListPending,
  onAssign,
  onRemove,
  isAssignPending,
  isConfirmed,
  schedule,
}: ScheduleCrewTabProps) {
  const { t } = useLanguage();

  // 연결편 레그 조회 범위 — 자정을 넘기는 trip(전날/다음날 레그)과 중간에 기체가 바뀌는 trip 을
  // 모두 커버하기 위해 flightDate ±1일 · aircraftId 필터 없이 조회한다. 최종 소속 판정은 여전히
  // collectTripLegs 의 tripId 일치이므로 오염 위험은 없고, ±1일로 범위를 좁혀 과도한 조회를 막는다.
  const tripQueryRange = (() => {
    if (!schedule?.flightDate) return null;
    const d = new Date(schedule.flightDate);
    if (Number.isNaN(d.getTime())) return null;
    const start = new Date(d);
    start.setDate(d.getDate() - 1);
    const end = new Date(d);
    end.setDate(d.getDate() + 1);
    return {
      start: start.toISOString().slice(0, 10),
      end: end.toISOString().slice(0, 10),
    };
  })();
  const tripQuery = useScheduleList(
    schedule?.tripId && tripQueryRange
      ? { startDate: tripQueryRange.start, endDate: tripQueryRange.end }
      : {},
    { enabled: Boolean(schedule?.tripId && tripQueryRange) },
  );
  const tripLegs = collectTripLegs(tripQuery.data ?? [], schedule);
  const legIdsKey = tripLegs.map((l) => l.id).join(",");

  // 포함 구간 체크 상태 — 기본은 전 구간 체크. 현재 편은 해제 불가.
  const [includedLegIds, setIncludedLegIds] = React.useState<Set<string>>(
    new Set(),
  );
  React.useEffect(() => {
    setIncludedLegIds(
      new Set(legIdsKey ? legIdsKey.split(",").filter(Boolean) : []),
    );
  }, [legIdsKey]);

  const isTrip = tripLegs.length > 1;
  const toggleLeg = (id: string) =>
    setIncludedLegIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // 배정·해제에 넘길 대상 — 현재 편은 항상 포함. 연결편이 아니면 undefined(단건 경로).
  const targetLegIds = isTrip
    ? Array.from(
        new Set(
          [schedule?.id, ...includedLegIds].filter(
            (id): id is string => !!id,
          ),
        ),
      )
    : undefined;

  // legId → 표시 라벨(구간 순번+경로) — 부모의 부분 실패 토스트가 어느 구간인지 보여주는 용도.
  const legLabelById: Record<string, string> = {};
  for (const l of tripLegs) {
    if (!l.id) continue;
    legLabelById[l.id] =
      `${l.legSequence ?? "?"}(${l.departureHeliportId ?? "?"}→${l.arrivalHeliportId ?? "?"})`;
  }

  // 후보 랭킹·시간대 겹침 판정용 스케줄 — 겹침은 당일치면 되지만 "최근 30일 비행시간"에
  // 30일치가 필요해 flightDate-30d ~ flightDate 를 조회한다. 승무원 탭이 열릴 때만
  // 마운트되므로(Radix Tabs 는 비활성 탭 content 를 렌더하지 않음) 다른 탭에선 요청이 없다.
  const rangeStart = (() => {
    if (!schedule?.flightDate) return undefined;
    const d = new Date(schedule.flightDate);
    if (Number.isNaN(d.getTime())) return undefined;
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  })();
  const candidateQuery = useScheduleList(
    rangeStart && schedule?.flightDate
      ? { startDate: rangeStart, endDate: schedule.flightDate }
      : {},
    { enabled: Boolean(rangeStart && schedule?.flightDate) },
  );
  const candidatePool = candidateQuery.data ?? [];

  // 시간대 겹침 — 연결편이면 trip 전체 구간(첫 레그 ETD~마지막 레그 ETA) 기준, 아니면 당일 겹침만. 차단이 아니라 경고.
  const busyEmployeeNos = computeBusyEmployeeNos(candidatePool, schedule, tripLegs);

  // tripId 미채번 연결편 감지(안내 전용) — computeConnectedFlights 휴리스틱은 여기서만 판정에 쓰고
  // 배정 전파에는 절대 쓰지 않는다(전파 기준은 collectTripLegs 의 tripId 그대로 유지).
  const heuristicChain = (() => {
    if (isTrip || schedule?.tripId) return null;
    if (!schedule?.flightDate || !schedule?.aircraftId) return null;
    const sameDayFleet = candidatePool.filter(
      (s) =>
        s.flightDate === schedule.flightDate &&
        s.aircraftId === schedule.aircraftId,
    );
    if (sameDayFleet.length < 2) return null;
    const chains = computeConnectedFlights(sameDayFleet, {
      keyOf: (s) => [s.aircraftId ?? ""],
    });
    const chain = chains.find((c) => c.legs.some((l) => l.id === schedule.id));
    return chain && chain.isMultiLeg ? chain : null;
  })();

  const qc = useQueryClient();
  const [autoAssigning, setAutoAssigning] = React.useState(false);
  const [showRecommend, setShowRecommend] = React.useState(false);
  const [recommendMission, setRecommendMission] = React.useState<string>("C");
  const [selectedRecommend, setSelectedRecommend] = React.useState<string>("");
  const [confirmingRecommend, setConfirmingRecommend] = React.useState(false);

  // 자동배정·추천확정은 배정 건수가 여럿이라 부모 onAssign(건별 토스트) 대신 서비스를 직접
  // 호출하고 결과를 한 번에 요약한다. 캐시 무효화도 직접 처리(대상 = 체크한 구간 전체).
  const invalidateTargets = () => {
    const ids = targetLegIds ?? (schedule?.id ? [schedule.id] : []);
    for (const id of ids) {
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
    }
    qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
  };

  // 체크한 구간 전체에 같은 배정을 전파(현재 편 제외분은 best-effort).
  const propagateToOtherLegs = async (body: CrewAssignRequest) => {
    const others = (targetLegIds ?? []).filter((id) => id !== schedule?.id);
    if (others.length === 0) return;
    await Promise.allSettled(
      others.map((id) => assignCrew(id, body, { skipErrorToast: true })),
    );
  };

  const candidatesByMission =
    schedule && showRecommend
      ? computeCandidatesByRole({
          crewMaster: crewList,
          crews,
          allSchedules: candidatePool,
          schedule,
          targetRoles: [recommendMission],
          tripLegs,
        })
      : {};

  const handleAutoAssign = async () => {
    if (!schedule?.id) return;
    // 결손 판정 범위 — "포함 구간" 체크와 동일(targetLegIds), 연결편이 아니면 현재 편만.
    // 현재 열려 있는 편은 최신 crews prop 을, 나머지 레그는 tripLegs 조회 결과의 crew 를 본다.
    const effectiveLegIds = targetLegIds ?? [schedule.id];
    const legCrew = (legId: string) =>
      legId === schedule.id
        ? crews
        : (tripLegs.find((l) => l.id === legId)?.crew ?? []);
    const missingLegIdsByMission: Record<string, string[]> = {};
    for (const m of ["C", "F"] as const) {
      missingLegIdsByMission[m] = effectiveLegIds.filter(
        (id) => !legCrew(id).some((c) => (c.mission ?? "").toUpperCase() === m),
      );
    }
    const targetMissions = (["C", "F"] as const).filter(
      (m) => missingLegIdsByMission[m].length > 0,
    );
    if (targetMissions.length === 0) {
      toast.info(
        t({
          ko: "기장(C)/부기장(F) 이 모두 배정되어 있습니다.",
          en: "Captain (C) and First Officer (F) are already assigned.",
        }),
      );
      return;
    }
    const candidates = computeCandidatesByRole({
      crewMaster: crewList,
      crews,
      allSchedules: candidatePool,
      schedule,
      targetRoles: [...targetMissions],
      tripLegs,
    });
    if (targetMissions.every((m) => (candidates[m] ?? []).length === 0)) {
      toast.warning(
        t({
          ko: "배정 가능한 후보가 없습니다. (ACTIVE · 자격 매칭 · 면허/신검 유효)",
          en: "No eligible candidates (ACTIVE · qualification match · license/medical valid).",
        }),
      );
      return;
    }

    setAutoAssigning(true);
    let picked: Awaited<ReturnType<typeof autoAssignSeats>>["picked"] = [];
    let rejected: string[] = [];
    // 좌석별 실제로 채운 구간 수 — 완료 토스트에 노출.
    const filledLegCountBySeat: Record<string, number> = {};
    try {
      const outcome = await autoAssignSeats({
        candidatesByMission: candidates,
        crewMaster: crewList,
        targetMissions: [...targetMissions],
        // 결손 레그가 있는 좌석만 시도 대상이므로, BE 검증(1차 배정)은 그 좌석의 첫 결손 레그로 보낸다
        // (이미 채워진 레그로 보내면 항상 거부돼 후보가 남아 있어도 실패로 처리되는 게 이번 수정의 핵심 버그).
        assign: (body) => {
          const primaryLegId =
            missingLegIdsByMission[body.mission]?.[0] ?? schedule.id!;
          return assignCrew(primaryLegId, body, { skipErrorToast: true });
        },
      });
      picked = outcome.picked;
      rejected = outcome.rejectedMissions;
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
      invalidateTargets();
    }

    if (picked.length === 0) {
      toast.warning(
        t({
          ko: "자동 배정 실패 — 모든 후보가 BE 룰에 의해 거부되었습니다 (같은 날짜 중복 배정 등). 수동 배정으로 진행해 주세요.",
          en: "Auto-assign failed — all candidates rejected by BE rules (e.g. same-day duplicate). Use manual assignment.",
        }),
      );
      return;
    }
    const summaryKo = picked
      .map(
        (p) =>
          `${p.seat}=${p.name}(${filledLegCountBySeat[p.seat] ?? 1}개 구간·30일 ${p.recentHours.toFixed(1)}h)`,
      )
      .join(", ");
    const summaryEn = picked
      .map(
        (p) =>
          `${p.seat}=${p.name}(${filledLegCountBySeat[p.seat] ?? 1} legs·30d ${p.recentHours.toFixed(1)}h)`,
      )
      .join(", ");
    if (rejected.length > 0) {
      toast.warning(
        t({
          ko: `자동 배정: ${summaryKo} (${rejected.join("/")} 후보 모두 BE 거부 — 수동 확인 필요)`,
          en: `Auto-assigned: ${summaryEn} (${rejected.join("/")} all rejected by BE — manual check needed)`,
        }),
      );
    } else {
      toast.success(
        t({
          ko: `자동 배정 완료: ${summaryKo}`,
          en: `Auto-assigned: ${summaryEn}`,
        }),
      );
    }
  };

  // 추천 카드에서 고른 1명을 확정 배정.
  const handleConfirmRecommend = async () => {
    if (!schedule?.id || !selectedRecommend) return;
    if (
      SINGLETON_MISSIONS.has(recommendMission) &&
      crews.some((c) => (c.mission ?? "").toUpperCase() === recommendMission)
    ) {
      toast.error(
        t({
          ko: `${recommendMission} 임무(좌석)는 이미 배정되어 있습니다.`,
          en: `Mission ${recommendMission} (seat) is already assigned.`,
        }),
      );
      return;
    }
    const body: CrewAssignRequest = {
      crewId: selectedRecommend,
      role: (
        crewByEmployeeNo.get(selectedRecommend)?.crewRole ?? recommendMission
      ).toUpperCase(),
      mission: recommendMission,
    };
    setConfirmingRecommend(true);
    try {
      await assignCrew(schedule.id, body, { skipErrorToast: true });
      await propagateToOtherLegs(body);
      setSelectedRecommend("");
      toast.success(
        t({ ko: "승무원이 배정되었습니다.", en: "Crew member assigned." }),
      );
    } catch {
      toast.error(
        t({
          ko: "배정이 거부되었습니다 (중복 배정 등). 다른 후보를 선택해 주세요.",
          en: "Assignment rejected (e.g. duplicate). Please pick another candidate.",
        }),
      );
    } finally {
      setConfirmingRecommend(false);
      invalidateTargets();
    }
  };

  // 탭 전용 state — 배정 폼 및 해제 확인 모달 대상
  // role 은 선택된 승무원의 crewRole 로 자동 설정(별도 선택 UI 없음).
  const [crewForm, setCrewForm] = React.useState<CrewAssignRequest>({
    crewId: "",
    role: "",
    mission: null,
  });
  const [unassignTarget, setUnassignTarget] = React.useState<string | null>(
    null
  );

  // Crew master lookup map (employeeNo 키)
  const crewByEmployeeNo = new Map<string, (typeof crewList)[number]>();
  for (const c of crewList) if (c.employeeNo) crewByEmployeeNo.set(c.employeeNo, c);

  // 좌석(임무) 점유 현황 — C/F 는 1좌석뿐이라 중복 배정 차단.
  const assignedMissions = new Set<string>(
    crews.map((c) => c.mission ?? "").filter((m) => m.length > 0)
  );
  const isMissionTaken = (mission: string | null | undefined) =>
    !!mission && SINGLETON_MISSIONS.has(mission) && assignedMissions.has(mission);
  const currentMissionTaken = isMissionTaken(crewForm.mission);

  // 이미 배정된 crewId 집합
  const assignedCrewIds = new Set<string>(
    crews.map((c) => c.crewId ?? "").filter((id) => id.length > 0)
  );

  // 이미 배정된 크루들의 hatecrew 합집합 (역방향 판정용)
  const assignedHatecrewUnion = new Set<string>();
  for (const c of crews) {
    const cid = c.crewId;
    if (!cid) continue;
    const master = crewByEmployeeNo.get(cid);
    for (const hc of master?.hatecrew ?? []) {
      assignedHatecrewUnion.add(hc);
    }
  }

  /** 양방향 언매칭 충돌 여부: 후보 employeeNo 기준 */
  const hasHatecrewConflict = (employeeNo: string): boolean => {
    // 방향 A: 후보 자신의 hatecrew ∩ 이미 배정된 크루
    const candidateMaster = crewByEmployeeNo.get(employeeNo);
    if (candidateMaster?.hatecrew?.some((hc) => assignedCrewIds.has(hc))) return true;
    // 방향 B: 이미 배정된 누군가의 hatecrew 에 후보가 포함
    if (assignedHatecrewUnion.has(employeeNo)) return true;
    return false;
  };

  const selectedCrewConflict =
    crewForm.crewId ? hasHatecrewConflict(crewForm.crewId) : false;

  // 선택된 임무를 수행 가능한(availableMission 포함) Crew 만 필터링. 미지정이면 전체.
  const selectedMission = crewForm.mission;
  const filteredCrewList = React.useMemo(
    () =>
      selectedMission
        ? crewList.filter((c) =>
            (c.availableMission ?? []).includes(selectedMission)
          )
        : crewList,
    [crewList, selectedMission]
  );

  const handleAssign = async () => {
    if (!crewForm.crewId || !crewForm.role) {
      toast.error(
        t({ ko: "Crew ID 와 Role 은 필수입니다.", en: "Crew ID and Role are required." })
      );
      return;
    }
    // 같은 사람 중복 배정 — 목록에서 비활성 처리하지만 추천/폼 상태 경유로 들어올 수 있어
    // 핸들러에서도 막는다. BE 도 SCH_013/014 로 거부하지만 왕복 없이 즉시 안내한다.
    if (assignedCrewIds.has(crewForm.crewId)) {
      toast.error(
        t({
          ko: "이 승무원은 이미 이 편에 배정되어 있습니다.",
          en: "This crew member is already assigned to this flight.",
        })
      );
      return;
    }
    if (
      crewForm.mission &&
      SINGLETON_MISSIONS.has(crewForm.mission) &&
      crews.some((c) => c.mission === crewForm.mission)
    ) {
      toast.error(
        t({
          ko: `${crewForm.mission} 임무(좌석)는 이미 배정되어 있습니다.`,
          en: `Mission ${crewForm.mission} (seat) is already assigned.`,
        })
      );
      return;
    }
    // 이미 같은 승무원이 배정된 구간은 대상에서 뺀다(사유는 filterLegsWithoutCrew 주석).
    const legIdsToSend = targetLegIds
      ? filterLegsWithoutCrew(
          tripLegs,
          targetLegIds,
          crewForm.crewId,
          schedule?.id,
        )
      : undefined;
    const skippedLegs = (targetLegIds?.length ?? 0) - (legIdsToSend?.length ?? 0);
    try {
      // 성공 토스트는 부모가 처리 — 연결편 일괄 적용 시 결과 요약(성공·실패 구간 수)이 필요.
      await onAssign(crewForm, legIdsToSend, legLabelById, skippedLegs);
      setCrewForm({ crewId: "", role: "", mission: null });
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 409) {
        toast.error(
          t({
            ko: "함께 배정할 수 없는 승무원입니다 (언매칭).",
            en: "This crew cannot be co-assigned (unmatched).",
          })
        );
      }
      // 그 외 에러는 상위 핸들러(apiClient) 가 toast 처리
    }
  };

  return (
    <TabsContent value="crew" className="space-y-3 mt-0">
      <ConfirmationModal
        open={!!unassignTarget}
        onOpenChange={(o) => {
          if (!o) setUnassignTarget(null);
        }}
        title={t({ ko: "승무원 배정 해제", en: "Unassign Crew" })}
        description={
          targetLegIds && targetLegIds.length > 1
            ? t({
                ko: `체크한 ${targetLegIds.length}개 구간 전체에서 이 승무원의 배정을 해제하시겠습니까?`,
                en: `Unassign this crew member from all ${targetLegIds.length} checked legs?`,
              })
            : t({
                ko: "이 승무원의 배정을 해제하시겠습니까?",
                en: "Are you sure you want to unassign this crew member?",
              })
        }
        type="warning"
        confirmText={t({ ko: "해제", en: "Unassign" })}
        onConfirm={async () => {
          if (!unassignTarget) return;
          onRemove(unassignTarget, targetLegIds, legLabelById);
        }}
      />

      {isCreating ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
          data-testid="schedule-crew-pending-create"
        >
          {t({ ko: "스케줄을 먼저 저장해 주세요.", en: "Please save the schedule first." })}
        </div>
      ) : (
        <>
          <div className="rounded-lg border p-3 space-y-3 bg-card">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                {t({ ko: "승무원 배정", en: "Assign Crew" })}
              </h3>
              {/* 자동 배정 · 추천 — 타임라인 미니 다이얼로그와 동일 규칙(공용 헬퍼) */}
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleAutoAssign}
                  disabled={autoAssigning || !schedule?.id}
                  data-testid="crew-tab-auto-assign-button"
                >
                  {autoAssigning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" />
                  )}
                  {t({ ko: "자동 배정", en: "Auto Assign" })}
                </Button>
                <Button
                  type="button"
                  variant={showRecommend ? "secondary" : "outline"}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setShowRecommend((v) => !v)}
                  disabled={!schedule?.id}
                  data-testid="crew-tab-recommend-button"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t({ ko: "추천", en: "Recommend" })}
                </Button>
              </div>
            </div>

            {/* 연결편 고지 — 적용 범위를 먼저 알린다(구간 선택은 아래 "포함 구간"에서). */}
            {isTrip && (
              <div className="flex items-start gap-2 rounded-md border border-info/20 bg-info/10 px-2.5 py-2 text-xs text-info">
                <Link2 className="h-3.5 w-3.5 shrink-0 mt-px" />
                <span className="min-w-0">
                  {t({
                    ko: `연결편 ${tripLegs.length}개 구간 — 아래 "포함 구간"에서 체크한 구간에 배정·해제가 적용됩니다.`,
                    en: `Connected trip with ${tripLegs.length} legs — assign and unassign apply to the legs checked below.`,
                  })}
                </span>
              </div>
            )}

            {/* tripId 미채번 연결편 감지 안내 — 판정 전용(computeConnectedFlights). 배정 전파에는 쓰지 않는다. */}
            {!isTrip && heuristicChain && (
              <div
                className="flex items-start gap-2 rounded-md border border-warning/20 bg-warning/10 px-2.5 py-2 text-xs text-warning"
                data-testid="crew-trip-unconfirmed-notice"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-px" />
                <span className="min-w-0">
                  {t({
                    ko: "이 편은 연결편으로 보이지만 아직 연결편 확정이 되지 않아 이 편에만 배정됩니다. 목록에서 연결편 확정을 먼저 진행해 주세요.",
                    en: "This flight looks like a connected trip but hasn't been confirmed as one yet, so assignment applies to this leg only. Please confirm the connected trip from the list first.",
                  })}
                </span>
              </div>
            )}
            <FormGrid cols={2} gap="sm">
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "임무", en: "Mission" })}
                </Label>
                <Select
                  value={crewForm.mission ?? "__none__"}
                  onValueChange={(v) =>
                    setCrewForm({
                      crewId: "",
                      role: "",
                      mission: v === "__none__" ? null : v,
                    })
                  }
                >
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue
                      placeholder={t({ ko: "임무 선택", en: "Select mission" })}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">
                      <span className="text-muted-foreground">
                        {t({ ko: "(미지정)", en: "(none)" })}
                      </span>
                    </SelectItem>
                    {Object.keys(MISSION_TYPE).map((m) => {
                      const taken = isMissionTaken(m);
                      return (
                        <SelectItem key={m} value={m} disabled={taken}>
                          {statusLabel(t, MISSION_TYPE[m].label)}
                          {taken ? (
                            <span className="text-muted-foreground ml-2 text-xs">
                              {t({ ko: "(배정됨)", en: "(assigned)" })}
                            </span>
                          ) : null}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">
                  {t({ ko: "승무원 *", en: "Crew *" })}
                </Label>
                <SearchableCombobox
                  items={filteredCrewList}
                  value={crewForm.crewId}
                  onChange={(employeeNo) =>
                    setCrewForm({
                      ...crewForm,
                      crewId: employeeNo,
                      role: crewByEmployeeNo.get(employeeNo)?.crewRole ?? "",
                    })
                  }
                  getKey={(c) => c.employeeNo}
                  getSearchText={(c) =>
                    `${c.crewName ?? ""} ${c.employeeNo}`
                  }
                  // 이미 이 편에 배정된 사람은 비활성. 목록에서 빼지 않는 이유는
                  // 해제 후 다른 임무로 재배정하려는 사용자가 찾지 못하기 때문.
                  isItemDisabled={(c) => assignedCrewIds.has(c.employeeNo)}
                  renderItem={(c) => {
                    const conflict = hasHatecrewConflict(c.employeeNo);
                    const busy = busyEmployeeNos.has(c.employeeNo);
                    const alreadyAssigned = assignedCrewIds.has(c.employeeNo);
                    return (
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="truncate font-medium">
                          {c.crewName ?? "-"}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          ({c.employeeNo})
                        </span>
                        {c.crewRole && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs h-4 px-1 ml-auto",
                              getStatusConfig(CREW_ROLE, c.crewRole).color
                            )}
                          >
                            {c.crewRole}
                          </Badge>
                        )}
                        {alreadyAssigned && (
                          <Badge
                            variant="outline"
                            className="text-xs h-4 px-1 shrink-0 bg-muted text-muted-foreground border-border"
                          >
                            {t({ ko: "배정됨", en: "Assigned" })}
                          </Badge>
                        )}
                        {/* 시간대 겹침 — 차단이 아니라 advisory(BE 가 최종 판단) */}
                        {busy && (
                          <Badge
                            variant="outline"
                            className="text-xs h-4 px-1 shrink-0 bg-warning/10 text-warning border-warning/20"
                          >
                            {t({ ko: "시간대 겹침", en: "Time conflict" })}
                          </Badge>
                        )}
                        {conflict && (
                          <Badge
                            variant="outline"
                            className="text-xs h-4 px-1 shrink-0 bg-destructive/10 text-destructive border-destructive/20"
                          >
                            {t({ ko: "동승금지", en: "Blocked" })}
                          </Badge>
                        )}
                      </span>
                    );
                  }}
                  placeholder={
                    isCrewListPending
                      ? t({ ko: "로딩 중...", en: "Loading..." })
                      : filteredCrewList.length === 0 && crewForm.mission
                        ? t({
                            ko: "이 임무 수행 가능 승무원 없음",
                            en: "No crew can perform this mission",
                          })
                        : t({ ko: "승무원 선택", en: "Select crew" })
                  }
                  disabled={isCrewListPending}
                  searchPlaceholder={t({ ko: "이름·사번 검색", en: "Search by name or ID" })}
                  data-testid="crew-picker"
                />
              </div>
            </FormGrid>
            {crewForm.crewId && busyEmployeeNos.has(crewForm.crewId) && (
              <p className="text-xs text-warning flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {t({
                  ko: "이 승무원은 같은 시간대의 다른 운항에 이미 배정되어 있습니다.",
                  en: "This crew member is already assigned to an overlapping flight.",
                })}
              </p>
            )}
            {currentMissionTaken && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {t({
                  ko: `이미 배정된 임무(좌석)입니다 (${crewForm.mission}) — 배정 불가`,
                  en: `Mission seat already assigned (${crewForm.mission}) — cannot assign`,
                })}
              </p>
            )}
            {selectedCrewConflict && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {t({
                  ko: "언매칭 승무원과 충돌 — 배정 불가",
                  en: "Conflicts with an unmatched crew — cannot assign",
                })}
              </p>
            )}
            {/* 포함 구간 — 연결편(tripId 동일 레그 2개 이상)일 때만 노출. 단독편 UX 는 그대로. */}
            {isTrip && (
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {t({ ko: "포함 구간", en: "Included Legs" })}
                </Label>
                <div className="space-y-1.5 rounded-md border border-border p-2">
                  {tripLegs.map((l, idx) => {
                    const legId = l.id as string;
                    const isCurrent = legId === schedule?.id;
                    return (
                      <label
                        key={legId}
                        className={cn(
                          "flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors",
                          isCurrent
                            ? "cursor-default bg-accent/30"
                            : "cursor-pointer hover:bg-accent/40",
                        )}
                      >
                        <Checkbox
                          checked={isCurrent || includedLegIds.has(legId)}
                          disabled={isCurrent}
                          onCheckedChange={() => {
                            if (!isCurrent) toggleLeg(legId);
                          }}
                          data-testid={`crew-trip-leg-${idx + 1}`}
                        />
                        <Badge
                          variant="outline"
                          className="text-xs h-5 px-1.5 font-semibold shrink-0"
                        >
                          {l.legSequence ?? idx + 1}
                        </Badge>
                        <span className="text-sm font-mono truncate">
                          {`${l.departureHeliportId || "?"} → ${l.arrivalHeliportId || "?"}`}
                        </span>
                        {l.etd && l.eta && (
                          <span className="text-xs font-mono text-muted-foreground shrink-0">
                            {`${l.etd}-${l.eta}`}
                          </span>
                        )}
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs h-5 px-1.5 shrink-0 ml-auto",
                            (l.crew?.length ?? 0) === 0 &&
                              "text-muted-foreground",
                          )}
                        >
                          {t({
                            ko: `크루 ${l.crew?.length ?? 0}`,
                            en: `Crew ${l.crew?.length ?? 0}`,
                          })}
                        </Badge>
                      </label>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t({
                    ko: "현재 열려 있는 구간은 항상 포함됩니다. 체크한 구간 전체에 배정·해제가 적용됩니다.",
                    en: "The currently open leg is always included. Assign and unassign apply to all checked legs.",
                  })}
                </p>
              </div>
            )}
            <Button
              type="button"
              size="sm"
              onClick={handleAssign}
              disabled={
                isAssignPending ||
                !crewForm.crewId ||
                currentMissionTaken ||
                selectedCrewConflict
              }
              data-testid="assign-crew-button"
            >
              {isTrip && targetLegIds
                ? t({
                    ko: `${targetLegIds.length}개 구간에 배정`,
                    en: `Assign to ${targetLegIds.length} legs`,
                  })
                : t({ ko: "승무원 배정", en: "Assign Crew" })}
            </Button>

            {/* 추천 패널 — 좌석별 후보를 순위·근거(30일 비행시간·겹침·자격)와 함께 제시 */}
            {showRecommend && schedule && (
              <div className="space-y-2 rounded-md border border-border p-2">
                <div className="flex items-center gap-2">
                  <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide shrink-0">
                    {t({ ko: "추천 좌석", en: "Seat" })}
                  </Label>
                  <Select
                    value={recommendMission}
                    onValueChange={(v) => {
                      setRecommendMission(v);
                      setSelectedRecommend("");
                    }}
                  >
                    <SelectTrigger className="h-8 text-sm w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.keys(MISSION_TYPE).map((m) => (
                        <SelectItem key={m} value={m}>
                          {statusLabel(t, MISSION_TYPE[m].label)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {candidateQuery.isPending ? (
                  <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t({ ko: "후보를 계산하는 중...", en: "Computing candidates..." })}
                  </p>
                ) : (
                  <CrewRecommendPanel
                    candidates={candidatesByMission}
                    crews={crews}
                    crewMaster={crewList}
                    flightDate={schedule.flightDate}
                    mission={recommendMission}
                    selected={selectedRecommend}
                    onSelect={(empNo) =>
                      setSelectedRecommend((prev) =>
                        prev === empNo ? "" : empNo,
                      )
                    }
                  />
                )}
                {selectedRecommend && (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    onClick={handleConfirmRecommend}
                    disabled={confirmingRecommend}
                    data-testid="crew-tab-recommend-confirm-button"
                  >
                    {confirmingRecommend && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {isTrip && targetLegIds
                      ? t({
                          ko: `선택 확정 — ${targetLegIds.length}개 구간`,
                          en: `Confirm — ${targetLegIds.length} legs`,
                        })
                      : t({ ko: "선택 확정", en: "Confirm selection" })}
                  </Button>
                )}
              </div>
            )}
          </div>

          {crews.length === 0 ? (
            isConfirmed ? (
              <div
                className="rounded-lg border border-warning/30 bg-warning/10 p-4 flex items-start gap-3 text-sm"
                data-testid="crew-empty-confirmed-warning"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-warning">
                    {t({
                      ko: "확정된 스케줄에 승무원이 배정되지 않았습니다.",
                      en: "No crew assigned to a confirmed schedule.",
                    })}
                  </p>
                  <p className="text-warning/80">
                    {t({
                      ko: "운항 전 승무원을 배정해 주세요.",
                      en: "Please assign crew before the flight.",
                    })}
                  </p>
                </div>
              </div>
            ) : (
              <div
                className="rounded-lg border border-dashed p-8 text-center text-muted-foreground text-sm"
                data-testid="crew-empty"
              >
                {t({ ko: "배정된 승무원 없음", en: "No crew assigned" })}
              </div>
            )
          ) : (
            crews.map((c, idx) => {
              // BE swagger: CrewResponse.id 는 "JSONB embed 전환 후 항상 null" shim 필드.
              // crewId(+role) 가 진짜 식별자 — 이걸로 key 안정화 (둘 다 비면 idx fallback).
              const empNo = c.crewId ?? c.employeeNo ?? "";
              const rowKey = empNo
                ? `${empNo}-${c.role ?? ""}`
                : `crew-idx-${idx}`;
              const master = crewByEmployeeNo.get(empNo);
              const displayName =
                master?.crewName ??
                c.crewName ??
                c.employeeNo ??
                c.crewId ??
                "-";
              const nameEn = master?.nameEn;
              const phone = master?.phone;
              const totalHours = master?.totalFlightHours;
              const licenseType = master?.licenseType;
              const licenseNo = master?.licenseNo;
              const licenseExpiry = master?.licenseExpiry;
              const medicalExpiry = master?.medicalExpiry;

              const licenseWarn = checkExpiry(licenseExpiry);
              const medicalWarn = checkExpiry(medicalExpiry);

              return (
                <div
                  key={rowKey}
                  className="rounded-lg border p-3 flex items-start justify-between bg-card"
                  data-testid={`crew-row-${empNo || idx}`}
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    {/* 헤더 라인 */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-foreground">
                        {displayName}
                      </span>
                      {nameEn && nameEn !== displayName && (
                        <span className="text-xs text-muted-foreground">
                          ({nameEn})
                        </span>
                      )}
                      {c.mission && MISSION_TYPE[c.mission] && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-xs h-5 px-1.5 font-mono",
                                  getStatusConfig(MISSION_TYPE, c.mission).color
                                )}
                              >
                                {c.mission}
                              </Badge>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent
                            side="top"
                            hideArrow
                            className="bg-popover text-popover-foreground border border-border shadow-md"
                          >
                            {statusLabel(t, MISSION_TYPE[c.mission].label)}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                    {/* 메타 라인 */}
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {empNo && (
                        <span className="flex items-center gap-1">
                          <IdCard className="h-3 w-3 shrink-0" />
                          <span className="font-mono">{empNo}</span>
                        </span>
                      )}
                      {phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span className="font-mono">{phone}</span>
                        </span>
                      )}
                      {typeof totalHours === "number" && totalHours > 0 && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 shrink-0" />
                          {totalHours.toLocaleString()} hrs
                        </span>
                      )}
                      {licenseType && licenseNo && (
                        <span className="flex items-center gap-1">
                          <BadgeCheck className="h-3 w-3 shrink-0" />
                          {licenseType} {licenseNo}
                        </span>
                      )}
                    </div>
                    {/* 만료 경고 배지 */}
                    {(licenseWarn || medicalWarn) && (
                      <div className="flex flex-wrap gap-1.5">
                        {licenseWarn && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs h-5 px-1.5 flex items-center gap-1",
                              licenseWarn.tone === "expired"
                                ? "bg-destructive/10 text-destructive border-destructive/20"  // 만료 → destructive
                                : "bg-warning/10 text-warning border-warning/20"              // 임박 → warning
                            )}
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            License{" "}
                            {licenseWarn.tone === "expired"
                              ? "expired"
                              : `exp. ${licenseWarn.daysLeft}d`}
                          </Badge>
                        )}
                        {medicalWarn && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs h-5 px-1.5 flex items-center gap-1",
                              medicalWarn.tone === "expired"
                                ? "bg-destructive/10 text-destructive border-destructive/20"  // 만료 → destructive
                                : "bg-warning/10 text-warning border-warning/20"              // 임박 → warning
                            )}
                          >
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            Medical{" "}
                            {medicalWarn.tone === "expired"
                              ? "expired"
                              : `exp. ${medicalWarn.daysLeft}d`}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 ml-2"
                    onClick={() => c.crewId && setUnassignTarget(c.crewId)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })
          )}
        </>
      )}
    </TabsContent>
  );
}
