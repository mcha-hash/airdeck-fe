import { create } from "zustand";
import type { FlightplanRequest } from "@/services/flightplan";

// FPL form 데이터의 화면단 draft 보관 — scheduleId 별 격리.
// persist 미들웨어 미사용 → 새로고침 시 휘발 (사용자 의도: 세션 내만).
// 다른 탭/페이지 다녀와도 메모리에 유지.
interface FlightplanDraftState {
  drafts: Record<string, FlightplanRequest>;
  saveDraft: (scheduleId: string, data: FlightplanRequest) => void;
  loadDraft: (scheduleId: string) => FlightplanRequest | undefined;
  clearDraft: (scheduleId: string) => void;
  hasDraft: (scheduleId: string) => boolean;
}

export const useFlightplanDraftStore = create<FlightplanDraftState>(
  (set, get) => ({
    drafts: {},
    saveDraft: (scheduleId, data) =>
      set((state) => ({
        drafts: { ...state.drafts, [scheduleId]: data },
      })),
    loadDraft: (scheduleId) => get().drafts[scheduleId],
    clearDraft: (scheduleId) =>
      set((state) => {
        if (!(scheduleId in state.drafts)) return state;
        const next = { ...state.drafts };
        delete next[scheduleId];
        return { drafts: next };
      }),
    hasDraft: (scheduleId) => scheduleId in get().drafts,
  })
);
