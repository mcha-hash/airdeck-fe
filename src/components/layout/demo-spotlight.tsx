"use client";

import * as React from "react";

// 시연 흐름 바(demo-flow-bar.tsx) 전용 스포트라이트 오버레이.
// 화면 전체를 40% 어둡게 덮고 지목된 대상 위치만 구멍을 뚫어 밝게 남긴다.
// 대상 지목은 CSS 셀렉터 문자열로만 받는다 — 화면마다 새 속성을 심지 않기 위함.
// 구멍 옆에는 설명 말풍선을 띄운다. 번역은 호출부가 끝내서 detailText 로 넘긴다
// — 이 컴포넌트는 LangMap 을 모른다.

interface DemoSpotlightProps {
  /** 지목할 대상의 CSS 셀렉터. null 이면 꺼진 상태(렌더 없음). */
  target: string | null;
  /** 이미 번역된 한 줄 설명. 없으면 말풍선을 띄우지 않는다. */
  detailText?: string | null;
  /** Esc 키로 닫힐 때 호출된다. 켜고 끄는 상태 자체는 호출부가 관리한다. */
  onClose: () => void;
}

interface HoleRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CalloutSize {
  width: number;
  height: number;
}

type CalloutSide = "bottom" | "top" | "right" | "left";

// 대상보다 살짝 크게 뚫어 잘려 보이지 않도록 하는 여백.
const HOLE_PADDING = 8;

// 구멍과 말풍선 사이 간격.
const CALLOUT_GAP = 12;

// 말풍선을 뷰포트 가장자리에 붙이지 않기 위한 최소 여백.
const CALLOUT_VIEWPORT_MARGIN = 16;

// 시연 바(bottom-4 에 뜨는 배지 목록 + 캡션 카드)가 화면 하단에서 차지하는
// 대략적인 세로 공간. "아래" 후보 배치 시 이 영역과 겹치지 않도록 가용 공간에서 뺀다.
const DEMO_BAR_RESERVED_PX = 220;

// 실측 전 첫 프레임에 쓰는 말풍선 크기 추정치. max-w-sm(24rem) 카드에
// 한두 줄 문구가 들어갔을 때의 대략적인 크기다.
const ESTIMATED_CALLOUT_SIZE: CalloutSize = { width: 320, height: 96 };

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * 구멍 위치를 기준으로 말풍선이 놓일 자리를 고른다.
 * jsdom 은 레이아웃이 없어 getBoundingClientRect 가 항상 0 을 돌려주므로,
 * DOM 을 거치지 않고도 배치 로직을 단위 테스트할 수 있도록 순수 함수로 분리했다.
 *
 * 후보 순서는 아래 → 위 → 오른쪽 → 왼쪽이며, 말풍선이 들어갈 공간이 있는 첫
 * 후보를 채택한다. 어느 쪽도 맞지 않으면 "아래"로 폴백한다. 채택된 좌표는
 * 뷰포트 안으로 클램프한다(가장자리 CALLOUT_VIEWPORT_MARGIN 여백 유지).
 */
export function pickCalloutPosition(args: {
  hole: HoleRect;
  viewport: { width: number; height: number };
  callout: CalloutSize;
  reservedBottom: number;
}): { top: number; left: number; side: CalloutSide } {
  const { hole, viewport, callout, reservedBottom } = args;

  const spaceBelow = viewport.height - reservedBottom - (hole.top + hole.height);
  const spaceAbove = hole.top;
  const spaceRight = viewport.width - (hole.left + hole.width);
  const spaceLeft = hole.left;

  const centerLeft = hole.left + hole.width / 2 - callout.width / 2;
  const centerTop = hole.top + hole.height / 2 - callout.height / 2;

  const candidates: Array<{ side: CalloutSide; fits: boolean; top: number; left: number }> = [
    {
      side: "bottom",
      fits: spaceBelow >= callout.height + CALLOUT_GAP,
      top: hole.top + hole.height + CALLOUT_GAP,
      left: centerLeft,
    },
    {
      side: "top",
      fits: spaceAbove >= callout.height + CALLOUT_GAP,
      top: hole.top - CALLOUT_GAP - callout.height,
      left: centerLeft,
    },
    {
      side: "right",
      fits: spaceRight >= callout.width + CALLOUT_GAP,
      top: centerTop,
      left: hole.left + hole.width + CALLOUT_GAP,
    },
    {
      side: "left",
      fits: spaceLeft >= callout.width + CALLOUT_GAP,
      top: centerTop,
      left: hole.left - CALLOUT_GAP - callout.width,
    },
  ];

  const picked = candidates.find((candidate) => candidate.fits) ?? candidates[0];

  return {
    side: picked.side,
    top: clamp(
      picked.top,
      CALLOUT_VIEWPORT_MARGIN,
      viewport.height - CALLOUT_VIEWPORT_MARGIN - callout.height
    ),
    left: clamp(
      picked.left,
      CALLOUT_VIEWPORT_MARGIN,
      viewport.width - CALLOUT_VIEWPORT_MARGIN - callout.width
    ),
  };
}

