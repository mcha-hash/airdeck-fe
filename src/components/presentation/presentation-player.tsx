"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { usePathname, useRouter, useSearchParams } from "@/lib/navigation";
import type { Msg } from "@/lib/i18n";
import { useLanguage } from "@/components/layout/language-provider";
import {
  findInputs,
  findScroller,
  findVisible,
  pressEscape,
  scrollThrough,
  simulateClick,
  sleep,
  typeInto,
  waitForStill,
  waitForVisible,
} from "@/lib/presentation/dom";
import { findScenario } from "@/lib/presentation/scenarios";
import type {
  PresentationStep,
  PresentationVars,
  TargetSpec,
} from "@/lib/presentation/types";
import { usePresentationStore } from "@/store/use-presentation-store";
import { PresentationHud } from "./presentation-hud";
import {
  PresentationCursorMark,
  PresentationHighlightBox,
  useElementRect,
} from "./presentation-pointer";

// 프레젠테이션 재생기 — 설정 › 프레젠테이션에서 고른 시나리오를 실제 화면 위에서 재생한다.
// (main) 레이아웃에 한 번 놓이며, 재생 중이 아니면 아무것도 그리지 않는다.
// 정의: docs/16-presentation.md

/** 모든 프레젠테이션이 시작하는 화면. */
const HOME = "/dashboard";
/** 대상이 나타나기를 기다리는 한도. 넘으면 강조 없이 설명만 보여주고 넘어간다. */
const TARGET_TIMEOUT_MS = 8000;
/** 건너뛴 단계를 즉시 처리할 때의 대기 한도. 없는 대상 때문에 오래 멈추지 않게 짧게 둔다. */
const INSTANT_TIMEOUT_MS = 3000;
/** 동작이 끝난 뒤 머무는 기본 시간. 설명을 읽을 시간이다. */
const DEFAULT_HOLD_MS = 3800;
/** 커서 이동 시간 — 거리에 비례하되 너무 짧거나 길지 않게. */
function moveDuration(from: { x: number; y: number }, to: { x: number; y: number }): number {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.round(Math.min(1300, Math.max(550, distance * 1.1)));
}

/**
 * 화면 폭이 좁으면(1740px 미만) 왼쪽 메뉴가 숨고 햄버거 단추로 바뀐다. 메뉴 항목을 눌러야
 * 하는데 숨어 있으면 단추로 메뉴를 연다. 열었으면 true — 누른 뒤 닫아야 한다.
 */
function openMenuIfHidden(selectors: readonly string[]): boolean {
  if (!selectors.some((s) => s.includes('[data-slot="sidebar-content"]')) || findVisible(selectors)) return false;
  const trigger = findVisible(['[data-slot="sidebar-trigger"]']);
  if (!trigger) return false;
  simulateClick(trigger);
  return true;
}

function resolveTarget(spec: TargetSpec, vars: PresentationVars): readonly string[] {
  return typeof spec === "function" ? spec(vars) : spec;
}

/** 커서 끝이 닿을 지점 — 대상의 가운데. 화면보다 큰 대상은 보이는 부분의 가운데. */
function pointOf(el: HTMLElement): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  const top = Math.max(r.top, 0);
  const bottom = Math.min(r.bottom, window.innerHeight);
  const left = Math.max(r.left, 0);
  const right = Math.min(r.right, window.innerWidth);
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

/** 누를 대상의 이름 — 접근성 이름이나 보이는 글자의 첫 줄. 길면 이름표가 화면을 가리므로 자른다. */
function nameOf(el: HTMLElement): string | null {
  const raw = el.getAttribute("aria-label") ?? el.innerText ?? "";
  const line = raw.split("\n")[0].trim();
  if (!line || line.length > 28) return null;
  return line;
}

