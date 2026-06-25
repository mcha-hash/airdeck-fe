"use client";

import * as React from "react";
import { createPortal } from "react-dom";

interface RectSnapshot {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface DailyLogFlyGhostProps {
  /** 애니메이션 출발 rect (마운트 시 스냅샷, 이후 변경 무시) */
  sourceRect: DOMRect;
  /** 애니메이션 도착 rect (마운트 시 스냅샷, 이후 변경 무시) */
  targetRect: DOMRect;
  onDone: () => void;
}

/** DOMRect → plain 객체 변환 (마운트 시 1회 스냅샷용) */
function snapRect(r: DOMRect): RectSnapshot {
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function DailyLogFlyGhost({
  sourceRect,
  targetRect,
  onDone,
}: DailyLogFlyGhostProps) {
  const divRef = React.useRef<HTMLDivElement>(null);

  // 마운트 시 rect 스냅샷을 primitive 값으로 고정 — effect deps 추적 가능
  const [src] = React.useState<RectSnapshot>(() => snapRect(sourceRect));
  const [tgt] = React.useState<RectSnapshot>(() => snapRect(targetRect));

  React.useEffect(() => {
    // 폭/높이 0이면 즉시 완료
    if (src.width === 0 || src.height === 0) {
      onDone();
      return;
    }

    const el = divRef.current;
    if (!el) {
      onDone();
      return;
    }

    // transform-origin = top-left 기준. 출발 box 를 도착 box 에 정확히 포개도록
    // 위치(translate)와 크기(scaleX/scaleY)를 함께 보간 → 우측 영역을 꽉 채우며 도착.
    const dx = tgt.left - src.left;
    const dy = tgt.top - src.top;
    const sx = tgt.width / src.width;
    const sy = tgt.height / src.height;

    const anim = el.animate(
      [
        { transform: "translate(0px, 0px) scale(1, 1)", opacity: 0.85, offset: 0 },
        { opacity: 0.5, offset: 0.7 },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          opacity: 0,
          offset: 1,
        },
      ],
      {
        duration: 420,
        easing: "cubic-bezier(.4,0,.2,1)",
        fill: "forwards",
      },
    );

    anim.onfinish = onDone;

    return () => {
      anim.cancel();
    };
  }, [src.width, src.height, src.left, src.top, tgt.left, tgt.top, tgt.width, tgt.height, onDone]);

  return createPortal(
    <div
      ref={divRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        top: src.top,
        left: src.left,
        width: src.width,
        height: src.height,
        transformOrigin: "top left",
        pointerEvents: "none",
        zIndex: 9999,
      }}
      className="rounded-lg border border-primary/40 bg-primary/10 dark:bg-primary/20 shadow-lg"
    />,
    document.body,
  );
}
