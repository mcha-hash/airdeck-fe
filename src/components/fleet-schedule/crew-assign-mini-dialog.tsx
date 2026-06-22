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
import { useCrewList, type Crew } from "@/services/crew";
import { useQueryClient } from "@tanstack/react-query";

// PIC/SIC 는 한 스케줄당 최대 1명만 배정. MECHANIC 은 다수 허용.
const SINGLETON_ROLES = new Set(["PIC", "SIC"]);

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
}

export function computeCandidatesByRole(params: {
  crewMaster: Crew[];
  crews: Schedule["crew"];
  allSchedules: Schedule[];
  schedule: Schedule;
  targetRoles: ("PIC" | "SIC")[];
}): Record<"PIC" | "SIC", CandidateInfo[]> {
  const { crewMaster, crews, allSchedules, schedule, targetRoles } = params;
  const flightDate = schedule.flightDate;
  const myEtd = toMinutes(formatLocalTime(schedule.etd));
  const myEta = toMinutes(formatLocalTime(schedule.eta));
  const scheduleId = schedule.id;

  // 시간대 충돌 lookup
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

  // 이 schedule 에 이미 배정된 사람 제외 (한 명이 PIC + SIC 동시 불가)
  const selfAssigned = new Set(
    (crews ?? []).map((c) => c.crewId).filter((k): k is string => !!k),
  );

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

  const result: Record<"PIC" | "SIC", CandidateInfo[]> = { PIC: [], SIC: [] };

  for (const role of targetRoles) {
    const eligible = crewMaster.filter((c) => {
      if (!c.employeeNo) return false;
      if (selfAssigned.has(c.employeeNo)) return false;
      if ((c.status ?? "").toUpperCase() !== "ACTIVE") return false;
      if ((c.crewRole ?? "").toUpperCase() !== role) return false;
      if (!expiryOk(c.licenseExpiry)) return false;
      if (!expiryOk(c.medicalExpiry)) return false;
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
  candidates: Record<"PIC" | "SIC", CandidateInfo[]>;
  crews: Schedule["crew"];
  crewMaster: Crew[];
  flightDate: string | undefined;
  aircraftType: string | undefined;
  selectedPic: string;
  selectedSic: string;
  onSelect: (role: "PIC" | "SIC", employeeNo: string) => void;
}

function RecommendPanel({
  candidates,
  crews,
  crewMaster,
  flightDate,
  aircraftType,
  selectedPic,
  selectedSic,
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

  const renderSection = (role: "PIC" | "SIC") => {
    const list = candidates[role] ?? [];
    const isAlreadyAssigned = (crews ?? []).some(
      (c) => (c.role ?? "").toUpperCase() === role,
    );
    const capped = list.slice(0, RECOMMEND_CAP);
    const overflow = list.length - RECOMMEND_CAP;

    return (
      <div key={role} className="space-y-1.5">
        {/* 섹션 헤더 */}
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {role === "PIC"
            ? t({ ko: `PIC 후보 (${list.length})`, en: `PIC Candidates (${list.length})` })
            : t({ ko: `SIC 후보 (${list.length})`, en: `SIC Candidates (${list.length})` })}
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
              const isSelected =
                role === "PIC"
                  ? selectedPic === candidate.employeeNo
                  : selectedSic === candidate.employeeNo;

              // advisory 배지 계산
              const badges: React.ReactNode[] = [];

              // 담당기종 칩 — 항상 노출
              // 기종 목록이 있으면 칩으로 표시(매칭 기종 emerald ✓ / 그 외 neutral), 없으면 licenseType 중립 칩 fallback
              if (master?.ratedAircraftTypes && master.ratedAircraftTypes.length > 0) {
                const MAX_TYPES = 3;
                const types = master.ratedAircraftTypes;
                const shown = types.slice(0, MAX_TYPES);
                const overflow = types.length - MAX_TYPES;
                for (const typ of shown) {
                  const isMatch = !!aircraftType && typ === aircraftType;
                  badges.push(
                    <span
                      key={`type-${typ}`}
                      className={cn(
                        "inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium",
                        isMatch
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {isMatch ? `${typ} ✓` : typ}
                    </span>,
                  );
                }
                if (overflow > 0) {
                  badges.push(
                    <span
                      key="type-overflow"
                      className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium bg-muted text-muted-foreground"
                    >
                      +{overflow}
                    </span>,
                  );
                }
              } else if (master?.licenseType) {
                // 기종 정보 없으면 면허 종류(ATPL/CPL 등) 중립 칩으로 fallback
                badges.push(
                  <span
                    key="licenseType"
                    className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium bg-muted text-muted-foreground"
                  >
                    {master.licenseType}
                  </span>,
                );
              }

              // 시간대 겹침
              if (candidate.busy) {
                badges.push(
                  <span
                    key="busy"
                    className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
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
                      className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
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
                      className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                    >
                      ⚠ {t({ ko: "신검", en: "Medical" })} D-{diff}
                    </span>,
                  );
                }
              }

              // 동승금지: 이 크루의 hatecrew 배열 vs 현재 배정된 crewId 교집합
              const hasPairingBlock =
                master?.hatecrew &&
                master.hatecrew.some((hc) => assignedCrewIds.has(hc));
              if (hasPairingBlock) {
                badges.push(
                  <span
                    key="hatecrew"
                    className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-medium bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                  >
                    ⚠ {t({ ko: "동승금지", en: "Pairing blocked" })}
                  </span>,
                );
              }

              return (
                <li key={candidate.employeeNo}>
                  <button
                    type="button"
                    onClick={() => onSelect(role, candidate.employeeNo)}
                    className={cn(
                      "w-full text-left rounded-lg border px-2.5 py-2 transition-colors",
                      "hover:bg-accent hover:border-accent-foreground/20",
                      isSelected
                        ? "bg-primary/10 border-primary/40 ring-1 ring-primary/30"
                        : "bg-muted/20 border-border",
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {/* 순위 번호 */}
                      <span className="text-[10px] font-mono text-muted-foreground shrink-0 w-4 text-right">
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
                        className="text-[10px] h-4 px-1.5 shrink-0 font-mono"
                      >
                        {candidate.recentHours.toFixed(1)}h
                      </Badge>
                    </div>
                    {/* 사번 */}
                    <div className="mt-0.5 pl-6 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {candidate.employeeNo}
                      </span>
                      {badges}
                    </div>
                  </button>
                </li>
              );
            })}
            {overflow > 0 && (
              <li className="px-1 text-[10px] text-muted-foreground">
                {t({ ko: `+${overflow}명 더`, en: `+${overflow} more` })}
              </li>
            )}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderSection("PIC")}
      <Separator />
      {renderSection("SIC")}
    </div>
  );
}

export function CrewAssignMiniDialog({
  schedule,
  allSchedules = [],
  aircraftType,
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
  // 추천 패널 토글
  const [showRecommend, setShowRecommend] = React.useState(false);
  // 추천 패널 2-슬롯 선택 상태
  const [selectedPic, setSelectedPic] = React.useState<string>("");
  const [selectedSic, setSelectedSic] = React.useState<string>("");
  // 선택 확정 진행 표시
  const [confirmingRecommend, setConfirmingRecommend] = React.useState(false);

  // schedule.crew 사용 — invalidate 후 list 가 재fetch 되어 최신 반영
  const crews = schedule?.crew ?? [];

  const [role, setRole] = React.useState<string>("PIC");
  const [crewId, setCrewId] = React.useState<string>("");

  // schedule 변경 시 (Dialog 재오픈) 결손 role 자동 선택 + 입력 reset + 추천 패널 닫기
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
    setShowRecommend(false);
    setSelectedPic("");
    setSelectedSic("");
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

  // 추천 패널용 후보 계산 (showRecommend 일 때만 유효하게 사용)
  const recommendCandidates: Record<"PIC" | "SIC", CandidateInfo[]> =
    showRecommend && schedule
      ? computeCandidatesByRole({
          crewMaster,
          crews,
          allSchedules,
          schedule,
          targetRoles: ["PIC", "SIC"],
        })
      : { PIC: [], SIC: [] };

  // ─── Auto Assign — v2 룰 ────────────────────────────────────────────────────
  const handleAutoAssign = async () => {
    if (!schedule || !scheduleId) return;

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
      role: "PIC" | "SIC";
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
          try {
            await assignCrew(
              scheduleId,
              { crewId: empNo, role: r },
              { skipErrorToast: true },
            );
            picked.push({
              crewId: empNo,
              role: r,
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

  // 추천 카드 클릭 → 슬롯 토글 (하단 폼 무관)
  const handleRecommendSelect = (role: "PIC" | "SIC", empNo: string) => {
    if (role === "PIC") {
      setSelectedPic((prev) => (prev === empNo ? "" : empNo));
    } else {
      setSelectedSic((prev) => (prev === empNo ? "" : empNo));
    }
  };

  // 선택 확정 — selectedPic/SIC 를 한 번에 배정
  const handleConfirmRecommend = async () => {
    if (!scheduleId) return;

    // 배정 목록 구성: 선택됐고 해당 role 이 미배정인 경우만
    const toAssign: { crewId: string; role: "PIC" | "SIC" }[] = [];
    if (
      selectedPic &&
      !crews.some((c) => (c.role ?? "").toUpperCase() === "PIC")
    ) {
      toAssign.push({ crewId: selectedPic, role: "PIC" });
    }
    if (
      selectedSic &&
      !crews.some((c) => (c.role ?? "").toUpperCase() === "SIC")
    ) {
      toAssign.push({ crewId: selectedSic, role: "SIC" });
    }
    if (toAssign.length === 0) return;

    setConfirmingRecommend(true);
    const succeeded: string[] = [];
    const failed: string[] = [];
    try {
      for (const item of toAssign) {
        try {
          await assignCrew(scheduleId, { crewId: item.crewId, role: item.role });
          succeeded.push(item.role);
        } catch (err) {
          console.error(`[confirm-recommend] failed ${item.role}=${item.crewId}`, err);
          failed.push(item.role);
        }
      }
    } finally {
      setConfirmingRecommend(false);
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(scheduleId) });
      qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
    }

    if (succeeded.length > 0) {
      setSelectedPic("");
      setSelectedSic("");
    }

    if (failed.length === 0) {
      toast.success(
        t({
          ko: `배정 완료: ${succeeded.join(", ")}`,
          en: `Assigned: ${succeeded.join(", ")}`,
        }),
      );
    } else if (succeeded.length > 0) {
      toast.warning(
        t({
          ko: `일부 배정 완료: ${succeeded.join(", ")} / 실패: ${failed.join(", ")}`,
          en: `Partially assigned: ${succeeded.join(", ")} / failed: ${failed.join(", ")}`,
        }),
      );
    } else {
      toast.error(
        t({
          ko: `배정 실패: ${failed.join(", ")}`,
          en: `Assignment failed: ${failed.join(", ")}`,
        }),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "sm:max-w-[420px] max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto] transition-[max-width,transform] duration-200",
          showRecommend && "sm:max-w-[776px] sm:translate-x-[calc(-50%+178px)]",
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
                {schedule?.departureHeliportId && schedule?.arrivalHeliportId && (
                  <span className="font-mono ml-1.5">
                    · {schedule.departureHeliportId} → {schedule.arrivalHeliportId}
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
          <div className="w-full md:w-[372px] md:flex-none min-w-0 min-h-0 overflow-y-auto px-1.5 space-y-0">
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
                  <Button
                    type="button"
                    variant={showRecommend ? "default" : "outline"}
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => {
                      setShowRecommend((v) => {
                        if (v) {
                          // 패널을 닫을 때 슬롯 초기화
                          setSelectedPic("");
                          setSelectedSic("");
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

            <Separator className="my-3" />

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
          </div>

          {/* 우측: 추천 패널 */}
          {showRecommend && (
            <div className="md:border-l md:pl-4 md:w-[340px] shrink-0 flex flex-col min-h-0">
              <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                {t({ ko: "추천 후보", en: "Recommendations" })}
              </h3>
              <ScrollArea className="flex-1 min-h-0 -mr-2 pr-2">
                <RecommendPanel
                  candidates={recommendCandidates}
                  crews={crews}
                  crewMaster={crewMaster}
                  flightDate={schedule?.flightDate}
                  aircraftType={aircraftType}
                  selectedPic={selectedPic}
                  selectedSic={selectedSic}
                  onSelect={handleRecommendSelect}
                />
              </ScrollArea>
              {/* 선택 확정 버튼 */}
              <div className="mt-2 pt-2 border-t shrink-0">
                <Button
                  className="w-full"
                  onClick={handleConfirmRecommend}
                  disabled={(!selectedPic && !selectedSic) || confirmingRecommend}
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