export function PresentationPlayer() {
  const scenarioId = usePresentationStore((s) => s.scenarioId);
  const stepIndex = usePresentationStore((s) => s.stepIndex);
  const status = usePresentationStore((s) => s.status);
  const runToken = usePresentationStore((s) => s.runToken);
  const options = usePresentationStore((s) => s.options);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useLanguage();

  const scenario = findScenario(scenarioId);

  // 지금 강조 중인 요소와 커서.
  const [targetEl, setTargetEl] = React.useState<HTMLElement | null>(null);
  const [cursor, setCursor] = React.useState<{ x: number; y: number } | null>(null);
  const [moveMs, setMoveMs] = React.useState(0);
  const [pressing, setPressing] = React.useState(false);
  // 강조 상자에 붙는 꼬리표 — "누를 곳"(누르기 전) / "결과"(누른 뒤 나타난 것).
  const [phase, setPhase] = React.useState<"target" | "result" | null>(null);
  // 누를 대상의 이름(버튼·탭의 글자). 커서 이름표에 "클릭 · FPL" 처럼 함께 보여준다.
  const [targetName, setTargetName] = React.useState<string | null>(null);
  // 지금 단계에서 실제로 하는 동작 — 스크롤할 내용이 없으면 scroll 단계도 point 로 보인다.
  const [actionKind, setActionKind] = React.useState<NonNullable<PresentationStep["action"]>>("point");
  // 방금 누른 자리 — 강조가 결과로 옮겨간 뒤에도 어디를 눌렀는지 남긴다.
  const [clickMark, setClickMark] = React.useState<{ x: number; y: number } | null>(null);
  // 검수·테스트용: 이 단계의 대상을 찾았는지. none = 대상이 없는 단계, missing = 못 찾음.
  const [targetState, setTargetState] = React.useState<"pending" | "found" | "missing" | "none">("pending");
  const targetRect = useElementRect(targetEl);

  // 시작할 때 고른 대상 데이터. 재생 중에는 바뀌지 않는다.
  const varsRef = React.useRef<PresentationVars>({});
  // 실행기(비동기)가 읽는 최신 값들. 이펙트 의존성에 넣으면 단계가 처음부터 다시 돈다.
  const live = React.useRef({ pathname, search: searchParams.toString(), cursor, options, router, t });
  React.useEffect(() => {
    live.current = { pathname, search: searchParams.toString(), cursor, options, router, t };
  });

  // ── 준비: 대상 데이터를 고른다 ──
  React.useEffect(() => {
    if (status !== "preparing" || !scenario) return;
    let cancelled = false;
    (async () => {
      try {
        const result = scenario.prepare ? await scenario.prepare() : { ok: true as const, vars: {} };
        if (cancelled) return;
        if (!result.ok) {
          toast.warning(live.current.t(result.reason));
          usePresentationStore.getState().stop();
          return;
        }
        varsRef.current = result.vars;
        // 모든 프레젠테이션은 홈(대시보드)에서 시작한다 — 메뉴를 눌러 들어가는 것부터 보여준다.
        if (live.current.pathname !== HOME) {
          live.current.router.push(HOME);
          await new Promise((resolve) => window.setTimeout(resolve, 700));
          if (cancelled) return;
        }
        usePresentationStore.getState().ready();
      } catch {
        // 조회 실패 토스트는 apiClient 가 이미 띄운다.
        if (!cancelled) usePresentationStore.getState().stop();
      }
    })();
    return () => {
      cancelled = true;
    };
    // runToken: 같은 시나리오를 다시 시작해도 준비를 새로 한다.
  }, [status, scenario, runToken]);

  // ── 단계 실행 ──
  // status 를 의존성에 넣지 않는다: 멈춤/재생은 진행 중인 동작을 끊지 않고, 단계가 끝난 뒤
  // 넘어갈지만 정한다(advance 이펙트). 단계는 runToken·stepIndex 가 바뀔 때만 새로 돈다.
  const started = status !== "idle" && status !== "preparing";
  // 끝난 단계의 runToken. 단계가 바뀌면 runToken 이 달라지므로, 이전 단계의 "끝남" 이
  // 새 단계에까지 남아 한 번에 두 단계를 넘기는 일이 없다.
  const [doneToken, setDoneToken] = React.useState<number | null>(null);
  const stepDone = doneToken === runToken;
  // 화면에 조작(클릭·선택·입력)까지 반영된 마지막 단계. 발표자가 '다음' 을 연달아 눌러
  // 단계를 건너뛰면, 새 단계는 그 사이 단계들의 조작을 즉시(움직임 없이) 마저 하고 시작한다
  // — 다음 단계가 기대하는 화면(열린 폼·고른 값)이 만들어져 있어야 하기 때문이다.
  const appliedRef = React.useRef(-1);
  React.useEffect(() => {
    if (status === "preparing") appliedRef.current = -1;
  }, [status]);

  React.useEffect(() => {
    if (!started || !scenario) return;
    const step: PresentationStep | undefined = scenario.steps[stepIndex];
    if (!step) return;

    const controller = new AbortController();
    const { signal } = controller;
    setPressing(false);
    setPhase(null);
    setClickMark(null);
    setTargetState("pending");
    // 되돌아가거나 같은 단계를 다시 돌 때는 이 단계부터 다시 조작한다.
    if (appliedRef.current >= stepIndex) appliedRef.current = stepIndex - 1;
    const markApplied = () => {
      appliedRef.current = Math.max(appliedRef.current, stepIndex);
    };

    const nap = (ms: number) => sleep(ms, signal);

    // 건너뛴 단계의 조작만 즉시 한다 — 커서·강조·머무름 없이.
    const runInstant = async (s: PresentationStep, vars: PresentationVars) => {
      const instant = () => Promise.resolve();
      // 막 그려진 요소는 자리를 잡은 뒤 눌러야 반응한다.
      const settle = async (el: HTMLElement) => {
        el.scrollIntoView({ block: "center", inline: "nearest" });
        await waitForStill(el, signal, 600);
      };
      if (s.closeOverlays) {
        pressEscape();
        await nap(150);
      }
      const href = s.route?.(vars);
      const goTo = () => {
        if (href && window.location.pathname + window.location.search !== href) live.current.router.push(href);
      };
      const entersByClick = !!s.target && s.action === "click" && !!s.route;
      if (!entersByClick) goTo();
      if (!s.target || !s.action || s.action === "point" || s.action === "scroll") return;
      const menuOpened = openMenuIfHidden(resolveTarget(s.target, vars));
      const el = await waitForVisible(resolveTarget(s.target, vars), INSTANT_TIMEOUT_MS, signal);
      if (!el) {
        if (entersByClick) goTo();
        return;
      }
      if (s.action === "click") {
        await settle(el);
        if (el.isConnected) simulateClick(el);
        if (entersByClick) goTo();
        if (menuOpened) pressEscape();
        if (s.reveal) await waitForVisible(resolveTarget(s.reveal, vars), INSTANT_TIMEOUT_MS, signal);
        return;
      }
      if (s.action === "type") {
        const inputs = findInputs(el);
        if (inputs.length === 0) return;
        const text =
          typeof s.text === "function"
            ? s.text(vars)
            : typeof s.text === "object" || s.text?.startsWith("presentation.")
              ? live.current.t(s.text as Msg)
              : (s.text ?? "");
        const parts = inputs.length > 1 && text.includes(":") ? text.split(":") : [text];
        for (let k = 0; k < parts.length && k < inputs.length; k++) {
          await typeInto(inputs[k], parts[k], 0, true, instant);
        }
        return;
      }
      // select: 이전에 열다 만 선택기가 있으면 닫고 새로 연다.
      if (document.querySelector("[data-radix-popper-content-wrapper]")) {
        pressEscape();
        await nap(150);
      }
      await settle(el);
      simulateClick(el);
      const search = typeof s.search === "function" ? s.search(vars) : s.search;
      if (search) {
        const box = await waitForVisible(
          ["[data-radix-popper-content-wrapper] input", '[role="dialog"] input[placeholder]'],
          3000,
          signal,
        );
        if (box && (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement)) {
          await typeInto(box, search, 0, true, instant, false);
        }
      }
      for (const spec of s.options ?? (s.option ? [s.option] : [])) {
        const option = await waitForVisible(resolveTarget(spec, vars), INSTANT_TIMEOUT_MS, signal);
        if (!option) break;
        await settle(option);
        simulateClick(option);
        await nap(120);
      }
      if (document.querySelector("[data-radix-popper-content-wrapper]")) {
        pressEscape();
        await nap(150);
      }
    };

    (async () => {
      const vars = varsRef.current;
      const speed = live.current.options.speed;

      // 건너뛴 단계가 있으면 그 조작부터 마친다.
      if (appliedRef.current < stepIndex - 1) {
        setTargetEl(null);
        setCursor(null);
        while (appliedRef.current < stepIndex - 1) {
          const i = appliedRef.current + 1;
          await runInstant(scenario.steps[i], vars);
          appliedRef.current = i;
        }
      }

      if (step.closeOverlays) {
        pressEscape();
        await nap(350);
      }

      // 주소로 이동한다. 이미 그 주소면 아무것도 하지 않는다.
      const goToRoute = async () => {
        if (!step.route) return;
        const href = step.route(vars);
        const now = live.current.pathname + (live.current.search ? `?${live.current.search}` : "");
        if (now === href) return;
        live.current.router.push(href);
        await nap(500);
      };
      // 메뉴를 눌러 들어가는 단계(대상 + 클릭 + 주소)는 먼저 누르고, 주소는 그 뒤에 맞춘다
      // — 진입하는 모습을 보여주기 위함이다. 그 밖의 단계는 주소부터 옮긴다.
      const entersByClick = !!step.target && step.action === "click" && !!step.route;
      if (step.route && !entersByClick) {
        // 화면이 바뀌는 동안 이전 화면의 강조가 남아 있으면 엉뚱한 곳을 가리킨다.
        setTargetEl(null);
        await goToRoute();
      }

      let el: HTMLElement | null = null;
      const menuOpened = !!step.target && openMenuIfHidden(resolveTarget(step.target, vars));
      if (step.target) {
        el = await waitForVisible(resolveTarget(step.target, vars), TARGET_TIMEOUT_MS, signal);
      }

      // 스크롤 단계는 대상이 든 스크롤 영역 전체를 강조하고 그 영역을 내린다.
      // 내릴 내용이 화면 반 장도 안 되면 스크롤하지 않고 가리키기만 한다(의미 없는 스크롤 금지).
      const found = el && step.action === "scroll" ? findScroller(el, step.scrollIn) : null;
      const scroller =
        found && found.scrollHeight - found.clientHeight >= Math.max(160, found.clientHeight * 0.4)
          ? found
          : null;
      if (el && scroller) {
        el = scroller;
      }
      setActionKind(
        step.action === "scroll" ? (scroller ? "scroll" : "point") : (step.action ?? "point"),
      );

      if (el) {
        if (!scroller) {
          el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
        }
        await waitForStill(el, signal);
        setTargetEl(el);
        setTargetState("found");
        setTargetName(step.action === "click" || step.action === "select" ? nameOf(el) : null);
        setPhase(step.action === "click" || step.action === "select" || step.action === "type" ? "target" : null);

        // 스크롤 커서는 영역의 오른쪽 위에 둔다 — 내용 한가운데를 가리지 않게.
        const to =
          scroller
            ? (() => {
                const r = el.getBoundingClientRect();
                return {
                  x: Math.min(r.right - 36, window.innerWidth - 60),
                  y: Math.max(r.top + 48, 96),
                };
              })()
            : pointOf(el);
        const from = live.current.cursor ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        if (!live.current.cursor) {
          // 첫 등장: 화면 가운데에 먼저 놓고 다음 프레임에 움직이기 시작한다.
          setMoveMs(0);
          setCursor(from);
          await nap(60);
        }
        const duration = moveDuration(from, to);
        setMoveMs(duration);
        setCursor(to);
        await nap(duration + 150);

        if (step.action === "type") {
          const inputs = findInputs(el);
          if (inputs.length > 0) {
            await nap(500 / speed);
            setPressing(true);
            await nap(300);
            simulateClick(inputs[0] as HTMLElement);
            setPressing(false);
            const text =
              typeof step.text === "function"
                ? step.text(vars)
                : typeof step.text === "object" || step.text?.startsWith("presentation.")
                  ? live.current.t(step.text as Msg)
                  : (step.text ?? "");
            // 칸이 여러 개(시·분)면 ':' 로 나눠 칸마다 친다.
            const parts = inputs.length > 1 && text.includes(":") ? text.split(":") : [text];
            for (let k = 0; k < parts.length && k < inputs.length; k++) {
              await typeInto(inputs[k], parts[k], 110 / speed, !!step.clear, nap);
              if (k < parts.length - 1) await nap(250 / speed);
            }
            markApplied();
            setPhase("result");
          }
        }

        if (step.action === "select") {
          await nap(700 / speed);
          setPressing(true);
          await nap(350);
          if (el.isConnected) simulateClick(el);
          setClickMark(to);
          await nap(450);
          setPressing(false);
          const search = typeof step.search === "function" ? step.search(vars) : step.search;
          if (search) {
            const box = await waitForVisible(
              ["[data-radix-popper-content-wrapper] input", '[role="dialog"] input[placeholder]'],
              3000,
              signal,
            );
            if (box && (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement)) {
              await typeInto(box, search, 120 / speed, true, nap, false);
              await nap(400);
            }
          }
          // 목록에서 차례로 고른다 (드롭다운은 하나, 시각 선택기는 시 → 분).
          const picks = step.options ?? (step.option ? [step.option] : []);
          let picked = false;
          for (const spec of picks) {
            const option = await waitForVisible(resolveTarget(spec, vars), TARGET_TIMEOUT_MS, signal);
            if (!option) break;
            option.scrollIntoView({ block: "nearest" });
            await waitForStill(option, signal);
            setTargetEl(option);
            setTargetName(nameOf(option));
            setPhase("target");
            setClickMark(null);
            const at = pointOf(option);
            const cur = live.current.cursor ?? to;
            const d = Math.min(moveDuration(cur, at), 700);
            setMoveMs(d);
            setCursor(at);
            await nap(d + 350 / speed);
            setPressing(true);
            await nap(400);
            if (option.isConnected) simulateClick(option);
            setClickMark(at);
            await nap(500);
            setPressing(false);
            picked = true;
          }
          markApplied();
          // 고른 값이 들어간 칸을 결과로 보여준다. 선택기가 아직 열려 있으면 닫는다.
          if (picked) {
            // (같은 날짜를 다시 고른 달력처럼 스스로 닫히지 않는 경우도 있어 잠깐 기다렸다 확인한다.)
            if (!step.options) await nap(300);
            if (document.querySelector("[data-radix-popper-content-wrapper]")) {
              pressEscape();
              await nap(250);
            }
            const shown = step.resultTarget
              ? await waitForVisible(resolveTarget(step.resultTarget, vars), 1500, signal)
              : el.isConnected
                ? el
                : null;
            if (shown) {
              setTargetEl(shown);
              setPhase("result");
              // 커서도 결과 칸으로 돌아온다 — 닫힌 선택기 자리(빈 곳)에 남아 있으면 어색하다.
              if (step.resultTarget) {
                const back = pointOf(shown);
                const d = Math.min(moveDuration(live.current.cursor ?? back, back), 600);
                setClickMark(null);
                setTargetName(null);
                setMoveMs(d);
                setCursor(back);
                await nap(d);
              }
            }
          }
        }

        if (step.action === "scroll" && scroller) {
          await nap(500 / speed);
          setPressing(true);
          await scrollThrough(scroller, 380 * speed, signal);
          setPressing(false);
        }

        if (step.action === "click") {
          // 누르기 전에 잠깐 멈춘다 — 어디를 누르는지 읽을 시간.
          await nap(900 / speed);
          setPressing(true);
          await nap(450);
          if (el.isConnected) simulateClick(el);
          // 메뉴 진입은 주소까지 옮겨야 조작이 끝난다.
          if (!entersByClick) markApplied();
          setClickMark(to);
          await nap(650);
          setPressing(false);
          if (entersByClick) await goToRoute();
          if (menuOpened) pressEscape();
          markApplied();

          if (step.reveal) {
            const revealed = await waitForVisible(resolveTarget(step.reveal, vars), TARGET_TIMEOUT_MS, signal);
            if (revealed) {
              await waitForStill(revealed, signal);
              // 결과가 화면 밖으로 잘려 있으면 보이는 자리로 끌어온다.
              const box = revealed.getBoundingClientRect();
              if (box.top < 0 || box.bottom > window.innerHeight) {
                setClickMark(null);
                revealed.scrollIntoView({
                  block: box.height > window.innerHeight * 0.8 ? "start" : "center",
                  behavior: "smooth",
                });
                await nap(350);
                await waitForStill(revealed, signal);
                // 화면이 움직였으니 커서도 누른 자리를 따라간다.
                if (el.isConnected) {
                  setMoveMs(0);
                  setCursor(pointOf(el));
                }
              }
              setTargetEl(revealed);
              setPhase("result");
            }
          }
        }
      } else {
        // 대상이 없는 단계(화면 전체 설명)거나 끝내 나타나지 않은 경우.
        setTargetEl(null);
        setCursor(null);
        setTargetState(step.target ? "missing" : "none");
        // 메뉴가 보이지 않아 누르지 못했어도 화면은 옮긴다.
        if (entersByClick) await goToRoute();
      }

      markApplied();
      await nap((step.hold ?? DEFAULT_HOLD_MS) / speed);
      setDoneToken(runToken);
    })().catch(() => {
      // 중단(AbortSignal) — 다음 실행이 이어받는다.
    });

    return () => controller.abort();
  }, [started, scenario, stepIndex, runToken]);

  // ── 다음 단계로 ──
  React.useEffect(() => {
    if (!stepDone || !scenario || status !== "playing") return;
    if (options.pace === "manual") return;
    if (stepIndex + 1 < scenario.steps.length) usePresentationStore.getState().goTo(stepIndex + 1);
    else usePresentationStore.getState().finish();
  }, [stepDone, status, options.pace, scenario, stepIndex]);

  // 재생이 끝나거나 멈추면 화면에 남긴 표시를 지운다.
  React.useEffect(() => {
    if (status === "idle" || status === "finished") {
      setTargetEl(null);
      setCursor(null);
      setPressing(false);
      setPhase(null);
      setClickMark(null);
    }
  }, [status]);

  const total = scenario?.steps.length ?? 0;
  const goNext = () => {
    const s = usePresentationStore.getState();
    // 단계가 진행 중이어도 곧바로 넘긴다. 못 마친 조작은 다음 단계가 즉시 마저 한다.
    if (s.status === "preparing") return;
    if (s.stepIndex + 1 < total) s.goTo(s.stepIndex + 1);
    else s.finish();
  };
  const goPrev = () => {
    const s = usePresentationStore.getState();
    if (s.status === "finished") s.goTo(total - 1);
    else if (s.stepIndex > 0) s.goTo(s.stepIndex - 1);
  };
  const togglePause = () => {
    const s = usePresentationStore.getState();
    if (s.status === "paused") s.resume();
    else s.pause();
  };
  const stop = () => {
    pressEscape();
    usePresentationStore.getState().stop();
  };

  // ── 키보드: Space · → 다음 단계 · ← 이전 단계 · Esc 종료 ──
  // 캡처 단계에서 먼저 받는다 — 화면의 다이얼로그(Esc)나 포커스된 버튼(Space)이 먼저 반응하면
  // 발표자가 의도하지 않은 조작이 일어난다.
  const keys = React.useRef({ goNext, goPrev, stop });
  React.useEffect(() => {
    keys.current = { goNext, goPrev, stop };
  });
  React.useEffect(() => {
    if (!started) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // 실행기가 보낸 Esc(pressEscape)는 그대로 통과시킨다.
      if (!e.isTrusted) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      let handled = true;
      if (e.code === "Space" || e.key === "ArrowRight") keys.current.goNext();
      else if (e.key === "ArrowLeft") keys.current.goPrev();
      else if (e.key === "Escape") keys.current.stop();
      else handled = false;
      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [started]);

  if (!scenario || status === "idle") return null;

  if (status === "preparing") {
    return (
      <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center print:hidden" data-testid="presentation-preparing">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-popover px-5 py-4 text-base text-popover-foreground shadow-2xl">
          <Loader2 className="size-5 animate-spin text-primary" />
          {t("presentation.preparing")}
        </div>
      </div>
    );
  }

  const step = scenario.steps[stepIndex];
  const cursorLabel = !step?.target
    ? null
    : actionKind === "click" || actionKind === "select"
      ? [t(actionKind === "click" ? "presentation.action.click" : "presentation.action.select"), targetName]
          .filter(Boolean)
          .join(" · ")
      : actionKind === "scroll"
        ? t("presentation.action.scroll")
        : actionKind === "type"
          ? t("presentation.action.type")
          : t("presentation.action.point");
  const highlightTag =
    phase === "target"
      ? t("presentation.tag.target")
      : phase === "result"
        ? t("presentation.tag.result")
        : null;

  return (
    <>
      {/* 화면 테두리 — 지금 보이는 것이 평소 화면이 아니라 프레젠테이션임을 알린다. */}
      <div
        className="pointer-events-none fixed inset-0 z-[58] border-4 border-[var(--presentation-hud)] print:hidden"
        data-testid="presentation-frame"
        data-step={stepIndex}
        data-step-done={stepDone}
        data-target-state={targetState}
        aria-hidden
      />
      <PresentationHighlightBox rect={targetRect} variant={options.highlight} tag={highlightTag} />
      <PresentationHud
        scenario={scenario}
        stepIndex={stepIndex}
        status={status}
        options={options}
        targetRect={targetRect}
        clickPoint={clickMark}
        t={t}
        onPrev={goPrev}
        onNext={goNext}
        onTogglePause={togglePause}
        onReplay={() => usePresentationStore.getState().start(scenario.id)}
        onStop={stop}
        onBackToTopics={() => {
          stop();
          router.push("/setting/demo");
        }}
        onOption={(key, value) => usePresentationStore.getState().setOption(key, value)}
      />
      <PresentationCursorMark
        point={cursor}
        moveMs={moveMs}
        pressing={pressing}
        clickMark={clickMark}
        variant={options.cursor}
        label={cursorLabel}
      />
    </>
  );
}
