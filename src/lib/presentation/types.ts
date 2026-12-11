import type { LucideIcon } from "lucide-react";

import type { Msg } from "@/lib/i18n";

/** 시나리오가 시작할 때 고른 대상 데이터 (예: 비행계획서를 만들 운항 스케줄의 id). */
export type PresentationVars = Record<string, string>;

/** 셀렉터 후보 목록. 앞에서부터 화면에 보이는 첫 요소를 쓴다. vars 에 따라 달라질 수 있다. */
export type TargetSpec = readonly string[] | ((vars: PresentationVars) => readonly string[]);

/**
 * 커서가 하는 동작. 커서 옆 이름표와 실제 조작을 함께 정한다.
 * - point: 가리키기만 한다 (화면을 바꾸지 않는다)
 * - click: 누른다
 * - scroll: 대상이 든 스크롤 영역을 위에서 아래까지 천천히 내려 전체를 보여준다
 *           (내릴 내용이 충분할 때만. 짧으면 가리키기만 한다)
 * - type: 대상 안의 입력칸에 글자를 한 자씩 입력한다 (값 변경·추가)
 * - select: 대상(드롭다운)을 열고 option 을 골라 누른다. search 가 있으면 검색칸에 먼저 입력한다
 */
export type StepAction = "point" | "click" | "scroll" | "type" | "select";

export interface PresentationStep {
  /** 과정 목록에 나오는 짧은 이름. */
  title: Msg;
  /** 이 단계가 무엇을 하는지 — 청중이 읽는 한두 문장. */
  description: Msg;
  /** 이 단계가 시작될 때 이동할 주소. 이미 그 주소면 이동하지 않는다. */
  route?: (vars: PresentationVars) => string;
  /** 커서가 향하고 강조할 대상. 없으면 화면 전체를 보여주는 단계다. */
  target?: TargetSpec;
  action?: StepAction;
  /**
   * 클릭한 뒤 결과로 나타나는 것. 나타날 때까지 기다렸다가 강조를 그리로 옮긴다
   * — "눌렀더니 이것이 나왔다" 를 보여준다.
   */
  reveal?: TargetSpec;
  /**
   * scroll 동작에서 스크롤할 영역을 찾는 방향. 기본은 대상 자신 → 안쪽(가장 긴 영역) → 바깥.
   * "ancestor" 는 대상을 감싼 바깥 영역만 본다(대상 안에 작은 스크롤 목록이 있을 때).
   */
  scrollIn?: "ancestor";
  /** type: 입력할 글자. 언어마다 다른 글자는 Msg 로 준다. */
  text?: string | Msg | ((vars: PresentationVars) => string);
  /** type: 입력하기 전에 칸을 비운다 (값 변경). false 면 기존 값 뒤에 덧붙인다 (추가). */
  clear?: boolean;
  /** select: 열린 목록에서 고를 항목. */
  option?: TargetSpec;
  /** select: 차례로 고를 항목들 (시각 선택기의 시 → 분처럼). option 대신 쓴다. */
  options?: TargetSpec[];
  /** select: 고른 뒤 결과로 강조할 대상 (기본은 연 드롭다운). 날짜·시각 칸 전체를 보여줄 때 쓴다. */
  resultTarget?: TargetSpec;
  /** select: 목록을 연 뒤 검색칸에 먼저 입력할 글자. */
  search?: string | ((vars: PresentationVars) => string);
  /** 단계를 시작하기 전에 Esc 로 열려 있는 다이얼로그를 닫는다. */
  closeOverlays?: boolean;
  /** 동작이 끝난 뒤 머무는 시간(ms). 속도 배율이 적용된다. */
  hold?: number;
}

/** 준비 결과 — 대상 데이터, 또는 시작할 수 없는 이유(문구는 presentation.error.*). */
export type PrepareResult =
  | { ok: true; vars: PresentationVars }
  | { ok: false; reason: Msg };

export interface PresentationScenario {
  id: string;
  icon: LucideIcon;
  /** 대주제 — 재생 중 왼쪽 위에 고정 표시된다. */
  title: Msg;
  /** 주제 목록에 나오는 한 줄 소개. */
  summary: Msg;
  /**
   * 재생할 대상 데이터를 서버에서 골라온다. 알맞은 데이터가 없으면 reason 을 돌려주고
   * 재생하지 않는다. 데이터가 필요 없는 시나리오는 생략한다.
   */
  prepare?: () => Promise<PrepareResult>;
  steps: PresentationStep[];
}
