"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** getTripRun/TripRail 이 요구하는 최소 형태 — tripId 만 있으면 어떤 렌더 배열이든(Schedule,
 * LegAssignPlan 등) 재사용 가능. schedule-list-panel.tsx 에서 공용 위치로 승격(동작 변경 없음). */
export interface TripRunPosition {
  inTrip: boolean;
  isStart: boolean;
  isEnd: boolean;
}

/** 렌더 배열 내 앞/뒤 원소의 tripId 를 비교해 연결편 런(run)에서의 위치를 판정.
 * 배열 인접 기반이라 레그가 흩어져 렌더되면 자동으로 단독 취급되어 레일이 안 그려진다(안전 degrade). */
export function getTripRun<T extends { tripId?: string | null }>(
  list: T[],
  i: number,
): TripRunPosition {
  const s = list[i];
  if (!s?.tripId) return { inTrip: false, isStart: false, isEnd: false };
  return {
    inTrip: true,
    isStart: list[i - 1]?.tripId !== s.tripId,
    isEnd: list[i + 1]?.tripId !== s.tripId,
  };
}

/** 연결편 이티너러리 레일 — 하나의 연속된 여정 척추(spine).
 * 콜사인 <td> 직속(relative)으로 렌더해야 border-collapse gap=0 특성으로 위/아래 행 레일과 맞닿아 하나의 연속선처럼 보인다.
 * (col.cell 내부 overflow-hidden 접기 div 안에 두면 클리핑되어 끊김)
 * 노드는 시작=채운 원 / 종료=속 빈 원 / 중간=아래 화살표(∨)로, 중간 노드가 여정의 진행 방향(아래로)을
 * 가리켜 "하나의 여정 + 흐름"으로 읽힌다 — 세로선은 노드 사이에서 끊기지 않고 그대로 이어진다. */
export function TripRail({
  pos,
  visible,
}: {
  pos: TripRunPosition;
  visible: boolean;
}) {
  // 단독 leg(앞뒤 모두 다른 trip) 는 이을 대상이 없어 레일 생략 — 기존 트립칩만 노출.
  if (!pos.inTrip || !visible || (pos.isStart && pos.isEnd)) return null;
  const isMiddle = !pos.isStart && !pos.isEnd;
  return (
    <>
      {/* 세로 레일 — 시작 leg 는 중앙부터 아래로, 종료 leg 는 위에서 중앙까지, 중간 leg 는 관통.
          인접 행과 border-collapse gap=0 으로 맞닿아 끊김 없이 하나의 선으로 이어진다. */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-2 w-px -translate-x-1/2 bg-info/50",
          pos.isStart
            ? "top-1/2 bottom-0"
            : pos.isEnd
              ? "top-0 bottom-1/2"
              : "top-0 bottom-0",
        )}
      />
      {/* 노드 — 행 중앙. 시작=채운 원, 종료=속 빈 원(링), 중간=아래 화살표(진행 방향). */}
      {isMiddle ? (
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 text-info"
          strokeWidth={2.5}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute left-2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full",
            pos.isStart && "size-2 bg-info",
            pos.isEnd && "size-2 border border-info bg-background",
          )}
        />
      )}
    </>
  );
}