export function DemoSpotlight({ target, detailText, onClose }: DemoSpotlightProps) {
  const [rect, setRect] = React.useState<HoleRect | null>(null);
  // 호출부가 인라인 화살표를 넘기므로 매 렌더 새 함수다. 이걸 의존성에 그대로 두면
  // 렌더마다 이펙트가 다시 돌아 scrollIntoView 가 반복 호출된다 — ref 로 고정한다.
  // (렌더 중 ref 쓰기는 React Compiler lint 가 막으므로 이펙트에서 갱신한다.)
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  });

  React.useEffect(() => {
    if (!target) {
      setRect(null);
      return;
    }

    const el = document.querySelector(target);
    if (!el) {
      setRect(null);
      return;
    }

    // 대상이 화면 밖일 수 있으므로 먼저 보이는 위치로 옮긴다.
    // behavior: "auto" (즉시) — smooth 로 하면 스크롤이 끝나기 전에 좌표를
    // 읽어버려 구멍이 잠깐 엉뚱한 곳에 그려진다.
    el.scrollIntoView({ block: "center", behavior: "auto" });

    const readRect = () => {
      // 대상이 화면에서 사라졌는데(패널 접힘·목록 갱신 등) 딤만 남으면 시연 중
      // 손쓸 방법이 없다. 떨어져 나간 요소면 스포트라이트 자체를 닫는다.
      if (!el.isConnected) {
        onCloseRef.current();
        return;
      }
      const r = el.getBoundingClientRect();
      setRect({
        top: r.top - HOLE_PADDING,
        left: r.left - HOLE_PADDING,
        width: r.width + HOLE_PADDING * 2,
        height: r.height + HOLE_PADDING * 2,
      });
    };
    readRect();

    // 딤이 크게 보이므로 스크롤·리사이즈로 어긋나면 바로 티가 난다.
    // rAF 로 스로틀해 스크롤 중 과도한 재계산을 막는다.
    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        readRect();
      });
    };

    window.addEventListener("scroll", scheduleUpdate, true);
    window.addEventListener("resize", scheduleUpdate);
    // 창 크기와 무관한 레이아웃 변화(패널 접기·리사이즈 핸들 드래그·목록 로딩)에도
    // 구멍이 따라가야 한다. 대상 자신과 그 부모를 함께 본다.
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(el);
    if (el.parentElement) observer.observe(el.parentElement);

    return () => {
      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      observer.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [target]);

  React.useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target]);

  // 말풍선 크기 2-pass 측정: 첫 프레임은 추정치로 배치하고, 실제 렌더된 크기를
  // 재서 반영한다(문구 길이에 따라 카드 폭·줄바꿈이 달라지기 때문). 아직 실측 전
  // (calloutMeasured=false) 이면 잘못된 크기로 잠깐 보이지 않도록 감춘다.
  const [calloutSize, setCalloutSize] = React.useState<CalloutSize>(ESTIMATED_CALLOUT_SIZE);
  const [calloutMeasured, setCalloutMeasured] = React.useState(false);
  const calloutRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!rect || !detailText) {
      setCalloutMeasured(false);
      return;
    }
    const el = calloutRef.current;
    if (!el) return;
    const measured = el.getBoundingClientRect();
    setCalloutSize((prev) =>
      prev.width === measured.width && prev.height === measured.height
        ? prev
        : { width: measured.width, height: measured.height }
    );
    setCalloutMeasured(true);
  }, [rect, detailText]);

  if (!target || !rect) return null;

  const calloutPosition = detailText
    ? pickCalloutPosition({
        hole: rect,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        callout: calloutSize,
        reservedBottom: DEMO_BAR_RESERVED_PX,
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-[45] animate-in fade-in pointer-events-none duration-200 motion-reduce:animate-none"
      data-testid="demo-spotlight"
    >
      {/*
        구멍 뚫기: 대상 위치의 투명 박스에 9999px 짜리 box-shadow 를 둘러
        나머지 화면 전체를 40% 검정으로 덮는 고전적인 spotlight 기법.
        오버레이 자체는 pointer-events: none 이라 발표자가 화면을 계속 조작할 수 있다.
      */}
      {/*
        링과 딤을 한 box-shadow 에 함께 쓴다. Tailwind 의 ring-* 도 box-shadow 라
        인라인 style 로 딤을 주면 클래스 쪽 링이 통째로 덮여 사라진다.
      */}
      <div
        className="absolute rounded-xl"
        style={{
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          boxShadow: "0 0 0 2px var(--ring), 0 0 0 9999px rgb(0 0 0 / 0.4)",
        }}
      />

      {calloutPosition && (
        <div
          ref={calloutRef}
          className="absolute max-w-sm animate-in fade-in rounded-lg border border-border bg-popover p-3 text-base leading-relaxed text-popover-foreground shadow-lg duration-200 motion-reduce:animate-none"
          style={{
            top: calloutPosition.top,
            left: calloutPosition.left,
            // pointer-events 는 부모(fixed inset-0 pointer-events-none)에서
            // 그대로 상속된다 — 발표자가 화면을 계속 조작할 수 있어야 하므로
            // 여기서 별도로 auto 로 되돌리지 않는다.
            visibility: calloutMeasured ? "visible" : "hidden",
          }}
          data-testid="demo-spotlight-callout"
        >
          {detailText}
        </div>
      )}
    </div>
  );
}
