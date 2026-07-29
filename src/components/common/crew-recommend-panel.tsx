"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/layout/language-provider";
import { MISSION_TYPE, statusLabel, getStatusConfig } from "@/lib/status";
import {
  SINGLETON_MISSIONS,
  type CandidateInfo,
} from "@/lib/crew-candidates";
import type { Schedule } from "@/services/schedule";
import type { Crew } from "@/services/crew";

// YYYY-MM-DD 파싱 후 일수 차이 반환. 잘못된 값이면 null.
function daysDiff(from: string, to: string): number | null {
  const f = new Date(from);
  const t = new Date(to);
  if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime())) return null;
  return Math.round((t.getTime() - f.getTime()) / (1000 * 60 * 60 * 24));
}

const RECOMMEND_CAP = 8;

interface CrewRecommendPanelProps {
  candidates: Record<string, CandidateInfo[]>;
  crews: Schedule["crew"];
  crewMaster: Crew[];
  flightDate: string | undefined;
  mission: string;
  selected: string;
  onSelect: (employeeNo: string) => void;
}

/**
 * 좌석(mission)별 승무원 후보를 순위·근거와 함께 나열하는 선택 패널.
 * 순위는 computeCandidatesByRole 이 계산한 순서 그대로(겹침 없음 → 최근 30일 비행시간 적은 순).
 */
export function CrewRecommendPanel({
  candidates,
  crews,
  crewMaster,
  flightDate,
  mission,
  selected,
  onSelect,
}: CrewRecommendPanelProps) {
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
  const isSingleton = SINGLETON_MISSIONS.has(mission);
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
