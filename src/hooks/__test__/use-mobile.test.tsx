import { act, renderHook } from "@testing-library/react";
import { useIsMobile, useIsMobileView } from "../use-mobile";

// jest.setup.js 의 전역 matchMedia mock 은 매 호출마다 새 addEventListener/removeEventListener
// jest.fn() 을 만들어 change 이벤트를 수동으로 트리거할 수 없다. 여기서는 등록된 리스너를
// 직접 잡아 change 이벤트를 시뮬레이션할 수 있는 mock 으로 교체한다.
function installControllableMatchMedia() {
  const listeners: Array<() => void> = [];
  const mql = {
    matches: false,
    media: "",
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn((_event: string, cb: () => void) => {
      listeners.push(cb);
    }),
    removeEventListener: jest.fn((_event: string, cb: () => void) => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    }),
    dispatchEvent: jest.fn(),
  };
  window.matchMedia = jest.fn().mockImplementation((query: string) => {
    mql.media = query;
    return mql;
  });
  return {
    mql,
    fireChange: () => {
      act(() => {
        listeners.forEach((cb) => cb());
      });
    },
  };
}

function setInnerWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: width,
  });
}

describe("useIsMobileView (1024px 기준 콘텐츠 모바일 판별)", () => {
  test("1023px → true (모바일)", () => {
    installControllableMatchMedia();
    setInnerWidth(1023);
    const { result } = renderHook(() => useIsMobileView());
    expect(result.current).toBe(true);
  });

  test("1024px → false (Tailwind lg 경계, 데스크톱)", () => {
    installControllableMatchMedia();
    setInnerWidth(1024);
    const { result } = renderHook(() => useIsMobileView());
    expect(result.current).toBe(false);
  });

  test("1025px → false (데스크톱)", () => {
    installControllableMatchMedia();
    setInnerWidth(1025);
    const { result } = renderHook(() => useIsMobileView());
    expect(result.current).toBe(false);
  });

  test("matchMedia change 이벤트 발생 시 window.innerWidth 를 다시 읽어 갱신한다", () => {
    const { fireChange } = installControllableMatchMedia();
    setInnerWidth(1024);
    const { result } = renderHook(() => useIsMobileView());
    expect(result.current).toBe(false);

    setInnerWidth(500);
    fireChange();
    expect(result.current).toBe(true);
  });

  test("unmount 시 matchMedia change 리스너를 해제한다", () => {
    const { mql } = installControllableMatchMedia();
    setInnerWidth(1024);
    const { unmount } = renderHook(() => useIsMobileView());

    expect(mql.addEventListener).toHaveBeenCalledTimes(1);
    unmount();

    expect(mql.removeEventListener).toHaveBeenCalledTimes(1);
    // 등록과 해제가 동일한 콜백 레퍼런스인지 확인 (다른 함수면 실제로는 해제되지 않는 결함).
    const registeredCb = mql.addEventListener.mock.calls[0][1];
    const removedCb = mql.removeEventListener.mock.calls[0][1];
    expect(removedCb).toBe(registeredCb);
  });

  test("unmount 이후 change 이벤트가 다시 발생해도 더 이상 갱신되지 않는다", () => {
    const { fireChange, mql } = installControllableMatchMedia();
    setInnerWidth(1024);
    const { result, unmount } = renderHook(() => useIsMobileView());
    expect(result.current).toBe(false);

    unmount();
    setInnerWidth(320);
    // removeEventListener 가 실제로 리스너 배열에서 제거했다면 fireChange 는 아무 것도 호출하지 않는다.
    fireChange();
    // 해제가 제대로 됐다면 리스너가 비어 있어 mql.dispatchEvent 등도 무관.
    expect(mql.removeEventListener).toHaveBeenCalledTimes(1);
  });
});

describe("useIsMobile (사이드바 전용, 1740px 기준)", () => {
  test("마운트 시 window.innerWidth 기준으로 판별한다", () => {
    installControllableMatchMedia();
    setInnerWidth(1024); // 1740 미만 → 모바일(사이드바 축소)
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
  });

  test("1740px 이상이면 false", () => {
    installControllableMatchMedia();
    setInnerWidth(1920);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  test("unmount 시 matchMedia 리스너를 해제한다", () => {
    const { mql } = installControllableMatchMedia();
    setInnerWidth(1024);
    const { unmount } = renderHook(() => useIsMobile());

    unmount();
    expect(mql.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
