import { renderHook } from "@testing-library/react";
import { useScheduleNoMap } from "../use-schedule-no-map";
import { useScheduleList } from "@/services/schedule";
import type { Schedule } from "@/services/schedule";

jest.mock("@/services/schedule", () => ({
  useScheduleList: jest.fn(),
}));

const mockUseScheduleList = useScheduleList as jest.Mock;

function schedule(overrides: Partial<Schedule>): Schedule {
  return { id: "id-1", scheduleNo: "SC-1", ...overrides } as Schedule;
}

describe("useScheduleNoMap", () => {
  beforeEach(() => {
    mockUseScheduleList.mockReset();
  });

  test("id → scheduleNo 매핑을 구성한다", () => {
    mockUseScheduleList.mockReturnValue({
      data: [
        schedule({ id: "uuid-1", scheduleNo: "SC-0001" }),
        schedule({ id: "uuid-2", scheduleNo: "SC-0002" }),
      ],
      isPending: false,
    });

    const { result } = renderHook(() => useScheduleNoMap());

    expect(result.current.lookup("uuid-1")).toBe("SC-0001");
    expect(result.current.lookup("uuid-2")).toBe("SC-0002");
    expect(result.current.map.size).toBe(2);
  });

  test("id 또는 scheduleNo 가 없는 항목은 map 에서 제외한다", () => {
    mockUseScheduleList.mockReturnValue({
      data: [
        schedule({ id: undefined, scheduleNo: "SC-0001" }),
        schedule({ id: "uuid-2", scheduleNo: undefined }),
        schedule({ id: "uuid-3", scheduleNo: "SC-0003" }),
      ],
      isPending: false,
    });

    const { result } = renderHook(() => useScheduleNoMap());

    expect(result.current.map.size).toBe(1);
    expect(result.current.lookup("uuid-3")).toBe("SC-0003");
  });

  test("매핑에 없는 id 는 앞 8자리로 fallback 한다", () => {
    mockUseScheduleList.mockReturnValue({ data: [], isPending: false });

    const { result } = renderHook(() => useScheduleNoMap());

    expect(result.current.lookup("abcdefgh-1234-5678")).toBe("abcdefgh");
  });

  test("id 가 null/undefined 이면 '-' 를 반환한다", () => {
    mockUseScheduleList.mockReturnValue({ data: [], isPending: false });

    const { result } = renderHook(() => useScheduleNoMap());

    expect(result.current.lookup(undefined)).toBe("-");
    expect(result.current.lookup(null)).toBe("-");
  });

  test("query.data 가 undefined 이면 빈 map 을 반환한다", () => {
    mockUseScheduleList.mockReturnValue({ data: undefined, isPending: true });

    const { result } = renderHook(() => useScheduleNoMap());

    expect(result.current.map.size).toBe(0);
    expect(result.current.isPending).toBe(true);
  });

  test("query.data 참조가 바뀌지 않으면 map 을 재사용한다(불필요 재계산 없음)", () => {
    const data = [schedule({ id: "uuid-1", scheduleNo: "SC-0001" })];
    mockUseScheduleList.mockReturnValue({ data, isPending: false });

    const { result, rerender } = renderHook(() => useScheduleNoMap());
    const firstMap = result.current.map;

    rerender();
    expect(result.current.map).toBe(firstMap);
  });

  test("query.data 가 새 배열로 바뀌면 map 을 재계산한다", () => {
    const dataV1 = [schedule({ id: "uuid-1", scheduleNo: "SC-0001" })];
    mockUseScheduleList.mockReturnValue({ data: dataV1, isPending: false });
    const { result, rerender } = renderHook(() => useScheduleNoMap());
    expect(result.current.lookup("uuid-1")).toBe("SC-0001");

    const dataV2 = [schedule({ id: "uuid-1", scheduleNo: "SC-0001-UPDATED" })];
    mockUseScheduleList.mockReturnValue({ data: dataV2, isPending: false });
    rerender();

    expect(result.current.lookup("uuid-1")).toBe("SC-0001-UPDATED");
  });
});
