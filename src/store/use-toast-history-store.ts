import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// FE 토스트(스낵바) 기록 — 빨리 사라지는 알림을 헤더 벨 팝오버에서 다시 볼 수 있게 보관.
// 캡처는 lib/toast-history.ts 가 sonner toast 메서드를 래핑해 수행. 영속은 sessionStorage(탭 단위).
// 알림은 사용자(loginId)별 버킷으로 보관하여, 계정을 전환했다가 돌아와도 각 계정의 알림이 유지된다.
export type ToastLevel = "success" | "error" | "warning" | "info" | "message";

export interface ToastHistoryEntry {
  id: string;
  level: ToastLevel;
  message: string;
  ts: number; // epoch ms
}

interface UserBucket {
  entries: ToastHistoryEntry[];
  /** 마지막으로 팝오버를 연 시각 — 이후 들어온 항목 수를 "새 알림" 뱃지로 표시. */
  lastSeenAt: number;
}

// 링 버퍼 상한 — 사용자별 최근 N개만 유지(메모리/스토리지 비대 방지).
const MAX_ENTRIES = 50;

// ownerId 가 null(미로그인) 일 때 사용하는 버킷 키.
const GUEST_KEY = "__guest__";
const keyOf = (ownerId: string | null) => ownerId ?? GUEST_KEY;

interface ToastHistoryStore {
  /** 활성 사용자 버킷의 미러(팝오버가 직접 구독). byUser[ownerId] 와 항상 동기화된다. */
  entries: ToastHistoryEntry[];
  lastSeenAt: number;
  /** 현재 알림이 속한 사용자 식별자(loginId). */
  ownerId: string | null;
  /** 사용자별 알림 버킷. 계정 전환 후 복귀 시 복원의 원천. */
  byUser: Record<string, UserBucket>;
  add: (entry: { level: ToastLevel; message: string }) => void;
  markSeen: () => void;
  clear: () => void;
  /**
   * 활성 사용자를 전환한다. 같은 사용자면 무시. 다른 사용자면 해당 사용자의 버킷을
   * 활성 미러로 로드(없으면 빈 버킷) — 이전 사용자 버킷은 byUser 에 보존되어 복귀 시 복원된다.
   */
  setActiveUser: (userId: string | null) => void;
}

let seq = 0;

export const useToastHistoryStore = create<ToastHistoryStore>()(
  persist(
    (set) => ({
      entries: [],
      lastSeenAt: 0,
      ownerId: null,
      byUser: {},
      add: ({ level, message }) =>
        set((s) => {
          const ts = Date.now();
          const id = `${ts}-${seq++}`;
          const k = keyOf(s.ownerId);
          const prev = s.byUser[k]?.entries ?? [];
          // 최신이 앞으로 오도록 prepend 후 상한 slice.
          const entries = [{ id, level, message, ts }, ...prev].slice(
            0,
            MAX_ENTRIES,
          );
          return {
            entries,
            byUser: {
              ...s.byUser,
              [k]: { entries, lastSeenAt: s.byUser[k]?.lastSeenAt ?? 0 },
            },
          };
        }),
      markSeen: () =>
        set((s) => {
          const ts = Date.now();
          const k = keyOf(s.ownerId);
          return {
            lastSeenAt: ts,
            byUser: {
              ...s.byUser,
              [k]: { entries: s.byUser[k]?.entries ?? [], lastSeenAt: ts },
            },
          };
        }),
      clear: () =>
        set((s) => {
          const k = keyOf(s.ownerId);
          return {
            entries: [],
            byUser: {
              ...s.byUser,
              [k]: { entries: [], lastSeenAt: s.byUser[k]?.lastSeenAt ?? 0 },
            },
          };
        }),
      setActiveUser: (userId) =>
        set((s) => {
          if (s.ownerId === userId) return s;
          const bucket = s.byUser[keyOf(userId)] ?? { entries: [], lastSeenAt: 0 };
          return {
            ownerId: userId,
            entries: bucket.entries,
            lastSeenAt: bucket.lastSeenAt,
          };
        }),
    }),
    {
      name: "airdeck-toast-history",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({
        entries: s.entries,
        lastSeenAt: s.lastSeenAt,
        ownerId: s.ownerId,
        byUser: s.byUser,
      }),
    },
  ),
);
