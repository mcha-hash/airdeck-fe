"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import type {
  PresentationCursor,
  PresentationHighlight,
} from "@/store/use-presentation-store";

// 프레젠테이션의 "어디를 조작하는가" 표시 — 대상 강조와 가상 커서.
// 둘 다 pointer-events 가 없어 실제 화면 조작을 가로막지 않는다.
// 색은 빨강(--presentation-accent)이다 — 앱의 기본색(파랑)으로 하면 버튼·선택 표시와
// 섞여 어디를 가리키는지 묻힌다.

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const HOLE_PADDING = 6;

/**
 * 요소의 화면 좌표를 매 프레임 따라간다. 재생 중에는 스크롤·패널 펼침·목록 로딩으로
 * 대상이 계속 움직이므로 이벤트를 골라 듣는 것보다 프레임마다 읽는 편이 빠짐이 없다.
 * 화면 밖으로 나간 부분은 잘라낸다(탭 패널처럼 화면보다 긴 대상).
 */
export function useElementRect(el: HTMLElement | null): Rect | null {
  const [rect, setRect] = React.useState<Rect | null>(null);

  React.useEffect(() => {
    if (!el) {
      setRect(null);
      return;
    }
    let frame = 0;
    const read = () => {
      frame = requestAnimationFrame(read);
      if (!el.isConnected) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const top = Math.max(r.top - HOLE_PADDING, 4);
      const left = Math.max(r.left - HOLE_PADDING, 4);
      const bottom = Math.min(r.bottom + HOLE_PADDING, window.innerHeight - 4);
      const right = Math.min(r.right + HOLE_PADDING, window.innerWidth - 4);
      const next = { top, left, width: right - left, height: bottom - top };
      setRect((prev) =>
        prev &&
        Math.abs(prev.top - next.top) < 0.5 &&
        Math.abs(prev.left - next.left) < 0.5 &&
        Math.abs(prev.width - next.width) < 0.5 &&
        Math.abs(prev.height - next.height) < 0.5
          ? prev
          : next,
      );
    };
    read();
    return () => cancelAnimationFrame(frame);
  }, [el]);

  return rect;
}

interface HighlightProps {
  rect: Rect | null;
  variant: PresentationHighlight;
  /** 상자 위에 붙는 꼬리표 ("누를 곳" · "결과"). 없으면 붙이지 않는다. */
  tag?: string | null;
}

/**
 * 조작 대상 강조.
 * - dim: 대상만 밝게 남기고 나머지를 어둡게
 * - ring: 화면은 그대로, 대상에 굵은 테두리만
 * - zoom: dim + 테두리가 바깥에서 조여 들며 대상을 짚는다
 * 테두리는 네 변 모두에 두른다(한쪽 변만 칠하는 강조는 쓰지 않는다 — docs/16 §8).
 */
export function PresentationHighlightBox({ rect, variant, tag }: HighlightProps) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  const dimmed = variant !== "ring";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[55] print:hidden"
      data-testid="presentation-highlight"
      aria-hidden
    >
      <div
        className="absolute rounded-xl transition-[top,left,width,height] duration-300 ease-out motion-reduce:transition-none"
        style={{
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          boxShadow: dimmed
            ? "0 0 0 3px var(--presentation-accent), 0 0 0 7px color-mix(in oklab, var(--presentation-accent) 30%, transparent), 0 0 0 9999px rgb(0 0 0 / 0.5)"
            : "0 0 0 3px var(--presentation-accent), 0 0 0 7px color-mix(in oklab, var(--presentation-accent) 30%, transparent), 0 0 24px 8px color-mix(in oklab, var(--presentation-accent) 35%, transparent)",
        }}
      />
      {tag && (
        // 상자 왼쪽 위 모서리에 걸친다. 화면 위쪽에 붙은 대상은 상자 안쪽으로 내린다.
        <span
          className="absolute rounded-md bg-[var(--presentation-accent)] px-2 py-0.5 text-sm font-bold text-white shadow-md transition-[top,left] duration-300 ease-out motion-reduce:transition-none"
          style={{ top: rect.top >= 30 ? rect.top - 28 : rect.top + 6, left: rect.left + 6 }}
          data-testid="presentation-highlight-tag"
        >
          {tag}
        </span>
      )}
      {variant === "zoom" && (
        // 대상이 바뀔 때마다 다시 재생되도록 좌표를 key 로 쓴다.
        <div
          key={`${Math.round(rect.top)}-${Math.round(rect.left)}-${Math.round(rect.width)}`}
          className="presentation-focus-in absolute rounded-xl border-2 border-[var(--presentation-accent)]"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}
    </div>
  );
}

