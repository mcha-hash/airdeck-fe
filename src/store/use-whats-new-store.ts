import { create } from "zustand";

const STORAGE_KEY = "airdeck.whatsnew.lastSeenVersion";

interface WhatsNewStore {
  open: boolean;
  hasUnseen: boolean;
  /** SSR 가드 후 localStorage 와 현재 버전 비교. hasUnseen 갱신. */
  sync: () => void;
  openDialog: () => void;
  /** 다이얼로그 닫기 + 현재 버전을 lastSeen 으로 저장 + hasUnseen=false */
  dismiss: () => void;
}

export const useWhatsNewStore = create<WhatsNewStore>((set) => ({
  open: false,
  hasUnseen: false,

  sync: () => {
    if (typeof window === "undefined") return;
    const current = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
    const lastSeen = localStorage.getItem(STORAGE_KEY) ?? "";
    const hasUnseen = Boolean(current) && current !== lastSeen;
    set({ hasUnseen });
  },

  openDialog: () => set({ open: true }),

  dismiss: () => {
    if (typeof window !== "undefined") {
      const current = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
      if (current) {
        localStorage.setItem(STORAGE_KEY, current);
      }
    }
    set({ open: false, hasUnseen: false });
  },
}));
