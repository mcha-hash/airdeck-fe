import { create } from "zustand";
import { todayInTz } from "@/components/dashboard/_constants";

// 대시보드 상단 "당일 운항(Today Flights)" 날짜 선택기와 하단 위젯(당일 운항 요약 등)을
// 한 날짜로 묶기 위한 공유 상태. 날짜 변경 시 연동된 위젯이 함께 그 날짜로 갱신된다.
interface DashboardDateStore {
  /** 선택 날짜 (YYYY-MM-DD, Asia/Seoul) */
  date: string;
  setDate: (date: string) => void;
}

export const useDashboardDateStore = create<DashboardDateStore>((set) => ({
  date: todayInTz(),
  setDate: (date) => set({ date }),
}));
