import { create } from "zustand";
import { DailyFlightLog } from "@/types/documentation";

interface DailyFlightLogStore {
  selectedLog: DailyFlightLog | null;
  setSelectedLog: (log: DailyFlightLog | null) => void;
  logs: DailyFlightLog[];
  setLogs: (logs: DailyFlightLog[]) => void;
  deleteLog: (id: string) => void;
  updateLog: (log: DailyFlightLog) => void;
  isLoading: boolean;
  setIsLoading: (isLoading: boolean) => void;
}

export const useDailyFlightLogStore = create<DailyFlightLogStore>((set) => ({
  selectedLog: null,
  setSelectedLog: (log) => set({ selectedLog: log }),
  logs: [],
  setLogs: (logs) => set({ logs }),
  deleteLog: (id) => set((state) => ({ 
    logs: state.logs.filter((log) => log.id !== id),
    selectedLog: state.selectedLog?.id === id ? null : state.selectedLog
  })),
  updateLog: (updatedLog) => set((state) => ({
    logs: state.logs.map((log) => log.id === updatedLog.id ? updatedLog : log),
    selectedLog: state.selectedLog?.id === updatedLog.id ? updatedLog : state.selectedLog
  })),
  isLoading: false,
  setIsLoading: (isLoading) => set({ isLoading }),
}));
