import { create } from "zustand";
import { DailyFlightLog } from "@/services/daily-flight-log";

interface DailyFlightLogStore {
  selectedLog: DailyFlightLog | null;
  setSelectedLog: (log: DailyFlightLog | null) => void;
}

export const useDailyFlightLogStore = create<DailyFlightLogStore>((set) => ({
  selectedLog: null,
  setSelectedLog: (log) => set({ selectedLog: log }),
}));
