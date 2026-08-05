import { act, renderHook } from "@testing-library/react";
import { useCountUp } from "../use-count-up";

// requestAnimationFrame 은 jest modern fake timers 가 함께 페이크 처리한다
// (advanceTimersByTime 으로 rAF 콜백을 구동, 타임스탬프도 실제 흐른 ms 만큼 증가).
beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useCountUp", () => {
  test("최초 마운트 값은 0, rAF 진행에 따라 target 으로 점진 수렴", () => {
    const { result } = renderHook(() => useCountUp(100, 100));
    expect(result.current).toBe(0);

    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(100);

    act(() => {
      jest.advanceTimersByTime(200); // duration(100ms) 초과 → 완료
    });
    expect(result.current).toBe(100);
  });

  test("target 이 리렌더 후에도 동일하면 애니메이션 재생 안 함", () => {
    const rafSpy = jest.spyOn(window, "requestAnimationFrame");
    const { result, rerender } = renderHook(
      ({ target }) => useCountUp(target, 100),
      { initialProps: { target: 50 } }
    );

    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(result.current).toBe(50);

    const callsBeforeRerender = rafSpy.mock.calls.length;
    rerender({ target: 50 });
    expect(rafSpy.mock.calls.length).toBe(callsBeforeRerender);
    expect(result.current).toBe(50);
  });

  test("애니메이션 도중 target 변경 시 현재 표시값에서 이어서 보간(점프 없음)", () => {
    const { result, rerender } = renderHook(
      ({ target }) => useCountUp(target, 200),
      { initialProps: { target: 100 } }
    );

    act(() => {
      jest.advanceTimersByTime(80); // progress ~40%
    });
    const midValue = result.current;
    expect(midValue).toBeGreaterThan(0);
    expect(midValue).toBeLessThan(100);

    rerender({ target: 200 });

    // 다음 rAF tick 직후에도 값이 midValue 아래로 급락하면 안 된다(연속 보간).
    act(() => {
      jest.advanceTimersByTime(16);
    });
    expect(result.current).toBeGreaterThanOrEqual(midValue);
  });

  test("unmount 시 예약된 rAF 를 취소한다", () => {
    const cancelSpy = jest.spyOn(window, "cancelAnimationFrame");
    const { unmount } = renderHook(() => useCountUp(100, 500));

    unmount();

    expect(cancelSpy).toHaveBeenCalled();
  });
});
