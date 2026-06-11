import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// FE 토스트(스낵바) 기록 — 빨리 사라지는 알림을 헤더 벨 팝오버에서 다시 볼 수 있게 보관.
// 캡처는 lib/toast-history.ts 가 sonner toast 메서드를 래핑해 수행. 영속은 sessionStorage(탭 단위).
export type ToastLevel = "success" | "error" | "warning" | "info" | "message";

export interface ToastHistoryEntry {
  id: string;
  level: ToastLevel;
  message: string;
  ts: number; // epoch ms
}

// 링 버퍼 상한 — 최근 N개만 유지(메모리/스토리지 비대 방지).
const MAX_ENTRIES = 50;

interface ToastHistoryStore {
  entries: ToastHistoryEntry[];
  /** 마지막으로 팝오버를 연 시각 — 이후 들어온 항목 수를 "새 알림" 뱃지로 표시. */
  lastSeenAt: number;
  add: (entry: { level: ToastLevel; message: string }) => void;
  markSeen: () => void;
  clear: () => void;
}

let seq = 0;

export const useToastHistoryStore = create<ToastHistoryStore>()(
  persist(
    (set) => ({
      entries: [],
      lastSeenAt: 0,
      add: ({ level, message }) =>
        set((s) => {
          const ts = Date.now();
          const id = `${ts}-${seq++}`;
          // 최신이 앞으로 오도록 prepend 후 상한 slice.
          return {
            entries: [{ id, level, message, ts }, ...s.entries].slice(
              0,
              MAX_ENTRIES,
            ),
          };
        }),
      markSeen: () => set({ lastSeenAt: Date.now() }),
      clear: () => set({ entries: [] }),
    }),
    {
      name: "airdeck-toast-history",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ entries: s.entries, lastSeenAt: s.lastSeenAt }),
    },
  ),
);
