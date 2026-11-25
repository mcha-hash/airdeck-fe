"use client";

import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLanguage } from "@/components/layout/language-provider";
import type { Reservation } from "@/services/reservation";
import { reservationStatuses } from "./reservation-filters";

interface ReservationStatusCardsProps {
  reservations: Reservation[];
  /** 활성 status 코드. "All" 또는 undefined 면 미선택. */
  activeStatus?: string;
  /** segment 클릭 콜백. null = 해제(All), 그 외 = 해당 status 선택. */
  onStatusClick?: (status: string | null) => void;
}

// style-guide §3 ReservationContract.status 톤다운 패턴. border-r 로 segment 시각 분리.
// DRAFT=muted(중립), CONFIRMED=success(정상), EXECUTING=info(운항중), COMPLETED=purple(KEEP), CANCELED=destructive(취소)
const STATUS_BAR_COLOR: Record<string, string> = {
  DRAFT:     "bg-muted/10 text-muted-foreground border-r border-muted-foreground/20",
  CONFIRMED: "bg-success/10 text-success border-r border-success/20",
  EXECUTING: "bg-info/10 text-info border-r border-info/20",
  COMPLETED: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-r border-purple-500/20",
  CANCELED:  "bg-destructive/10 text-destructive border-r border-destructive/20",
};

export function ReservationStatusCards({
  reservations,
  activeStatus,
  onStatusClick,
}: ReservationStatusCardsProps) {
  const { t } = useLanguage();
  const total = reservations.length;
  const counts: Record<string, number> = {};
  for (const status of reservationStatuses) {
    if (status === "All") continue;
    counts[status] = reservations.filter((r) => r.status === status).length;
  }

  const interactive = !!onStatusClick;
  const hasActive = !!activeStatus && activeStatus !== "All";

  const handleSegmentClick = (status: string) => {
    if (!onStatusClick) return;
    // 토글: 이미 활성이면 해제(null), 아니면 그 status 선택
    onStatusClick(activeStatus === status ? null : status);
  };

  return (
    <div
      className="w-full flex items-stretch gap-2 min-h-9"
      data-testid="reservation-status-cards"
    >
      {/* overflow-x-auto — 세그먼트가 min-content 폭을 확보(아래)하면서 좁은 화면에서
          합계가 컨테이너 폭을 넘을 수 있어, clip 대신 가로 스크롤로 모든 세그먼트에 닿게 한다.
          h-9 고정 대신 min-h-9 로 완화 + scrollbar-thin-themed 로 클래식 스크롤바가
          세그먼트 높이를 짜부라뜨리지 않게 한다. */}
      <div className="flex-1 min-w-0 rounded-lg border border-border bg-card overflow-x-auto scrollbar-thin-themed flex">
        {total === 0 ? (
          <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">
            {t("charter-reservation.reservation-status-cards.noCharters")}
          </div>
        ) : (
          reservationStatuses
            .filter((s) => s !== "All")
            .map((status) => {
              const count = counts[status] ?? 0;
              if (count === 0) return null;
              const pct = Math.round((count / total) * 100);
              const isActive = activeStatus === status;
              return (
                <Tooltip key={status}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => handleSegmentClick(status)}
                      disabled={!interactive}
                      style={{ flexGrow: count, flexShrink: 1, flexBasis: 0 }}
                      aria-pressed={isActive}
                      className={cn(
                        // min-w-0 제거 — flex item 기본 min-width(auto=content 크기)를 0 으로
                        // 덮어써 건수가 적은 세그먼트가 라벨 없이 숫자만 남을 때까지 짜부라지던
                        // 원인. shrink 는 유지하되 라벨 전체 폭 아래로는 줄지 않게 한다(§7 배지).
                        "flex items-center justify-center gap-1.5 px-2 text-xs font-medium transition-all outline-none",
                        STATUS_BAR_COLOR[status],
                        // 양 끝 segment 는 컨테이너 round 와 맞춰 round. 마지막 segment 우측 border 제거.
                        "first:rounded-l-lg last:rounded-r-lg last:border-r-0",
                        interactive
                          ? "cursor-pointer hover:brightness-95 dark:hover:brightness-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                          : "cursor-default",
                        // 호버 시 옅은 ring 으로 클릭 가능 시그널 — 활성 ring(100%)보다 부드러운 30%.
                        // 활성 segment 는 이미 강한 ring 이라 호버 추가 안 함.
                        interactive && !isActive && "hover:ring-2 hover:ring-primary/30 hover:ring-inset",
                        // 활성 segment 강조 — ring 이 segment 의 round 를 따라감
                        isActive && "ring-2 ring-primary ring-inset",
                        // 다른 segment 활성 시 비활성은 흐리게
                        hasActive && !isActive && "opacity-40",
                      )}
                      data-testid={`status-count-${status}`}
                    >
                      <span className="truncate">{status}</span>
                      <span className="tabular-nums shrink-0">{count}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    hideArrow
                    className="bg-popover text-popover-foreground border border-border shadow-md"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold">{status}</p>
                      <p className="text-xs text-muted-foreground">
                        {count} · {pct}%
                      </p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              );
            })
        )}
      </div>
      {total > 0 && (
        <button
          type="button"
          onClick={() => onStatusClick?.(null)}
          disabled={!interactive}
          aria-pressed={interactive && !hasActive}
          className={cn(
            "rounded-lg border border-border bg-muted/50 px-3 flex items-center text-xs font-semibold shrink-0 transition-all outline-none",
            interactive
              ? "cursor-pointer hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary"
              : "cursor-default",
            // 호버 옅은 ring — 활성(=hasActive false) 일 때는 강한 ring 이 이미 있으므로 skip.
            interactive && hasActive && "hover:ring-2 hover:ring-primary/30 hover:ring-inset",
            !hasActive && interactive && "ring-2 ring-primary ring-inset",
          )}
          data-testid="status-count-all"
        >
          <span className="text-muted-foreground mr-1.5">
            {t("charter-reservation.reservation-status-cards.total")}
          </span>
          <span className="tabular-nums">{total}</span>
        </button>
      )}
    </div>
  );
}
