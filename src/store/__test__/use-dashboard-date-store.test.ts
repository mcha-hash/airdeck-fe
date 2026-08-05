import { useDashboardDateStore } from "@/store/use-dashboard-date-store";
import { todayInTz } from "@/lib/tz";

beforeEach(() => {
  useDashboardDateStore.setState({ date: todayInTz() });
});

describe("useDashboardDateStore", () => {
  test("초기값은 오늘 날짜(Asia/Seoul)", () => {
    expect(useDashboardDateStore.getState().date).toBe(todayInTz());
  });

  test("setDate — 날짜 갱신", () => {
    useDashboardDateStore.getState().setDate("2026-01-01");
    expect(useDashboardDateStore.getState().date).toBe("2026-01-01");
  });
});
