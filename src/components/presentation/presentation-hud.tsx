"use client";

import * as React from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { MessageKey, TFn } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { pickCalloutPosition } from "@/components/layout/demo-spotlight";
import type { PresentationScenario } from "@/lib/presentation/types";
import type {
  PresentationOptions,
  PresentationStatus,
} from "@/store/use-presentation-store";
import type { Rect } from "./presentation-pointer";

// 프레젠테이션 재생 중 화면에 떠 있는 안내 — 대주제(항상 왼쪽 위) · 과정 목록 · 현재 단계
// 설명 · 조작 버튼. 배치는 세 가지(panel / bar / callout)이고 재생 중에 바꿀 수 있다.
//
// z-[60]: Radix 포털(z-50)과 강조(z-[55]) 위, 가상 커서(z-[65]) 아래.

export interface HudProps {
  scenario: PresentationScenario;
  stepIndex: number;
  status: PresentationStatus;
  options: PresentationOptions;
  /** 지금 강조 중인 대상의 화면 좌표 — 안내가 대상을 가리지 않도록 자리를 정하는 데 쓴다. */
  targetRect: Rect | null;
  /** 방금 누른 자리. 강조가 결과로 옮겨간 뒤에도 안내가 그 자리를 덮지 않게 한다. */
  clickPoint: { x: number; y: number } | null;
  t: TFn;
  onPrev: () => void;
  onNext: () => void;
  onTogglePause: () => void;
  onReplay: () => void;
  onStop: () => void;
  onBackToTopics: () => void;
  onOption: <K extends keyof PresentationOptions>(
    key: K,
    value: PresentationOptions[K],
  ) => void;
}

/** 두 사각형이 겹치는지. */
function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height
  );
}

// 안내 요소의 대략적인 자리(px). 실제 크기를 재지 않고 넉넉한 값으로 겹침만 판정한다
// — 겹치면 자리를 옮기는 것이라 조금 넓게 잡아도 손해가 없다.
const PANEL_WIDTH = 320;
const CAPTION_HEIGHT = 190;
const CAPTION_MAX_WIDTH = 880;

// 안내 카드는 앱 화면과 섞이지 않아야 한다 — 반대 색조(.presentation-surface)에 파랑 테두리
// (네 변 모두)와 짙은 그림자로 띄운다. 빨강은 쓰지 않는다: 빨강은 "지금 조작하는 곳"(커서·강조)
// 전용이다.
const CARD =
  "presentation-surface rounded-xl border-2 border-[var(--presentation-hud)] shadow-[0_12px_40px_rgb(0_0_0/0.55)]";
const ACCENT_BUTTON = "bg-[var(--presentation-hud)] text-white hover:bg-[var(--presentation-hud)] hover:brightness-110";

function Topic({ scenario, t, className }: { scenario: PresentationScenario; t: TFn; className?: string }) {
  const Icon = scenario.icon;
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)} data-testid="presentation-topic">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--presentation-hud)] text-white">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--presentation-hud)]">
          {t("presentation.eyebrow")}
        </p>
        <p className="line-clamp-2 text-base font-bold leading-tight text-popover-foreground">
          {t(scenario.title)}
        </p>
      </div>
    </div>
  );
}

function StepList({ scenario, stepIndex, finished, t }: { scenario: PresentationScenario; stepIndex: number; finished: boolean; t: TFn }) {
  const currentRef = React.useRef<HTMLLIElement>(null);
  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest" });
  }, [stepIndex]);

  return (
    <ol className="flex max-h-[52vh] flex-col gap-1 overflow-y-auto pr-1" data-testid="presentation-steps">
      {scenario.steps.map((step, index) => {
        const done = finished || index < stepIndex;
        const current = !finished && index === stepIndex;
        return (
          <li
            key={index}
            ref={current ? currentRef : undefined}
            aria-current={current ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md border px-2 py-1.5 text-sm transition-colors",
              current
                ? "border-[var(--presentation-hud)] bg-[color-mix(in_oklab,var(--presentation-hud)_12%,transparent)] font-semibold text-popover-foreground"
                : "border-transparent",
              done && "text-muted-foreground",
              !done && !current && "text-muted-foreground/70",
            )}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
                current && "bg-[var(--presentation-hud)] text-white",
                done && "bg-[color-mix(in_oklab,var(--presentation-hud)_20%,transparent)] text-[var(--presentation-hud)]",
                !done && !current && "border border-border",
              )}
            >
              {done ? <Check className="size-3" /> : index + 1}
            </span>
            <span className="truncate">{t(step.title)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** 단계 수만큼 칸이 나뉜 진행 막대. */
function Progress({ total, stepIndex, finished }: { total: number; stepIndex: number; finished: boolean }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors duration-300",
            finished || index <= stepIndex ? "bg-[var(--presentation-hud)]" : "bg-border",
          )}
        />
      ))}
    </div>
  );
}

