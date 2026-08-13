"use client";

import * as React from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Loader2,
  Pencil,
  RotateCcw,
  Wand2,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CrewRecommendPanel } from "@/components/common/crew-recommend-panel";
import { CrewCombobox } from "@/components/common/domain-comboboxes";
import { TripRail, getTripRun } from "@/components/common/trip-rail";
import { useLanguage } from "@/components/layout/language-provider";
import { MISSION_TYPE, getStatusConfig } from "@/lib/status";
import { cn } from "@/lib/utils";
import {
  assignCrew,
  removeCrew,
  scheduleKeys,
  type Schedule,
} from "@/services/schedule";
import type { Crew } from "@/services/crew";
import {
  planDayAutoAssign,
  type AutoAssignAction,
  type DayAutoAssignPlan,
  type SeatOverride,
  type SeatPlanCell,
} from "@/lib/crew-auto-assign-day";
import { L } from "@/lib/i18n/common";

// 배정/해제 API 호출 동시성 상한 — maxTryPerSeat × N 직렬 호출로 느려지는 것을 막는다.
const CONCURRENCY = 4;

/** items 를 limit 개씩 동시에 처리 + 완료마다 onProgress 콜백(in-place 토스트 갱신용). */
async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  let cursor = 0;
  let done = 0;
  const total = items.length;
  async function runOne() {
    while (cursor < items.length) {
      const item = items[cursor++];
      try {
        await worker(item);
      } finally {
        done += 1;
        onProgress?.(done, total);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => runOne()),
  );
}

interface CrewAutoAssignDayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dateLabel: string;
  daySchedules: Schedule[];
  crewMaster: Crew[];
}

type Phase = "preview" | "applying" | "done";

/** 좌석 편집 팝오버 — 계산된 후보(CandidateInfo[])를 CrewRecommendPanel(compact) 로 그대로 재사용해
 * 자격/가용성/동승금지 배지를 다른 화면과 동일하게 보여준다. 선택 즉시 override 로 반영(재계산은
 * 순수 함수라 API 호출 없음) 하므로 별도 "확정" 버튼 없이 클릭 한 번으로 닫힌다.
 * 순위 목록(compact)은 상위 8명만 보여주므로(RECOMMEND_CAP) 그 밖 인원은 상단 CrewCombobox 검색으로 지정한다.
 * 전체 콘텐츠 높이를 고정 상한으로 캡핑 + flex-1 ScrollArea 로 감싸 다이얼로그 하단 액션 바를
 * 덮지 않게 하고, collisionBoundary 로 다이얼로그 안에 머물도록 유도한다. */