interface CursorProps {
  /** 커서 끝(누르는 지점)의 화면 좌표. null 이면 숨긴다. */
  point: { x: number; y: number } | null;
  /** 이동에 걸리는 시간(ms) — 실행기가 거리에 맞춰 정한다. */
  moveMs: number;
  /** 누르는 순간. 파동을 보여준다. */
  pressing: boolean;
  /** 방금 누른 자리. 커서가 떠난 뒤에도 눌렀던 곳을 표시해 둔다. */
  clickMark: { x: number; y: number } | null;
  variant: PresentationCursor;
  /** 커서 옆 이름표 문구 (label 방식에서만 쓴다). */
  label: string | null;
}

/** 가상 커서. 실제 마우스 대신 화면 위를 움직이며 조작 위치를 보여준다. */
export function PresentationCursorMark({
  point,
  moveMs,
  pressing,
  clickMark,
  variant,
  label,
}: CursorProps) {
  if (!point) return null;

  return (
    <>
    {clickMark && (
      <span
        className="presentation-click-mark pointer-events-none fixed left-0 top-0 z-[64] -ml-5 -mt-5 size-10 rounded-full border-[3px] border-[var(--presentation-accent)] print:hidden"
        style={{ transform: `translate3d(${clickMark.x}px, ${clickMark.y}px, 0)` }}
        data-testid="presentation-click-mark"
        aria-hidden
      />
    )}
    <div
      className="pointer-events-none fixed left-0 top-0 z-[65] print:hidden"
      style={{
        transform: `translate3d(${point.x}px, ${point.y}px, 0)`,
        transition: `transform ${moveMs}ms cubic-bezier(0.22, 0.8, 0.24, 1)`,
      }}
      data-testid="presentation-cursor"
      aria-hidden
    >
      {/* 누르는 순간의 파동 — 커서 끝을 중심으로 퍼진다. */}
      {pressing && (
        <>
          <span className="presentation-ripple absolute -left-8 -top-8 size-16 rounded-full border-4 border-[var(--presentation-accent)]" />
          <span className="presentation-ripple absolute -left-8 -top-8 size-16 rounded-full bg-[color-mix(in_oklab,var(--presentation-accent)_30%,transparent)] [animation-delay:90ms]" />
        </>
      )}

      {variant === "dot" ? (
        <span
          className={cn(
            "absolute -left-3.5 -top-3.5 size-7 rounded-full border-[3px] border-white bg-[var(--presentation-accent)] shadow-[0_0_0_6px_color-mix(in_oklab,var(--presentation-accent)_30%,transparent),0_4px_12px_rgb(0_0_0/0.4)] transition-transform duration-150",
            pressing && "scale-75",
          )}
        />
      ) : (
        <svg
          width="34"
          height="34"
          viewBox="0 0 34 34"
          className={cn(
            "absolute left-0 top-0 drop-shadow-[0_3px_6px_rgb(0_0_0/0.45)] transition-transform duration-150 [transform-origin:0_0]",
            pressing && "scale-90",
          )}
        >
          <path
            d="M2.5 2.5 L2.5 26 L9.2 19.8 L13.6 30.2 L18.4 28.1 L14 18 L23.2 18 Z"
            fill="#ffffff"
            stroke="#0b1220"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {variant === "label" && label && (
        <span
          className={cn(
            "absolute top-7 whitespace-nowrap rounded-full border border-white/70 bg-[var(--presentation-accent)] px-3 py-1 text-sm font-semibold text-white shadow-lg",
            // 화면 오른쪽 끝 근처에서는 이름표를 커서 왼쪽에 붙여 잘리지 않게 한다.
            point.x > window.innerWidth - 260 ? "right-2" : "left-7",
          )}
        >
          {label}
        </span>
      )}
    </div>
    </>
  );
}
