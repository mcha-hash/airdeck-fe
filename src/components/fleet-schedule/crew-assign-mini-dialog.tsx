"use client";

import * as React from "react";
import { Users, X, Wand2, Sparkles } from "lucide-react";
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
  formatLocalTime,
  scheduleKeys,
  type Schedule,
  type CrewAssignRequest,
} from "@/services/schedule";
import { useCrewList, type Crew } from "@/services/crew";
import { computeConnectedFlights } from "@/lib/connected-flights";
import { useQueryClient } from "@tanstack/react-query";

// C/F 는 한 스케줄당 최대 1명만 배정. DISP 는 복수 허용.
const SINGLETON_ROLES = new Set(["C", "F"]);

interface CrewAssignMiniDialogProps {
  schedule: Schedule | null;
  /** 같은 날짜·시간대 충돌 검사용 — Auto Assign 핸들러에서 사용. 미제공 시 충돌 검사 skip. */
  allSchedules?: Schedule[];
  /** 담당기종 매칭 advisory 배지용. 미제공 시 기종 배지 생략. */
  aircraftType?: string;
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

// ─── 공유 랭킹 헬퍼 ────────────────────────────────────────────────────────────
// auto-assign 과 추천 패널이 동일한 후보 순서를 사용하도록 순수 함수로 분리.
// 반환: role 별 CandidateInfo 배열 (정렬 완료, busy/recentHours 포함).
export interface CandidateInfo {
  employeeNo: string;
  name: string;
  recentHours: number;
  busy: boolean;
  /** 해당 승무원의 crewRole — 배정 요청 시 role 필드로 전송 */
  role: string;
}

export function computeCandidatesByRole(params: {
  crewMaster: Crew[];
  crews: Schedule["crew"];
  allSchedules: Schedule[];
  schedule: Schedule;
  targetRoles: string[];
}): Record<string, CandidateInfo[]> {
  const { crewMaster, crews, allSchedules, schedule, targetRoles } = params;
  const flightDate = schedule.flightDate;
  const myEtd = toMinutes(formatLocalTime(schedule.etd));
  const myEta = toMinutes(formatLocalTime(schedule.eta));
  const scheduleId = schedule.id;

  // 시간대 충돌 lookup — 겹치는 운항에 배정된 승무원은 좌석 무관 모두 busy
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
        if (c.crewId) busyEmployeeNos.add(c.crewId);
      }
    }
  }

  // 이 schedule 에 이미 배정된 사람 제외
  const selfAssigned = new Set(
    (crews ?? []).map((c) => c.crewId).filter((k): k is string => !!k),
  );

  // 이미 배정된 crew 들의 hatecrew 합집합 — 양방향 배제용
  const crewMasterByEmpNo = new Map<string, Crew>();
  for (const c of crewMaster) {
    if (c.employeeNo) crewMasterByEmpNo.set(c.employeeNo, c);
  }
  const assignedHatecrewUnion = new Set<string>();
  for (const empNo of selfAssigned) {
    const master = crewMasterByEmpNo.get(empNo);
    for (const hc of master?.hatecrew ?? []) {
      assignedHatecrewUnion.add(hc);
    }
  }

  // 만료일 가드
  const expiryOk = (expiry: string | undefined | null): boolean => {
    if (!expiry || !flightDate) return true;
    return expiry >= flightDate;
  };

  // 최근 30일 비행시간 계산 (호출 중복 방지용 내부 캐시)
  const hoursCache = new Map<string, number>();
  const calcRecent30dHours = (employeeNo: string): number => {
    const cached = hoursCache.get(employeeNo);
    if (cached != null) return cached;
    if (!flightDate) {
      hoursCache.set(employeeNo, 0);
      return 0;
    }
    const ref = new Date(flightDate);
    if (Number.isNaN(ref.getTime())) {
      hoursCache.set(employeeNo, 0);
      return 0;
    }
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
    const h = mins / 60;
    hoursCache.set(employeeNo, h);
    return h;
  };

  const result: Record<string, CandidateInfo[]> = {};
  for (const role of targetRoles) {
    result[role] = [];
  }

  for (const role of targetRoles) {
    // role 은 이제 좌석 코드(C/F)로 취급 — availableMission 으로 자격 판정
    const seat = role.toUpperCase();
    const eligible = crewMaster.filter((c) => {
      if (!c.employeeNo) return false;
      if (selfAssigned.has(c.employeeNo)) return false;
      if ((c.status ?? "").toUpperCase() !== "ACTIVE") return false;
      // 자격 필터: 해당 좌석을 수행할 수 있는 사람(crewRole 무관)
      if (
        !(c.availableMission ?? []).map((m) => m.toUpperCase()).includes(seat)
      )
        return false;
      if (!expiryOk(c.licenseExpiry)) return false;
      if (!expiryOk(c.medicalExpiry)) return false;
      // hatecrew 양방향 배제
      // 1) 후보 자신의 hatecrew 에 이미 배정된 사람 포함
      if ((c.hatecrew ?? []).some((hc) => selfAssigned.has(hc))) return false;
      // 2) 이미 배정된 누군가가 후보를 hate
      if (assignedHatecrewUnion.has(c.employeeNo)) return false;
      return true;
    });

    const sorted = [...eligible].sort((a, b) => {
      // 1순위: busy(시간대 충돌) 아닌 사람 우선
      const ba = busyEmployeeNos.has(a.employeeNo!) ? 1 : 0;
      const bb = busyEmployeeNos.has(b.employeeNo!) ? 1 : 0;
      if (ba !== bb) return ba - bb;
      // 2순위: 최근 30일 비행시간 적은 순 (FDP 분산)
      const ha = calcRecent30dHours(a.employeeNo!);
      const hb = calcRecent30dHours(b.employeeNo!);
      if (ha !== hb) return ha - hb;
      // 3순위: 사번 asc (deterministic fallback)
      return (a.employeeNo ?? "").localeCompare(b.employeeNo ?? "");
    });

    result[role] = sorted.map((c) => ({
      employeeNo: c.employeeNo!,
      name: c.crewName ?? c.employeeNo!,
      recentHours: calcRecent30dHours(c.employeeNo!),
      busy: busyEmployeeNos.has(c.employeeNo!),
      role: (c.crewRole ?? "").toUpperCase(),
    }));
  }

  return result;
}

