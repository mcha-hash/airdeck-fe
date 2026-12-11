import { create } from "zustand";
import { persist } from "zustand/middleware";

// 프레젠테이션(설정 › 프레젠테이션) 재생 상태. docs/16-presentation.md 참조.
// 재생 상태(scenarioId·stepIndex·status)는 세션 한정이고, 화면 방식(options)만 저장한다
// — 발표자가 고른 배치·커서·강조 방식은 다음 재생에도 그대로여야 한다.

/** 대주제·과정·설명을 두는 방식. */
export type PresentationLayout = "panel" | "bar" | "callout";
/** 가상 커서 모양. */
export type PresentationCursor = "arrow" | "dot" | "label";
/** 조작 대상 강조 방식. */
export type PresentationHighlight = "dim" | "ring" | "zoom";
/** 단계를 넘기는 주체 — auto: 스스로 넘어감, manual: 발표자가 넘김. */
export type PresentationPace = "auto" | "manual";

export interface PresentationOptions {
  layout: PresentationLayout;
  cursor: PresentationCursor;
  highlight: PresentationHighlight;
  pace: PresentationPace;
  /** 머무는 시간 배율. 1 = 보통, 클수록 빠르다. */
  speed: number;
}

export const DEFAULT_PRESENTATION_OPTIONS: PresentationOptions = {
  layout: "panel",
  cursor: "label",
  highlight: "dim",
  pace: "auto",
  speed: 1,
};

/**
 * idle: 재생 안 함 · preparing: 대상 데이터 조회 중 · playing: 재생 중 ·
 * paused: 현재 단계에서 멈춤 · finished: 마지막 단계까지 끝남 · failed: 시작하지 못함
 */
export type PresentationStatus =
  | "idle"
  | "preparing"
  | "playing"
  | "paused"
  | "finished"
  | "failed";

interface PresentationState {
  scenarioId: string | null;
  stepIndex: number;
  status: PresentationStatus;
  /**
   * 같은 단계를 다시 실행시키는 신호. "다시 보기"·"이전" 처럼 stepIndex 가 같거나
   * 되돌아가는 경우에도 실행기가 새로 돌아야 한다.
   */
  runToken: number;
  options: PresentationOptions;

  start: (scenarioId: string) => void;
  stop: () => void;
  /** 준비(데이터 조회)가 끝나 첫 단계를 시작한다. */
  ready: () => void;
  fail: () => void;
  goTo: (stepIndex: number) => void;
  pause: () => void;
  resume: () => void;
  finish: () => void;
  setOption: <K extends keyof PresentationOptions>(
    key: K,
    value: PresentationOptions[K],
  ) => void;
}

export const usePresentationStore = create<PresentationState>()(
  persist(
    (set) => ({
      scenarioId: null,
      stepIndex: 0,
      status: "idle",
      runToken: 0,
      options: DEFAULT_PRESENTATION_OPTIONS,

      start: (scenarioId) =>
        set((s) => ({
          scenarioId,
          stepIndex: 0,
          status: "preparing",
          runToken: s.runToken + 1,
        })),
      stop: () => set({ scenarioId: null, stepIndex: 0, status: "idle" }),
      ready: () => set({ status: "playing" }),
      fail: () => set({ status: "failed" }),
      goTo: (stepIndex) =>
        set((s) => ({
          stepIndex,
          // 끝난 뒤 되돌아가면 다시 재생 상태로 돌아온다. 멈춤은 유지한다.
          status: s.status === "finished" ? "playing" : s.status,
          runToken: s.runToken + 1,
        })),
      pause: () =>
        set((s) => (s.status === "playing" ? { status: "paused" } : s)),
      resume: () =>
        set((s) => (s.status === "paused" ? { status: "playing" } : s)),
      finish: () => set({ status: "finished" }),
      setOption: (key, value) =>
        set((s) => ({ options: { ...s.options, [key]: value } })),
    }),
    {
      name: "airdeck-presentation",
      partialize: (s) => ({ options: s.options }),
    },
  ),
);
