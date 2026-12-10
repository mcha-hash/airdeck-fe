// 프레젠테이션 실행기가 실제 화면을 조작할 때 쓰는 DOM 도구.
// 모두 AbortSignal 을 받는다 — 재생을 멈추거나 단계를 건너뛰면 즉시 끊겨야 한다.

/** 중단되면 reject 되는 대기. */
export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** 화면에 실제로 보이는 요소인지 (크기가 있고 숨겨지지 않음). */
function isVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * 셀렉터 후보들 중 화면에 보이는 첫 요소를 찾는다. 후보는 앞에서부터 우선한다.
 * (예: "생성" 버튼이 있으면 그것을, 없으면 "자동 채우기" 버튼을 쓴다.)
 */
export function findVisible(selectors: readonly string[]): HTMLElement | null {
  for (const selector of selectors) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (isVisible(el)) return el;
    }
  }
  return null;
}

/**
 * 요소가 나타날 때까지 기다린다. 시간 안에 안 나타나면 null — 호출부는 강조 없이
 * 설명만 보여주고 넘어간다(화면이 멈춘 채 남지 않게).
 */
export async function waitForVisible(
  selectors: readonly string[],
  timeoutMs: number,
  signal: AbortSignal,
): Promise<HTMLElement | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const el = findVisible(selectors);
    if (el) return el;
    if (Date.now() >= deadline) return null;
    await sleep(80, signal);
  }
}

/**
 * 요소의 위치가 더 움직이지 않을 때까지 기다린다. 화면 전환·패널 펼침·스크롤 직후에
 * 좌표를 읽으면 커서가 엉뚱한 곳으로 간다.
 */
export async function waitForStill(
  el: Element,
  signal: AbortSignal,
  maxMs = 1200,
): Promise<void> {
  const deadline = Date.now() + maxMs;
  let prev = el.getBoundingClientRect();
  let stableFrames = 0;
  while (Date.now() < deadline && stableFrames < 3) {
    await sleep(50, signal);
    const next = el.getBoundingClientRect();
    const moved =
      Math.abs(next.top - prev.top) > 0.5 ||
      Math.abs(next.left - prev.left) > 0.5 ||
      Math.abs(next.width - prev.width) > 0.5 ||
      Math.abs(next.height - prev.height) > 0.5;
    stableFrames = moved ? 0 : stableFrames + 1;
    prev = next;
  }
}

/**
 * 사용자의 클릭과 같은 순서로 이벤트를 보낸다.
 * el.click() 만으로는 부족하다 — Radix Tabs·Select 는 mousedown/pointerdown 에서 반응한다.
 */
export function simulateClick(el: HTMLElement): void {
  const rect = el.getBoundingClientRect();
  const init = {
    bubbles: true,
    cancelable: true,
    composed: true,
    button: 0,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
  };
  el.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerType: "mouse" }));
  el.dispatchEvent(new MouseEvent("mousedown", init));
  el.focus({ preventScroll: true });
  el.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerType: "mouse" }));
  el.dispatchEvent(new MouseEvent("mouseup", init));
  el.dispatchEvent(new MouseEvent("click", init));
}

/** 세로로 스크롤할 수 있는 요소인지 (내용이 보이는 높이보다 충분히 길다). */
function isScrollable(el: Element): boolean {
  const overflow = getComputedStyle(el).overflowY;
  return /(auto|scroll)/.test(overflow) && el.scrollHeight > el.clientHeight + 20;
}

/**
 * 대상을 보여주려면 어느 영역을 스크롤해야 하는지 찾는다.
 * 기본: 대상 자신 → 안쪽에서 가장 많이 스크롤되는 영역 → 바깥으로 가장 가까운 영역.
 * "ancestor": 바깥만 본다.
 */
export function findScroller(el: HTMLElement, mode?: "ancestor"): HTMLElement | null {
  if (mode !== "ancestor") {
    if (isScrollable(el)) return el;
    let best: HTMLElement | null = null;
    for (const child of el.querySelectorAll<HTMLElement>("*")) {
      if (!isScrollable(child)) continue;
      const room = child.scrollHeight - child.clientHeight;
      if (!best || room > best.scrollHeight - best.clientHeight) best = child;
    }
    if (best) return best;
  }
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    if (isScrollable(node)) return node;
  }
  return null;
}

/**
 * 영역을 위에서 아래까지 일정한 속도로 내린다. 사람이 훑어보는 속도에 맞춰
 * 처음과 끝은 부드럽게 시작·정지한다. 중단되면 그 자리에서 멈춘다.
 */
export async function scrollThrough(
  scroller: HTMLElement,
  pxPerSecond: number,
  signal: AbortSignal,
  /** true 가 되면 남은 스크롤을 건너뛰고 끝으로 간다 (발표자가 '다음' 을 눌렀을 때). */
  isFast: () => boolean = () => false,
): Promise<void> {
  // 처음부터 보여준다.
  if (scroller.scrollTop > 0 && !isFast()) {
    scroller.scrollTop = 0;
    await sleep(350, signal);
  }
  const distance = scroller.scrollHeight - scroller.clientHeight;
  if (distance <= 0) return;
  const duration = Math.min(9000, Math.max(1800, (distance / pxPerSecond) * 1000));
  const start = performance.now();
  await new Promise<void>((resolve, reject) => {
    const tick = (now: number) => {
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      const p = isFast() ? 1 : Math.min(1, (now - start) / duration);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      scroller.scrollTop = distance * eased;
      if (p < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

/** 대상 자신이 입력칸이면 그것을, 아니면 안쪽의 입력칸들을 순서대로 찾는다. */
export function findInputs(el: HTMLElement): Array<HTMLInputElement | HTMLTextAreaElement> {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return [el];
  return [
    ...el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input:not([type="hidden"]):not([type="checkbox"]):not([disabled]), textarea:not([disabled])',
    ),
  ];
}

/**
 * 사람이 치듯 한 글자씩 넣는다. React 제어 입력칸은 value 를 직접 바꾸면 무시하므로
 * 원래 setter 로 값을 넣고 input 이벤트를 보낸다. 끝나면 change·blur 를 보내
 * 포커스를 잃을 때 값을 확정하는 칸(날짜 등)도 반영되게 한다.
 */
export async function typeInto(
  input: HTMLInputElement | HTMLTextAreaElement,
  text: string,
  msPerChar: number,
  clear: boolean,
  /** 글자 사이 기다림. 재생기가 '다음' 을 누르면 즉시 끝나는 기다림을 넘긴다. */
  wait: (ms: number) => Promise<void>,
  blur = true,
): Promise<void> {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  const put = (value: string) => {
    setValue?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  input.focus({ preventScroll: true });
  if (clear && input.value) {
    // 지우는 모습도 보이게 뒤에서부터 지운다.
    while (input.value.length > 0) {
      put(input.value.slice(0, -1));
      await wait(Math.max(18, msPerChar / 3));
    }
    await wait(msPerChar * 2);
  }
  for (const ch of text) {
    put(input.value + ch);
    await wait(msPerChar);
  }
  input.dispatchEvent(new Event("change", { bubbles: true }));
  if (blur) input.blur();
}

/** Esc 를 눌러 열려 있는 다이얼로그·팝오버를 닫는다. */
export function pressEscape(): void {
  const target = document.activeElement ?? document.body;
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }),
  );
}