type Choice<V> = { value: V; label: MessageKey };

function Segmented<V extends string | number>({ label, value, choices, onChange, t }: { label: MessageKey; value: V; choices: Choice<V>[]; onChange: (value: V) => void; t: TFn }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">{t(label)}</span>
      <div className="flex overflow-hidden rounded-md border border-border" role="radiogroup" aria-label={t(label)}>
        {choices.map((choice) => {
          const active = choice.value === value;
          return (
            <button
              key={String(choice.value)}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(choice.value)}
              className={cn(
                "cursor-pointer px-2.5 py-1 text-xs transition-colors",
                active
                  ? "bg-[var(--presentation-hud)] font-semibold text-white"
                  : "text-muted-foreground hover:bg-muted hover:text-popover-foreground",
              )}
            >
              {t(choice.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 화면 방식 고르기 — 주제 목록 화면과 재생 중 안내가 같이 쓴다. */
export function PresentationStyleOptions({ options, onOption, t }: Pick<HudProps, "options" | "onOption" | "t">) {
  return (
    <div className="flex flex-col gap-2" data-testid="presentation-style-options">
      <Segmented
        label="presentation.option.layout"
        value={options.layout}
        onChange={(v) => onOption("layout", v)}
        t={t}
        choices={[
          { value: "panel", label: "presentation.option.layoutPanel" },
          { value: "bar", label: "presentation.option.layoutBar" },
          { value: "callout", label: "presentation.option.layoutCallout" },
        ]}
      />
      <Segmented
        label="presentation.option.cursor"
        value={options.cursor}
        onChange={(v) => onOption("cursor", v)}
        t={t}
        choices={[
          { value: "arrow", label: "presentation.option.cursorArrow" },
          { value: "dot", label: "presentation.option.cursorDot" },
          { value: "label", label: "presentation.option.cursorLabel" },
        ]}
      />
      <Segmented
        label="presentation.option.highlight"
        value={options.highlight}
        onChange={(v) => onOption("highlight", v)}
        t={t}
        choices={[
          { value: "dim", label: "presentation.option.highlightDim" },
          { value: "ring", label: "presentation.option.highlightRing" },
          { value: "zoom", label: "presentation.option.highlightZoom" },
        ]}
      />
      <Segmented
        label="presentation.option.pace"
        value={options.pace}
        onChange={(v) => onOption("pace", v)}
        t={t}
        choices={[
          { value: "auto", label: "presentation.option.paceAuto" },
          { value: "manual", label: "presentation.option.paceManual" },
        ]}
      />
      <Segmented
        label="presentation.option.speed"
        value={options.speed}
        onChange={(v) => onOption("speed", v)}
        t={t}
        choices={[
          { value: 0.7, label: "presentation.option.speedSlow" },
          { value: 1, label: "presentation.option.speedNormal" },
          { value: 1.5, label: "presentation.option.speedFast" },
        ]}
      />
    </div>
  );
}

function Controls({ props, optionsOpen, onToggleOptions }: { props: HudProps; optionsOpen: boolean; onToggleOptions: () => void }) {
  const { scenario, stepIndex, status, t } = props;
  const finished = status === "finished";
  const paused = status === "paused";
  return (
    <div className="flex shrink-0 items-center gap-1" data-testid="presentation-controls">
      <Button variant="ghost" size="icon-sm" onClick={props.onPrev} disabled={stepIndex === 0} aria-label={t("presentation.control.prev")} title={t("presentation.control.prev")}>
        <ChevronLeft />
      </Button>
      {finished ? (
        <Button variant="default" size="icon-sm" className={ACCENT_BUTTON} onClick={props.onReplay} aria-label={t("presentation.control.replay")} title={t("presentation.control.replay")}>
          <RotateCcw />
        </Button>
      ) : (
        <Button
          variant="default"
          size="icon-sm"
          className={ACCENT_BUTTON}
          onClick={props.onTogglePause}
          aria-label={t(paused ? "presentation.control.resume" : "presentation.control.pause")}
          title={t(paused ? "presentation.control.resume" : "presentation.control.pause")}
          data-testid="presentation-toggle-pause"
        >
          {paused ? <Play /> : <Pause />}
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" onClick={props.onNext} disabled={finished} aria-label={t("presentation.control.next")} title={t("presentation.control.next")}>
        <ChevronRight />
      </Button>
      <span className="mx-1 h-5 w-px bg-border" />
      <Button
        variant={optionsOpen ? "secondary" : "ghost"}
        size="icon-sm"
        onClick={onToggleOptions}
        aria-expanded={optionsOpen}
        aria-label={t("presentation.control.options")}
        title={t("presentation.control.options")}
        data-testid="presentation-options-toggle"
      >
        <SlidersHorizontal />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={props.onStop} aria-label={t("presentation.control.stop")} title={t("presentation.control.stop")} data-testid="presentation-stop">
        <X />
      </Button>
      <span className="sr-only">
        {stepIndex + 1} / {scenario.steps.length}
      </span>
    </div>
  );
}

/** 현재 단계의 이름과 설명. 끝났으면 맺음말과 다음 행동을 보여준다. */
function StepText({ props, size = "lg" }: { props: HudProps; size?: "lg" | "md" }) {
  const { scenario, stepIndex, status, t } = props;
  const step = scenario.steps[stepIndex];
  if (status === "finished") {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <p className={cn("font-bold text-popover-foreground", size === "lg" ? "text-xl" : "text-base")}>
          {t("presentation.finishedTitle")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className={ACCENT_BUTTON} onClick={props.onReplay}>
            <RotateCcw />
            {t("presentation.control.replay")}
          </Button>
          <Button size="sm" variant="outline" onClick={props.onBackToTopics}>
            <LayoutList />
            {t("presentation.control.backToTopics")}
          </Button>
        </div>
      </div>
    );
  }
  return (
    // 단계가 바뀔 때마다 살짝 떠오르며 바뀐다 — 문구가 바뀐 것을 놓치지 않게.
    <div key={stepIndex} className="animate-in fade-in slide-in-from-bottom-1 flex min-w-0 flex-col gap-1 duration-300 motion-reduce:animate-none" aria-live="polite">
      <p className={cn("font-bold text-popover-foreground", size === "lg" ? "text-xl" : "text-base")} data-testid="presentation-step-title">
        {t(step.title)}
      </p>
      <p className={cn("leading-relaxed text-popover-foreground/85", size === "lg" ? "text-lg" : "text-sm")} data-testid="presentation-step-description">
        {t(step.description)}
      </p>
    </div>
  );
}

function StepCounter({ props }: { props: HudProps }) {
  const total = props.scenario.steps.length;
  const current = props.status === "finished" ? total : props.stepIndex + 1;
  return (
    <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-sm font-semibold tabular-nums text-muted-foreground" data-testid="presentation-step-counter">
      {current} / {total}
    </span>
  );
}

export function PresentationHud(props: HudProps) {
  const { scenario, stepIndex, status, options, targetRect, clickPoint, t } = props;
  const [optionsOpen, setOptionsOpen] = React.useState(false);
  const finished = status === "finished";
  const total = scenario.steps.length;

  // Radix Dialog 는 바깥을 누르면 닫힌다 — 조작 버튼을 눌렀다고 화면의 다이얼로그가 닫히면 안 된다.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const shield = { onPointerDown: stop, onMouseDown: stop, onClick: stop };

  const controls = (
    <Controls props={props} optionsOpen={optionsOpen} onToggleOptions={() => setOptionsOpen((v) => !v)} />
  );
  const optionsPanel = optionsOpen && (
    <div className={cn(CARD, "w-80 p-3")}>
      <PresentationStyleOptions options={options} onOption={props.onOption} t={t} />
    </div>
  );

  const viewport = { width: window.innerWidth, height: window.innerHeight };

  // 안내가 조작 대상을 가리면 안 된다. 대상이 안내 자리에 오면 안내가 반대쪽으로 비킨다
  // (왼쪽 위 메뉴를 누르는 단계에서 대주제 창이 그 메뉴를 덮는 일이 없도록).
  const topicArea: Rect = { top: 0, left: 0, width: PANEL_WIDTH + 48, height: 104 };
  const clickRect: Rect | null = clickPoint
    ? { top: clickPoint.y - 24, left: clickPoint.x - 24, width: 48, height: 48 }
    : null;

  // 오른쪽으로 옮겼을 때의 자리. 거기에 강조 대상이 있으면 옮기지 않는다(대상이 더 중요하다).
  const rightArea: Rect = {
    top: 0,
    left: viewport.width - (PANEL_WIDTH + 48),
    width: PANEL_WIDTH + 48,
    height: options.layout === "panel" ? 104 + Math.min(total * 36 + 16, viewport.height * 0.52) : 104,
  };
  const leftBlocked =
    (!!targetRect && overlaps(targetRect, topicArea)) || (!!clickRect && overlaps(clickRect, topicArea));
  const rightBlocked = !!targetRect && overlaps(targetRect, rightArea);
  const topicOnRight = leftBlocked && !rightBlocked;

  if (options.layout === "bar") {
    const barOnBottom = !!targetRect && targetRect.top < 96;
    return (
      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 z-[60] flex items-end gap-2 print:hidden",
          barOnBottom ? "bottom-0 flex-col-reverse" : "top-0 flex-col",
        )}
        data-testid="presentation-hud"
        data-layout="bar"
        data-dodged={barOnBottom}
      >
        <div
          className={cn(
            "presentation-surface pointer-events-auto w-full border-[var(--presentation-hud)] shadow-[0_12px_40px_rgb(0_0_0/0.55)]",
            barOnBottom ? "border-t-2" : "border-b-2",
          )}
          {...shield}
        >
          <div className="flex items-center gap-5 px-5 py-3">
            <Topic scenario={scenario} t={t} className="w-64 shrink-0" />
            <span className="h-10 w-px shrink-0 bg-border" />
            <StepCounter props={props} />
            <div className="min-w-0 flex-1">
              <StepText props={props} size="md" />
            </div>
            {controls}
          </div>
          <Progress total={total} stepIndex={stepIndex} finished={finished} />
        </div>
        {optionsPanel && <div className="pointer-events-auto mr-4" {...shield}>{optionsPanel}</div>}
      </div>
    );
  }

  if (options.layout === "callout") {
    const calloutSize = { width: 420, height: 150 };
    const position =
      targetRect && !finished
        ? pickCalloutPosition({ hole: targetRect, viewport, callout: calloutSize, reservedBottom: 84 })
        : null;
    return (
      <div className="pointer-events-none fixed inset-0 z-[60] print:hidden" data-testid="presentation-hud" data-layout="callout">
        <div
          className={cn(CARD, "pointer-events-auto absolute top-4 flex items-center gap-4 p-3 pr-4", topicOnRight ? "right-4" : "left-4")}
          data-dodged={topicOnRight}
          {...shield}
        >
          <Topic scenario={scenario} t={t} className="max-w-72" />
          <StepCounter props={props} />
        </div>
        <div
          className={cn(CARD, "pointer-events-auto absolute w-[420px] p-4 transition-[top,left] duration-300 ease-out motion-reduce:transition-none")}
          style={
            position
              ? { top: position.top, left: position.left }
              : { left: (viewport.width - calloutSize.width) / 2, top: viewport.height - calloutSize.height - 96 }
          }
          {...shield}
        >
          <StepText props={props} size="md" />
        </div>
        <div className="pointer-events-auto absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2" {...shield}>
          {optionsPanel}
          <div className={cn(CARD, "flex flex-col gap-2 p-2")}>
            {controls}
            <Progress total={total} stepIndex={stepIndex} finished={finished} />
          </div>
        </div>
      </div>
    );
  }

  // panel — 왼쪽 위에 대주제와 과정 목록, 아래 가운데에 설명.
  // 대상이 안내와 겹치면 안내가 비킨다: 과정 목록은 접고, 설명은 위로 올린다.
  const listHeight = Math.min(total * 36 + 16, viewport.height * 0.52);
  const listArea: Rect = { top: 84, left: 16, width: PANEL_WIDTH, height: listHeight + 16 };
  const captionWidth = Math.min(CAPTION_MAX_WIDTH, viewport.width - 32);
  const captionArea: Rect = {
    top: viewport.height - CAPTION_HEIGHT - 24,
    left: (viewport.width - captionWidth) / 2,
    width: captionWidth,
    height: CAPTION_HEIGHT + 24,
  };
  // 대주제 자리까지 겹치면 창 전체를 오른쪽 위로 옮긴다. 목록 자리만 겹치면 목록만 접는다.
  const listCollapsed =
    !topicOnRight &&
    ((!!targetRect && overlaps(targetRect, listArea)) || (!!clickRect && overlaps(clickRect, listArea)));
  const captionOnTop = !!targetRect && overlaps(targetRect, captionArea);

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] print:hidden" data-testid="presentation-hud" data-layout="panel">
      <div
        className={cn(CARD, "pointer-events-auto absolute top-4 flex w-80 flex-col gap-3 p-3", topicOnRight ? "right-4" : "left-4")}
        data-dodged={topicOnRight}
        data-testid="presentation-panel"
        {...shield}
      >
        <div className="flex items-center justify-between gap-3">
          <Topic scenario={scenario} t={t} />
          <StepCounter props={props} />
        </div>
        {!listCollapsed && <StepList scenario={scenario} stepIndex={stepIndex} finished={finished} t={t} />}
      </div>

      <div
        className={cn(
          "pointer-events-auto absolute left-1/2 flex -translate-x-1/2 flex-col items-end gap-2",
          captionOnTop ? "top-4" : "bottom-6",
        )}
        style={{ width: captionWidth }}
        {...shield}
      >
        {!captionOnTop && optionsPanel}
        <div className={cn(CARD, "flex w-full flex-col gap-3 p-4")} data-testid="presentation-caption">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <StepText props={props} />
            </div>
            {controls}
          </div>
          <Progress total={total} stepIndex={stepIndex} finished={finished} />
        </div>
        {captionOnTop && optionsPanel}
      </div>
    </div>
  );
}