// ─── 추천 패널 ────────────────────────────────────────────────────────────────
// YYYY-MM-DD 파싱 후 일수 차이 반환. 잘못된 값이면 null.
function daysDiff(from: string, to: string): number | null {
  const f = new Date(from);
  const t = new Date(to);
  if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime())) return null;
  return Math.round((t.getTime() - f.getTime()) / (1000 * 60 * 60 * 24));
}

const RECOMMEND_CAP = 8;

interface RecommendPanelProps {
  candidates: Record<string, CandidateInfo[]>;
  crews: Schedule["crew"];
  crewMaster: Crew[];
  flightDate: string | undefined;
  mission: string;
  selected: string;
  onSelect: (employeeNo: string) => void;
}

function RecommendPanel({
  candidates,
  crews,
  crewMaster,
  flightDate,
  mission,
  selected,
  onSelect,
}: RecommendPanelProps) {
  const { t } = useLanguage();

  // 현재 배정된 crewId 집합 (동승금지 판정용)
  const assignedCrewIds = new Set(
    (crews ?? []).map((c) => c.crewId).filter((k): k is string => !!k),
  );

  // crewMaster 원본 lookup Map
  const crewMasterMap = new Map<string, Crew>();
  for (const c of crewMaster) {
    if (c.employeeNo) crewMasterMap.set(c.employeeNo, c);
  }

  const list = candidates[mission] ?? [];
  // singleton(C/F)일 때만 "이미 배정됨" 차단 표시. S/T/H/O/DISP 는 복수 허용.
  const isSingleton = SINGLETON_ROLES.has(mission);
  const isAlreadyAssigned =
    isSingleton &&
    (crews ?? []).some((c) => (c.mission ?? "").toUpperCase() === mission);
  const capped = list.slice(0, RECOMMEND_CAP);
  const overflow = list.length - RECOMMEND_CAP;

  const missionLabel = MISSION_TYPE[mission]
    ? statusLabel(t, MISSION_TYPE[mission].label)
    : mission;

  return (
    <div className="space-y-3">
      {/* 단일 섹션 (mission Select 는 ScrollArea 바깥 헤더에서 렌더 — 보더/링 클리핑 회피) */}
      <div className="space-y-1.5 mx-1">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {t({
            ko: `${missionLabel} 후보 (${list.length})`,
            en: `${missionLabel} Candidates (${list.length})`,
          })}
        </h4>

        {isAlreadyAssigned ? (
          <p className="text-xs text-muted-foreground px-1">
            {t({ ko: "이미 배정됨", en: "Already assigned" })}
          </p>
        ) : list.length === 0 ? (
          <p className="text-xs text-muted-foreground px-1">
            {t({ ko: "배정 가능한 후보 없음", en: "No eligible candidates" })}
          </p>
        ) : (
          <ul className="space-y-1">
            {capped.map((candidate, idx) => {
              const master = crewMasterMap.get(candidate.employeeNo);
              const isSelected = selected === candidate.employeeNo;

              // advisory 배지 계산
              const badges: React.ReactNode[] = [];

              // 시간대 겹침
              if (candidate.busy) {
                badges.push(
                  <span
                    key="busy"
                    className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium bg-warning/10 text-warning border border-warning/20"
                  >
                    ⚠ {t({ ko: "시간대 겹침", en: "Time conflict" })}
                  </span>,
                );
              }

              // 면허 임박 (≤14일)
              if (master?.licenseExpiry && flightDate) {
                const diff = daysDiff(flightDate, master.licenseExpiry);
                if (diff != null && diff <= 14 && diff >= 0) {
                  badges.push(
                    <span
                      key="license"
                      className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium bg-warning/10 text-warning border border-warning/20"
                    >
                      ⚠ {t({ ko: "라이선스", en: "License" })} D-{diff}
                    </span>,
                  );
                }
              }

              // 신검 임박 (≤14일)
              if (master?.medicalExpiry && flightDate) {
                const diff = daysDiff(flightDate, master.medicalExpiry);
                if (diff != null && diff <= 14 && diff >= 0) {
                  badges.push(
                    <span
                      key="medical"
                      className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium bg-warning/10 text-warning border border-warning/20"
                    >
                      ⚠ {t({ ko: "신검", en: "Medical" })} D-{diff}
                    </span>,
                  );
                }
              }

              // 동승금지
              const hasPairingBlock =
                master?.hatecrew &&
                master.hatecrew.some((hc) => assignedCrewIds.has(hc));
              if (hasPairingBlock) {
                badges.push(
                  <span
                    key="hatecrew"
                    className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium bg-destructive/10 text-destructive border border-destructive/20"
                  >
                    ⚠ {t({ ko: "동승금지", en: "Pairing blocked" })}
                  </span>,
                );
              }

              return (
                <li key={candidate.employeeNo}>
                  <button
                    type="button"
                    onClick={() => onSelect(candidate.employeeNo)}
                    className={cn(
                      "w-full text-left rounded-lg border px-2.5 py-2 transition-all",
                      "hover:bg-accent hover:border-primary/30 hover:shadow-sm",
                      isSelected
                        ? "bg-primary/5 border-primary shadow-md"
                        : "bg-muted/20 border-border",
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {/* 순위 번호 */}
                      <span className="text-xs font-mono text-muted-foreground shrink-0 w-4 text-right">
                        {idx + 1}.
                      </span>
                      {/* 이름 */}
                      <span className="text-sm font-medium flex-1 min-w-0 truncate">
                        {master?.crewName ?? (
                          <span className="font-mono text-muted-foreground">
                            {candidate.employeeNo}
                          </span>
                        )}
                      </span>
                      {/* 최근 30일 비행시간 배지 */}
                      <Badge
                        variant="secondary"
                        className="text-xs h-5 px-1.5 shrink-0 font-mono"
                      >
                        {candidate.recentHours.toFixed(1)}h
                      </Badge>
                    </div>
                    {/* 사번 */}
                    <div className="mt-0.5 pl-6 flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-mono text-muted-foreground">
                        {candidate.employeeNo}
                      </span>
                      {master?.availableMission &&
                      master.availableMission.length > 0
                        ? master.availableMission.map((code) => (
                            <Badge
                              key={`mission-${code}`}
                              variant="outline"
                              className={cn(
                                "px-1.5 font-mono text-xs",
                                getStatusConfig(MISSION_TYPE, code).color,
                              )}
                            >
                              {code}
                            </Badge>
                          ))
                        : null}
                      {badges}
                    </div>
                  </button>
                </li>
              );
            })}
            {overflow > 0 && (
              <li className="px-1 text-xs text-muted-foreground">
                {t({ ko: `+${overflow}명 더`, en: `+${overflow} more` })}
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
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

  // 연결편(멀티레그) 체인 — 같은 기체가 하루 안에 이어 운항하는 편들.
  // 배정/해제/자동배정/추천확정을 체인 전체 레그에 전파한다(배지는 timeline 이 대표 편 1개로 통합).
  // 표시(현재 배정)는 대표(열린) 편 기준 — 이 흐름에서 배정은 항상 전 레그 동기화되므로 정합.
  const chainLegs: Schedule[] = (() => {
    if (!open || !schedule?.id) return [];
    const chains = computeConnectedFlights(allSchedules, {
      keyOf: (s) => [s.aircraftId ?? ""],
    });
    const chain = chains.find((c) =>
      c.legs.some((l) => l.id === schedule.id),
    );
    return chain?.isMultiLeg ? chain.legs : [];
  })();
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
      : !currentCrews.some((c) => (c.mission ?? "").toUpperCase() === "F")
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
    SINGLETON_ROLES.has(mission) &&
    crews.some((c) => (c.mission ?? "").toUpperCase() === mission);

  // 추천 패널용 후보 계산 (showRecommend 일 때만 유효하게 사용)
  const recommendCandidates: Record<string, CandidateInfo[]> =
    showRecommend && schedule
      ? computeCandidatesByRole({
          crewMaster,
          crews,
          allSchedules,
          schedule,
          targetRoles: [recommendMission],
        })
      : {};

  // ─── Auto Assign — v2 룰 ────────────────────────────────────────────────────
  const handleAutoAssign = async () => {
    if (!schedule || !scheduleId) return;

    // 결손 좌석 식별 (C/F 중 빈 자리) — mission 기준
    const targetRoles = (["C", "F"] as const).filter(
      (r) => !crews.some((c) => (c.mission ?? "").toUpperCase() === r),
    );
    if (targetRoles.length === 0) {
      toast.info(
        t({
          ko: "기장(C)/부기장(F) 이 모두 배정되어 있습니다.",
          en: "Captain (C) and First Officer (F) are already assigned.",
        }),
      );
      return;
    }

    // 공유 헬퍼로 후보 계산
    const candidatesByRole = computeCandidatesByRole({
      crewMaster,
      crews,
      allSchedules,
      schedule,
      targetRoles,
    });

    if (targetRoles.every((r) => candidatesByRole[r].length === 0)) {
      toast.warning(
        t({
          ko: "배정 가능한 후보가 없습니다. (ACTIVE · 역할 매칭 · 면허/신검 유효)",
          en: "No eligible candidates (ACTIVE · role match · license/medical valid).",
        }),
      );
      return;
    }

    // ─── Silent retry — BE 가 거부하면 다음 후보로 자동 fallback ──
    const MAX_TRY_PER_ROLE = 10;
    setAutoAssigning(true);
    const picked: {
      crewId: string;
      role: string;
      seat: string;
      name: string;
      recentHours: number;
    }[] = [];
    const rejectedRoles: string[] = [];
    const usedThisRun = new Set<string>();
    try {
      for (const r of targetRoles) {
        const sorted = candidatesByRole[r].filter(
          (c) => !usedThisRun.has(c.employeeNo),
        );
        let assigned = false;
        for (const candidate of sorted.slice(0, MAX_TRY_PER_ROLE)) {
          const empNo = candidate.employeeNo;

          // in-loop hatecrew 가드: 이번 run 에서 이미 pick 된 crew 와 충돌 여부 확인
          const pickedHatecrewUnion = new Set<string>();
          for (const p of picked) {
            const pMaster = crewMaster.find((cm) => cm.employeeNo === p.crewId);
            for (const hc of pMaster?.hatecrew ?? []) {
              pickedHatecrewUnion.add(hc);
            }
          }
          // 후보가 pick 된 누군가를 hate 하거나, pick 된 누군가가 후보를 hate 하면 skip
          const candidateMaster = crewMaster.find(
            (cm) => cm.employeeNo === empNo,
          );
          const candidateHatespicked = (candidateMaster?.hatecrew ?? []).some(
            (hc) => picked.some((p) => p.crewId === hc),
          );
          if (candidateHatespicked || pickedHatecrewUnion.has(empNo)) {
            console.warn(`[auto-assign] hatecrew conflict skip ${r}=${empNo}`);
            continue;
          }

          try {
            // mission=좌석(r), role=해당 승무원의 crewRole
            await assignCrew(
              scheduleId,
              { crewId: empNo, role: candidate.role || r, mission: r },
              { skipErrorToast: true },
            );
            picked.push({
              crewId: empNo,
              role: candidate.role || r,
              seat: r,
              name: candidate.name,
              recentHours: candidate.recentHours,
            });
            usedThisRun.add(empNo);
            assigned = true;
            break;
          } catch (err) {
            // BE 거부 (같은 날짜 1배정 등). silent 로그 + 다음 후보 시도.
            console.warn(
              `[auto-assign] BE rejected ${r}=${empNo}, trying next`,
              err,
            );
            continue;
          }
        }
        if (!assigned) rejectedRoles.push(r);
      }
      // 연결편이면 대표 편에 배정된 승무원을 나머지 레그에도 동일 배정 전파 (best-effort).
      if (isChain && picked.length > 0) {
        const otherIds = chainIds.filter((id) => id !== scheduleId);
        await Promise.allSettled(
          picked.flatMap((p) =>
            otherIds.map((id) =>
              assignCrew(
                id,
                { crewId: p.crewId, role: p.role, mission: p.seat },
                { skipErrorToast: true },
              ),
            ),
          ),
        );
      }
    } finally {
      setAutoAssigning(false);
      // mutation hook 우회로 직접 호출 — react-query cache 수동 invalidate.
      invalidateChain();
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
      .map((p) => `${p.seat}=${p.name}(30d ${p.recentHours.toFixed(1)}h)`)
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
    if (!crewId || !mission) {
      toast.error(
        t({
          ko: "임무와 승무원을 선택해주세요.",
          en: "Please select mission and crew.",
        }),
      );
      return;
    }
    if (currentMissionTaken) {
      toast.error(
        t({
          ko: `${mission} 좌석은 이미 배정되어 있습니다.`,
          en: `Mission ${mission} (seat) is already assigned.`,
        }),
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
        const results = await Promise.allSettled(
          chainIds.map((id) =>
            assignCrew(id, body, { skipErrorToast: true }),
          ),
        );
        invalidateChain();
        const ok = results.filter((r) => r.status === "fulfilled").length;
        const fail = results.length - ok;
        if (ok > 0) {
          toast.success(
            fail === 0
              ? t({
                  ko: `연결편 ${ok}개 편에 승무원이 배정되었습니다.`,
                  en: `Crew assigned to ${ok} connected legs.`,
                })
              : t({
                  ko: `${ok}개 편 배정, ${fail}개 편 실패.`,
                  en: `${ok} legs assigned, ${fail} failed.`,
                }),
          );
          setCrewId("");
        } else {
          toast.error(
            t({
              ko: "연결편 승무원 배정에 실패했습니다.",
              en: "Failed to assign crew to connected legs.",
            }),
          );
        }
        return;
      }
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
      if (isChain) {
        await Promise.allSettled(
          chainIds.map((id) => removeCrew(id, targetCrewId)),
        );
        invalidateChain();
        toast.success(
          t({
            ko: "연결편 승무원이 해제되었습니다.",
            en: "Crew unassigned from connected legs.",
          }),
        );
        return;
      }
      await removeMutation.mutateAsync(targetCrewId);
      toast.success(
        t({ ko: "승무원이 해제되었습니다.", en: "Crew unassigned." }),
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
      SINGLETON_ROLES.has(recommendMission) &&
      crews.some((c) => (c.mission ?? "").toUpperCase() === recommendMission)
    ) {
      toast.error(
        t({
          ko: `${recommendMission} 좌석은 이미 배정되어 있습니다.`,
          en: `Mission ${recommendMission} is already assigned.`,
        }),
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
      toast.success(t({ ko: "배정 완료", en: "Assigned" }));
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
                {t({ ko: "승무원 배정", en: "Crew Assignment" })}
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
                    {t({ ko: "현재 배정", en: "Assigned" })}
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
                    title={t({
                      ko: "기장(C)/부기장(F) 빈 자리를 자동으로 채웁니다. BE 가 거부하면 다음 후보로 자동 재시도 (ACTIVE · 면허·신검 유효 · 시간대 비충돌 우선 · 최근 30일 비행시간 적은 순)",
                      en: "Auto-fill empty Captain (C)/First Officer (F) with silent retry on BE rejection (ACTIVE · license/medical valid · prefer no time conflict · sorted by recent 30d hours asc)",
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
                    title={t({
                      ko: "추천 후보를 옆에 펼쳐 비교 후 선택",
                      en: "Show recommended candidates alongside for comparison",
                    })}
                    data-testid="crew-recommend-button"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t({ ko: "추천", en: "Recommend" })}
                  </Button>
                </div>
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

            <Separator className="my-3" />

            {/* 추가 폼 */}
            <section className="space-y-3">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t({ ko: "승무원 추가", en: "Add Crew" })}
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
                        SINGLETON_ROLES.has(k) &&
                        crews.some(
                          (c) => (c.mission ?? "").toUpperCase() === k,
                        );
                      return (
                        <SelectItem key={k} value={k} disabled={taken}>
                          <span className="inline-flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-4 px-1 font-mono text-[10px] leading-none",
                                getStatusConfig(MISSION_TYPE, k).color,
                              )}
                            >
                              {k}
                            </Badge>
                            <span>{statusLabel(t, MISSION_TYPE[k].label)}</span>
                            {taken ? (
                              <span className="text-muted-foreground text-xs">
                                {t({ ko: "(배정됨)", en: "(assigned)" })}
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
                  placeholder={t({
                    ko: "수행 가능 승무원 검색",
                    en: "Search eligible crew",
                  })}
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
                  ? t({
                      ko: `${mission} 좌석 이미 배정됨`,
                      en: `Mission ${mission} already assigned`,
                    })
                  : t({ ko: "추가", en: "Add" })}
              </Button>
            </section>
          </div>

          {/* 우측: 추천 패널 */}
          {showRecommend && (
            <div className="md:border-l md:pl-4 md:flex-1 md:basis-0 min-w-0 shrink-0 flex flex-col min-h-0">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                {t({ ko: "추천 후보", en: "Recommendations" })}
              </h3>
              {/* mission Select — ScrollArea 바깥(고정 헤더)에 둬 보더/포커스 링 클리핑 회피 + 스크롤 시 고정 */}
              <div className="flex items-center gap-2 mb-3 px-0.5">
                <span className="text-xs text-muted-foreground shrink-0">
                  {t({ ko: "좌석", en: "Mission" })}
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
                        SINGLETON_ROLES.has(k) &&
                        crews.some(
                          (c) => (c.mission ?? "").toUpperCase() === k,
                        );
                      return (
                        <SelectItem key={k} value={k} disabled={taken}>
                          <span className="inline-flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={cn(
                                "h-4 px-1 font-mono text-[10px] leading-none",
                                getStatusConfig(MISSION_TYPE, k).color,
                              )}
                            >
                              {k}
                            </Badge>
                            <span>{statusLabel(t, MISSION_TYPE[k].label)}</span>
                            {taken ? (
                              <span className="text-muted-foreground text-xs">
                                {t({ ko: "(배정됨)", en: "(assigned)" })}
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
                <RecommendPanel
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
                    ? t({ ko: "배정 중…", en: "Assigning…" })
                    : t({ ko: "선택 확정", en: "Assign selected" })}
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="mt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t({ ko: "닫기", en: "Close" })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
