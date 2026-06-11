import { toast } from "sonner";
import {
  useToastHistoryStore,
  type ToastLevel,
} from "@/store/use-toast-history-store";

// 토스트 첫 인자(string | ReactNode 등) → 기록용 문자열. 리치 콘텐츠(ReactNode)는 기록 생략.
function toMessage(input: unknown): string | null {
  if (typeof input === "string") return input.trim() || null;
  if (typeof input === "number") return String(input);
  return null;
}

// 토스트 1건을 히스토리에 기록.
export function recordToast(level: ToastLevel, message: unknown): void {
  const msg = toMessage(message);
  if (!msg) return;
  useToastHistoryStore.getState().add({ level, message: msg });
}

let installed = false;

// sonner `toast` 싱글톤의 레벨 메서드를 1회 래핑한다. 앱 전역의 모든 호출처(직접 import 포함)가
// 같은 객체를 참조하므로, 호출부를 한 곳도 고치지 않고 모든 토스트를 캡처할 수 있다.
// (bare `toast()` 호출은 바인딩 교체가 불가 → persistentToast.message 등은 lib/toast.ts 에서 직접 기록)
export function installToastHistoryCapture(): void {
  if (installed) return;
  installed = true;
  const levels: ToastLevel[] = [
    "success",
    "error",
    "warning",
    "info",
    "message",
  ];
  const target = toast as unknown as Record<string, unknown>;
  for (const level of levels) {
    const original = target[level];
    if (typeof original !== "function") continue;
    const fn = original as (...args: unknown[]) => unknown;
    target[level] = (...args: unknown[]) => {
      recordToast(level, args[0]);
      return fn(...args);
    };
  }
}
