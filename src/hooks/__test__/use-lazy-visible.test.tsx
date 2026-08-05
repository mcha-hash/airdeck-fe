import { act, render, screen } from "@testing-library/react";
import { useLazyVisible } from "../use-lazy-visible";

// jsdom 에는 IntersectionObserver 가 없으므로 테스트 안에서 제어 가능한 mock 을 정의한다.
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  observe = jest.fn();
  disconnect = jest.fn();
  unobserve = jest.fn();
  takeRecords = jest.fn(() => []);
  root = null;
  rootMargin = "";
  thresholds: number[] = [];

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.options = options;
    MockIntersectionObserver.instances.push(this);
  }

  trigger(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
}

let originalIntersectionObserver: typeof IntersectionObserver | undefined;

beforeEach(() => {
  MockIntersectionObserver.instances = [];
  originalIntersectionObserver = window.IntersectionObserver;
  window.IntersectionObserver =
    MockIntersectionObserver as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  if (originalIntersectionObserver) {
    window.IntersectionObserver = originalIntersectionObserver;
  } else {
    // @ts-expect-error - 원래 undefined 였던 환경 복원
    delete window.IntersectionObserver;
  }
});

function TestComponent(props: {
  threshold?: number;
  rootMargin?: string;
  once?: boolean;
}) {
  const { ref, visible } = useLazyVisible<HTMLDivElement>(props);
  return (
    <div ref={ref} data-testid="target">
      {visible ? "visible" : "hidden"}
    </div>
  );
}

describe("useLazyVisible", () => {
  test("마운트 시 observer.observe 를 대상 엘리먼트에 대해 호출한다", () => {
    render(<TestComponent />);
    expect(MockIntersectionObserver.instances).toHaveLength(1);
    const observer = MockIntersectionObserver.instances[0];
    expect(observer.observe).toHaveBeenCalledWith(screen.getByTestId("target"));
  });

  test("기본 옵션(threshold=0, rootMargin=200px)이 observer 생성자에 전달된다", () => {
    render(<TestComponent />);
    const observer = MockIntersectionObserver.instances[0];
    expect(observer.options).toEqual({ threshold: 0, rootMargin: "200px" });
  });

  test("intersecting 되면 visible=true 로 전환하고 (once 기본값) disconnect 한다", () => {
    render(<TestComponent />);
    const observer = MockIntersectionObserver.instances[0];

    act(() => observer.trigger(true));

    expect(screen.getByTestId("target")).toHaveTextContent("visible");
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
  });

  test("once=false 이면 뷰포트를 벗어날 때 다시 visible=false 로 되돌아간다", () => {
    render(<TestComponent once={false} />);
    const observer = MockIntersectionObserver.instances[0];

    act(() => observer.trigger(true));
    expect(screen.getByTestId("target")).toHaveTextContent("visible");
    expect(observer.disconnect).not.toHaveBeenCalled();

    act(() => observer.trigger(false));
    expect(screen.getByTestId("target")).toHaveTextContent("hidden");
  });

  test("unmount 시 observer.disconnect 로 정리한다", () => {
    const { unmount } = render(<TestComponent />);
    const observer = MockIntersectionObserver.instances[0];

    unmount();

    expect(observer.disconnect).toHaveBeenCalledTimes(1);
  });

  test("옵션(threshold/rootMargin/once)이 바뀌면 이전 observer 를 정리하고 새로 관찰한다", () => {
    const { rerender } = render(<TestComponent rootMargin="0px" />);
    const first = MockIntersectionObserver.instances[0];
    expect(first.options).toEqual({ threshold: 0, rootMargin: "0px" });

    rerender(<TestComponent rootMargin="100px" />);

    expect(first.disconnect).toHaveBeenCalledTimes(1);
    expect(MockIntersectionObserver.instances).toHaveLength(2);
    const second = MockIntersectionObserver.instances[1];
    expect(second.options).toEqual({ threshold: 0, rootMargin: "100px" });
  });

  test("IntersectionObserver 미지원 환경에서는 즉시 visible=true 로 fallback 한다", () => {
    // @ts-expect-error - 미지원 환경 시뮬레이션
    delete window.IntersectionObserver;
    render(<TestComponent />);
    expect(screen.getByTestId("target")).toHaveTextContent("visible");
  });
});
