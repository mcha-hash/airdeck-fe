"use client";

import * as React from "react";
import { useRouter } from "@/lib/navigation";

// 페이지 네비게이션 단축키 — 글로벌 keydown 리스너.
// ` (백틱) / 1 / 2 / 3 / 4 키로 주요 페이지 즉시 이동.
// input/textarea/contenteditable 포커스 중이거나 modifier(Ctrl/Cmd/Alt/Meta) 동반 시에는 무시.
const SHORTCUT_MAP: Record<string, string> = {
  "`": "/dashboard",
  "1": "/charter-reservation",
  "2": "/schedule",
  "3": "/fleet-schedule",
  "4": "/crew-schedule",
};

// 페이지 컨텍스트 단축키 — window CustomEvent 디스패치 후 각 페이지가 listen.
// 페이지가 자체 isCreating state 를 가지고 있으므로 직접 호출 대신 event bridge 사용 (결합도 ↓).
//   n: 신규 생성 — `airdeck:create`. charter-reservation / schedule 페이지가 받음.
//   Shift+D: 시연 흐름 바 토글 — `airdeck:demo-bar`. DemoFlowBar 가 받음.
export const SHORTCUT_EVENTS = {
  create: "airdeck:create",
  demoBar: "airdeck:demo-bar",
} as const;

function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  // shadcn Select/Combobox 등 role=combobox/listbox 위에서도 키 입력 보호.
  const role = el.getAttribute("role");
  if (
    role === "combobox" ||
    role === "listbox" ||
    role === "option" ||
    role === "textbox"
  ) {
    return true;
  }
  return false;
}

export function KeyboardShortcuts() {
  const router = useRouter();

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // modifier 동반 단축키 (Ctrl+1 등 브라우저 탭 전환) 는 보호
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // IME 조합 중 (한/영 조합) 무시 — keyCode 229
      if (e.isComposing) return;
      // 폼 입력 포커스 중에는 단축키 발동 금지
      if (isEditableTarget(e.target)) return;
      // 다이얼로그 / popover open 시 보호 — aria-expanded 또는 portal 안의 input 도
      // isEditableTarget 으로 잡힘. 추가 보호 필요 없음.

      // 1) 글로벌 페이지 이동
      const path = SHORTCUT_MAP[e.key];
      if (path) {
        e.preventDefault();
        router.push(path);
        return;
      }
      // 2) 페이지 컨텍스트 — n: 신규 생성. 듣고 있는 페이지가 없으면 무동작 (브라우저 기본도 없음).
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(SHORTCUT_EVENTS.create));
        return;
      }
      // 3) Shift+D: 시연 흐름 바 토글.
      // 한글 자판에서도 동일하게 눌리도록 e.key 가 아니라 물리 키(e.code)로 판정한다.
      if (e.shiftKey && e.code === "KeyD") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(SHORTCUT_EVENTS.demoBar));
        return;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  return null;
}
