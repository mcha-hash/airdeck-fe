import { act, renderHook } from "@testing-library/react";
import { useNow } from "../use-now";

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-08-05T00:00:00.000Z"));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useNow", () => {
  test("마운트 시 현재 시각을 반환한다", () => {
    const { result } = renderHook(() => useNow());
    expect(result.current.toISOString()).toBe("2026-08-05T00:00:00.000Z");
  });

  test("intervalMs(기본 60초) 마다 시각을 갱신한다", () => {
    const { result } = renderHook(() => useNow());

    act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current.toISOString()).toBe("2026-08-05T00:01:00.000Z");

    act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current.toISOString()).toBe("2026-08-05T00:02:00.000Z");
  });

  test("커스텀 intervalMs 를 사용한다", () => {
    const { result } = renderHook(() => useNow(1_000));

    act(() => {
      jest.advanceTimersByTime(1_000);
    });
    expect(result.current.toISOString()).toBe("2026-08-05T00:00:01.000Z");
  });

  test("unmount 시 interval 을 정리한다 (clearInterval 호출 확인)", () => {
    const clearIntervalSpy = jest.spyOn(window, "clearInterval");
    const { unmount } = renderHook(() => useNow(1_000));

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
  });

  test("unmount 이후에는 시각이 더 이상 갱신되지 않는다", () => {
    const { result, unmount } = renderHook(() => useNow(1_000));
    unmount();

    // unmount 이후 타이머가 그대로 흘러도 (정상이라면) 콜백이 실행되지 않아야 한다.
    act(() => {
      jest.advanceTimersByTime(10_000);
    });
    // result.current 는 unmount 시점의 마지막 렌더값에 고정되어 있어야 한다.
    expect(result.current.toISOString()).toBe("2026-08-05T00:00:00.000Z");
  });

  test("intervalMs 변경 시 이전 interval 을 정리하고 새 값으로 재설정한다", () => {
    const clearIntervalSpy = jest.spyOn(window, "clearInterval");
    const { result, rerender } = renderHook(
      ({ intervalMs }) => useNow(intervalMs),
      { initialProps: { intervalMs: 1_000 } }
    );

    rerender({ intervalMs: 2_000 });
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1); // 이전 1초 interval 정리

    act(() => {
      jest.advanceTimersByTime(1_000); // 옛 간격(1초)로는 갱신되지 않아야 함
    });
    expect(result.current.toISOString()).toBe("2026-08-05T00:00:00.000Z");

    act(() => {
      jest.advanceTimersByTime(1_000); // 총 2초 → 새 간격(2초)로 갱신
    });
    expect(result.current.toISOString()).toBe("2026-08-05T00:00:02.000Z");
  });
});