function SeatEditPopover({
  cell,
  seat,
  legLabel,
  crewMaster,
  flightDate,
  collisionBoundary,
  onPick,
  children,
}: {
  cell: SeatPlanCell;
  seat: "C" | "F";
  legLabel: string;
  crewMaster: Crew[];
  flightDate: string | undefined;
  collisionBoundary: HTMLElement | null;
  onPick: (employeeNo: string | null) => void;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = React.useState(false);
  const bannerReason = cell.kind === "unassignable" ? cell.reason : cell.warning;
  const committedSet = new Set(cell.committedSnapshot ?? []);
  // 동승 금지 배지 계산용 합성 crew 목록 — 이 좌석을 결정하는 시점까지 당일 확정된 인원(committedSnapshot).
  const committedCrews: Schedule["crew"] = Array.from(committedSet).map(
    (empNo) => ({ crewId: empNo }),
  );
  // 검색 콤보박스용 동승 금지 경고 사번 — crew-assign-mini-dialog 의 양방향 판정과 동일 규칙.
  const committedHatecrewUnion = new Set<string>();
  for (const c of crewMaster) {
    if (c.employeeNo && committedSet.has(c.employeeNo)) {
      for (const hc of c.hatecrew ?? []) committedHatecrewUnion.add(hc);
    }
  }
  const hatecrewWarnKeys = crewMaster
    .filter(
      (c) =>
        c.employeeNo &&
        !committedSet.has(c.employeeNo) &&
        ((c.hatecrew ?? []).some((hc) => committedSet.has(hc)) ||
          committedHatecrewUnion.has(c.employeeNo)),
    )
    .map((c) => c.employeeNo!);

  const pick = (empNo: string | null) => {
    onPick(empNo);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        data-testid="crew-auto-assign-seat-popover"
        side="bottom"
        align="start"
        avoidCollisions
        collisionPadding={8}
        collisionBoundary={collisionBoundary}
        // Radix 가 collisionBoundary 기준으로 계산한 실제 가용 높이(--radix-popover-content-available-height)
        // 를 그대로 상한으로 쓴다 — flip/shift 만으로는 앵커가 표 상단에 가까울 때(위·아래 모두 공간
        // 부족) footer 를 덮는 걸 막지 못해, 콘텐츠 자체를 가용 공간에 맞춰 줄여야 한다.
        // h-*(고정 height, max-h 아님) 이어야 하는 이유: max-height 만 주면 이 flex 컨테이너의
        // main size 가 CSS 상 "indefinite" 로 남아, 자식 ScrollArea(flex-1) 는 실제로 픽셀 높이를
        // 받아도 그 안의 Radix Viewport(height:100%) 가 그 값을 "definite" 로 취급하지 못해 콘텐츠가
        // 부모를 벗어나며 스크롤이 걸리지 않는다(실측: rootClientHeight=186px 인데 viewport=310px).
        className="w-80 h-[min(var(--radix-popover-content-available-height,60vh),60vh,26rem)] flex flex-col overflow-hidden p-0"
      >
        <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-2 border-b border-border">
          <span className="text-xs font-medium text-muted-foreground truncate">
            {legLabel}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs shrink-0 text-muted-foreground hover:text-destructive"
            onClick={() => pick(null)}
          >
            {t({ ko: "비우기", en: "Clear" })}
          </Button>
        </div>
        {bannerReason && (
          <p className="shrink-0 flex items-start gap-1 px-2.5 py-1.5 text-xs text-warning border-b border-border">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-px" />
            <span>{t(bannerReason)}</span>
          </p>
        )}
        <div className="shrink-0 p-2 border-b border-border">
          <CrewCombobox
            value=""
            onChange={(empNo) => {
              if (empNo) pick(empNo);
            }}
            missionFilter={seat}
            warnEmployeeNos={hatecrewWarnKeys}
            placeholder={t({ ko: "이름/사번으로 검색", en: "Search name/ID" })}
            className="h-8 text-xs"
          />
        </div>
        <ScrollArea className="flex-1 min-h-0 px-2 pb-2">
          <CrewRecommendPanel
            compact
            candidates={{ [seat]: cell.candidates ?? [] }}
            crews={committedCrews}
            crewMaster={crewMaster}
            flightDate={flightDate}
            mission={seat}
            selected=""
            onSelect={pick}
          />
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

export function CrewAutoAssignDayDialog({
  open,
  onOpenChange,
  dateLabel,
  daySchedules,
  crewMaster,
}: CrewAutoAssignDayDialogProps) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  // 좌석 편집 팝오버의 collisionBoundary — 표 영역(테이블 스크롤 컨테이너)으로 한정해 다이얼로그
  // 하단 액션 바(footer)를 덮지 않게 한다. DialogContent 전체를 경계로 주면 footer 도 그 안에
  // 포함돼(footer 는 별도 element 라 Radix 가 모름) 겹침을 막지 못한다. ref.current 를 렌더 중
  // 직접 읽지 않도록(react-hooks/refs) state 로 보관.
  const [tableAreaEl, setTableAreaEl] = React.useState<HTMLDivElement | null>(null);

  // 다이얼로그가 열리는 시점의 스냅샷으로 입력을 고정한다 — 적용 중 배경 refetch 로 daySchedules 가
  // 갱신되면(방금 채운 좌석이 반영됨) 재계산 시 legs 가 사라져 "적용됨" 요약 화면이 깨진다.
  const [snapshot, setSnapshot] = React.useState<{
    daySchedules: Schedule[];
    crewMaster: Crew[];
  } | null>(null);
  // 사용자가 좌석별로 직접 지정/비운 값 — planDayAutoAssign 순수 재계산에 그대로 주입한다(API 0콜).
  const [overrides, setOverrides] = React.useState<SeatOverride[]>([]);
  const [phase, setPhase] = React.useState<Phase>("preview");
  const [progress, setProgress] = React.useState({ done: 0, total: 0 });
  const [appliedActions, setAppliedActions] = React.useState<AutoAssignAction[]>([]);
  const [failedActions, setFailedActions] = React.useState<AutoAssignAction[]>([]);
  const [undoing, setUndoing] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setSnapshot({ daySchedules, crewMaster });
    setOverrides([]);
    setPhase("preview");
    setProgress({ done: 0, total: 0 });
    setAppliedActions([]);
    setFailedActions([]);
    // open 트리거에서만 스냅샷 고정 — 적용 중 배경 refetch 로 daySchedules 가 바뀌어도 재계산하지 않는다.
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // 순수 재계산 — overrides 가 바뀔 때마다 스냅샷을 다시 계획한다(API 호출 없음).
  const plan: DayAutoAssignPlan | null = snapshot
    ? planDayAutoAssign({ ...snapshot, overrides })
    : null;

  const legLabelOf = (scheduleId: string) =>
    plan?.legs.find((l) => l.scheduleId === scheduleId)?.label ?? scheduleId;

  const handlePickSeat = (
    unitKey: string,
    seat: "C" | "F",
    employeeNo: string | null,
  ) => {
    setOverrides((prev) => [
      ...prev.filter((o) => !(o.unitKey === unitKey && o.seat === seat)),
      { unitKey, seat, employeeNo },
    ]);
  };

  const invalidateTouched = (actions: AutoAssignAction[]) => {
    const ids = new Set(actions.map((a) => a.scheduleId));
    for (const id of ids) {
      qc.invalidateQueries({ queryKey: scheduleKeys.crews(id) });
      qc.invalidateQueries({ queryKey: scheduleKeys.detail(id) });
    }
    qc.invalidateQueries({ queryKey: scheduleKeys.lists() });
  };

  const handleApply = async () => {
    if (!plan || plan.actions.length === 0) return;
    setPhase("applying");
    const total = plan.actions.length;
    setProgress({ done: 0, total });
    const toastId = "crew-auto-assign-day-apply";
    toast.loading(
      t({ ko: `배정 적용 중… (0/${total})`, en: `Applying… (0/${total})` }),
      { id: toastId },
    );

    const succeeded: AutoAssignAction[] = [];
    const failed: AutoAssignAction[] = [];

    await runWithConcurrency(
      plan.actions,
      CONCURRENCY,
      async (action) => {
        try {
          await assignCrew(
            action.scheduleId,
            { crewId: action.crewId, role: action.role, mission: action.mission },
            { skipErrorToast: true },
          );
          succeeded.push(action);
        } catch (err) {
          console.warn("[crew-auto-assign-day] apply failed", action, err);
          failed.push(action);
        }
      },
      (done, doneTotal) => {
        setProgress({ done, total: doneTotal });
        toast.loading(
          t({
            ko: `배정 적용 중… (${done}/${doneTotal})`,
            en: `Applying… (${done}/${doneTotal})`,
          }),
          { id: toastId },
        );
      },
    );

    invalidateTouched(plan.actions);
    setAppliedActions(succeeded);
    setFailedActions(failed);
    setPhase("done");

    if (failed.length === 0) {
      toast.success(
        t({
          ko: `${succeeded.length}건 배정을 적용했습니다.`,
          en: `Applied ${succeeded.length} assignment(s).`,
        }),
        { id: toastId },
      );
    } else if (succeeded.length === 0) {
      toast.error(
        t({
          ko: `배정 적용에 모두 실패했습니다 (${failed.map((a) => legLabelOf(a.scheduleId)).join(", ")}).`,
          en: `All assignments failed (${failed.map((a) => legLabelOf(a.scheduleId)).join(", ")}).`,
        }),
        { id: toastId },
      );
    } else {
      toast.warning(
        t({
          ko: `${succeeded.length}건 적용 · 실패: ${failed.map((a) => legLabelOf(a.scheduleId)).join(", ")}`,
          en: `${succeeded.length} applied · failed: ${failed.map((a) => legLabelOf(a.scheduleId)).join(", ")}`,
        }),
        { id: toastId },
      );
    }
  };

  const handleUndo = async () => {
    if (appliedActions.length === 0) return;
    setUndoing(true);
    const total = appliedActions.length;
    const toastId = "crew-auto-assign-day-undo";
    toast.loading(
      t({ ko: `되돌리는 중… (0/${total})`, en: `Undoing… (0/${total})` }),
      { id: toastId },
    );

    const remaining: AutoAssignAction[] = [];
    const undoFailed: AutoAssignAction[] = [];

    await runWithConcurrency(
      appliedActions,
      CONCURRENCY,
      async (action) => {
        try {
          await removeCrew(action.scheduleId, action.crewId, {
            skipErrorToast: true,
          });
        } catch (err) {
          console.warn("[crew-auto-assign-day] undo failed", action, err);
          remaining.push(action);
          undoFailed.push(action);
        }
      },
      (done, doneTotal) => {
        toast.loading(
          t({
            ko: `되돌리는 중… (${done}/${doneTotal})`,
            en: `Undoing… (${done}/${doneTotal})`,
          }),
          { id: toastId },
        );
      },
    );

    invalidateTouched(appliedActions);
    setAppliedActions(remaining);
    setUndoing(false);

    if (undoFailed.length === 0) {
      toast.success(
        t({ ko: "배정을 되돌렸습니다.", en: "Assignments undone." }),
        { id: toastId },
      );
      onOpenChange(false);
    } else {
      toast.warning(
        t({
          ko: `일부 되돌리기 실패: ${undoFailed.map((a) => legLabelOf(a.scheduleId)).join(", ")}. 다시 시도해 주세요.`,
          en: `Some undo(s) failed: ${undoFailed.map((a) => legLabelOf(a.scheduleId)).join(", ")}. Please retry.`,
        }),
        { id: toastId },
      );
    }
  };

  const seatBadgeClass = (seat: "C" | "F") =>
    getStatusConfig(MISSION_TYPE, seat).color;

  // 적용 완료 후 특정 좌석 결과(성공/실패) — "planned" 셀에만 의미가 있다.
  const resultOf = (
    scheduleId: string,
    seat: "C" | "F",
  ): "success" | "failed" | null => {
    if (phase !== "done") return null;
    if (appliedActions.some((a) => a.scheduleId === scheduleId && a.mission === seat))
      return "success";
    if (failedActions.some((a) => a.scheduleId === scheduleId && a.mission === seat))
      return "failed";
    return null;
  };

  const renderCell = (
    leg: DayAutoAssignPlan["legs"][number],
    seat: "C" | "F",
    cell: SeatPlanCell,
  ) => {
    const result = resultOf(leg.scheduleId, seat);
    // "existing" (원래부터 배정되어 이번 실행 대상이 아닌 좌석) 은 편집 범위 밖 — 읽기 전용 유지.
    const editable = phase === "preview" && cell.kind !== "existing";
    const reasonOrWarning = cell.kind === "unassignable" ? cell.reason : cell.warning;

    const inner = (
      <span className="inline-flex items-center gap-1.5">
        {cell.kind === "planned" && (
          <Badge
            variant="outline"
            className={cn("h-4 px-1 font-mono text-xs leading-none", seatBadgeClass(seat))}
          >
            {seat}
          </Badge>
        )}
        {cell.kind === "unassignable" ? (
          <span className="text-xs text-muted-foreground">-</span>
        ) : cell.kind === "cleared" ? (
          <span className="text-xs text-muted-foreground">
            {t({ ko: "비움", en: "Cleared" })}
          </span>
        ) : (
          <span className={cn("text-xs", cell.kind === "existing" && "text-muted-foreground")}>
            {cell.name ?? "-"}
          </span>
        )}
        {cell.kind === "existing" && (
          <span className="text-xs text-muted-foreground">
            ({t({ ko: "기존", en: "existing" })})
          </span>
        )}
        {cell.overridden && (
          <span className="text-xs text-muted-foreground">
            ({t({ ko: "수동", en: "manual" })})
          </span>
        )}
        {reasonOrWarning && (
          <Tooltip>
            <TooltipTrigger asChild>
              <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0" />
            </TooltipTrigger>
            <TooltipContent
              side="top"
              hideArrow
              className="bg-popover text-popover-foreground border border-border shadow-md max-w-xs"
            >
              {t(reasonOrWarning)}
            </TooltipContent>
          </Tooltip>
        )}
        {result === "success" && <Check className="h-3.5 w-3.5 text-success shrink-0" />}
        {result === "failed" && <X className="h-3.5 w-3.5 text-destructive shrink-0" />}
      </span>
    );

    if (!editable) return inner;

    return (
      <SeatEditPopover
        cell={cell}
        seat={seat}
        legLabel={`${leg.label} · ${leg.route}`}
        crewMaster={crewMaster}
        flightDate={leg.flightDate}
        collisionBoundary={tableAreaEl}
        onPick={(empNo) =>
          handlePickSeat(leg.tripId ?? leg.scheduleId, seat, empNo)
        }
      >
        <button
          type="button"
          data-testid="crew-auto-assign-seat-trigger"
          className="group inline-flex items-center gap-1 rounded-md px-1 py-0.5 -mx-1 hover:bg-accent transition-colors"
        >
          {inner}
          <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        </button>
      </SeatEditPopover>
    );
  };

  const actionCount = plan?.actions.length ?? 0;
  const unassignableCount =
    plan?.legs.reduce(
      (n, l) =>
        n + (l.c.kind === "unassignable" ? 1 : 0) + (l.f.kind === "unassignable" ? 1 : 0),
      0,
    ) ?? 0;
  // "결손 편 N건" — 같은 트립이라 동반 노출된 읽기 전용 레그는 결손이 아니므로 제외.
  const missingLegCount = plan?.legs.filter((l) => !l.readOnly).length ?? 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !undoing && phase !== "applying" && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] grid-rows-[auto_minmax(0,1fr)_auto]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Wand2 className="h-4 w-4 text-primary" />
            {t({ ko: "승무원 자동배정", en: "Crew Auto Assign" })}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {dateLabel} ·{" "}
            {t({
              ko: `결손 편 ${missingLegCount}건`,
              en: `${missingLegCount} flight(s) with missing seat(s)`,
            })}
            {phase === "preview" && plan && plan.legs.length > 0 && (
              <>
                {" · "}
                {t({
                  ko: "좌석을 클릭하면 인원을 직접 지정할 수 있습니다",
                  en: "Click a seat to assign a different crew member",
                })}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {!plan || plan.legs.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t({ ko: "결손 좌석이 없습니다.", en: "No missing seats." })}
          </p>
        ) : (
          <div ref={setTableAreaEl} className="h-full min-h-0">
            <ScrollArea className="h-full min-h-0 pr-3 [&>[data-slot=scroll-area-viewport]>div]:!block">
              <div className="pb-1">
                <div className="rounded-lg border border-border bg-background overflow-x-auto md:overflow-clip">
                  <table className="w-full text-sm border-collapse">
                    <thead className="sticky top-0 z-20 bg-muted">
                      <tr>
                        <th className="bg-muted px-2 py-1.5 text-left font-semibold text-muted-foreground text-xs border-b border-border">
                          {t({ ko: "편명", en: "Flight" })}
                        </th>
                        <th className="bg-muted px-2 py-1.5 text-left font-semibold text-muted-foreground text-xs border-b border-border">
                          {t({ ko: "노선", en: "Route" })}
                        </th>
                        <th className="bg-muted px-2 py-1.5 text-left font-semibold text-muted-foreground text-xs border-b border-border w-28">
                          C
                        </th>
                        <th className="bg-muted px-2 py-1.5 text-left font-semibold text-muted-foreground text-xs border-b border-border w-28">
                          F
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.legs.map((leg, i) => (
                        <tr
                          key={leg.scheduleId}
                          className={cn(
                            "border-b border-border last:border-0 hover:bg-muted/50 transition-colors",
                            leg.readOnly && "text-muted-foreground",
                          )}
                        >
                          {/* relative + 좌측 여백(pl-5) — TripRail 이 left-2 에 절대 위치로 그려지므로
                              텍스트와 겹치지 않게 편명 셀에 레일 전용 거터를 둔다. */}
                          <td className="relative py-1.5 pr-2 pl-5 font-mono text-xs whitespace-nowrap">
                            <TripRail pos={getTripRun(plan.legs, i)} visible />
                            {leg.label}
                          </td>
                          <td className="px-2 py-1.5 text-xs whitespace-nowrap">{leg.route}</td>
                          <td className="px-2 py-1.5">{renderCell(leg, "C", leg.c)}</td>
                          <td className="px-2 py-1.5">{renderCell(leg, "F", leg.f)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {unassignableCount > 0 && phase === "preview" && (
                  <p className="mt-2 flex items-center gap-1 text-xs text-warning">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {t({
                      ko: `${unassignableCount}개 좌석은 후보가 없어 배정되지 않습니다.`,
                      en: `${unassignableCount} seat(s) have no eligible candidate and will be skipped.`,
                    })}
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>
        )}

        <DialogFooter>
          {phase === "preview" && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {t(L.cancel)}
              </Button>
              <Button onClick={handleApply} disabled={actionCount === 0}>
                {t({ ko: `적용 (${actionCount})`, en: `Apply (${actionCount})` })}
              </Button>
            </>
          )}
          {phase === "applying" && (
            <Button disabled className="gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t({
                ko: `적용 중… (${progress.done}/${progress.total})`,
                en: `Applying… (${progress.done}/${progress.total})`,
              })}
            </Button>
          )}
          {phase === "done" && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {t({ ko: "닫기", en: "Close" })}
              </Button>
              <Button
                variant="outline"
                onClick={handleUndo}
                disabled={undoing || appliedActions.length === 0}
                className="gap-1.5"
              >
                {undoing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                {t({ ko: "되돌리기", en: "Undo" })}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
