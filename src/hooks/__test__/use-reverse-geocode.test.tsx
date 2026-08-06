import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useReverseGeocode } from "../use-reverse-geocode";

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

/** resolve/reject 를 테스트에서 직접 제어할 수 있는 deferred promise. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function mockFetchResponse(placeName: string) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ features: [{ place_name: placeName }] }),
  } as Response;
}

// 훅은 Mapbox 토큰이 없으면 query 를 disabled 로 둔다. 토큰은 git 미추적 `.env` 에만 있어
// 실행 환경에 따라 유무가 갈리므로(로컬 통과·CI 실패), 테스트가 직접 주입·복원한다.
const ORIGINAL_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

describe("useReverseGeocode", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = "test-token";
    global.fetch = jest.fn();
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = ORIGINAL_TOKEN;
    jest.restoreAllMocks();
  });

  test("토큰이 없으면 fetch 하지 않는다 (query disabled)", () => {
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

    const { result } = renderHook(() => useReverseGeocode(37.5, 127.0), {
      wrapper: wrapper(),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("lat/lng 가 없으면 fetch 하지 않는다 (query disabled)", () => {
    const { result } = renderHook(
      () => useReverseGeocode(undefined, undefined),
      { wrapper: wrapper() }
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("lat/lng 가 주어지면 Mapbox reverse geocoding 을 호출하고 address 를 반환한다", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(mockFetchResponse("Seoul, South Korea"));

    const { result } = renderHook(() => useReverseGeocode(37.5, 127.0), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.address).toBe("Seoul, South Korea");

    const calledUrl = (global.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(calledUrl).toContain("127,37.5.json"); // lng,lat 순서
    expect(calledUrl).toContain("language=en");
  });

  test("language 파라미터가 쿼리에 반영된다", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(mockFetchResponse("서울"));

    const { result } = renderHook(() => useReverseGeocode(37.5, 127.0, "ko"), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const calledUrl = (global.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(calledUrl).toContain("language=ko");
  });

  test("[경합] lat/lng 가 빠르게 바뀌면 이전 좌표 응답이 최신 좌표 상태를 덮어쓰지 않는다", async () => {
    const d1 = deferred<Response>();
    const d2 = deferred<Response>();
    let call = 0;
    (global.fetch as jest.Mock).mockImplementation(() => {
      call += 1;
      return call === 1 ? d1.promise : d2.promise;
    });

    const { result, rerender } = renderHook(
      ({ lat, lng }: { lat: number; lng: number }) => useReverseGeocode(lat, lng),
      { wrapper: wrapper(), initialProps: { lat: 37.5, lng: 127.0 } }
    );

    // 좌표를 즉시 변경 (첫 좌표 요청이 아직 pending 인 상태에서)
    rerender({ lat: 35.1, lng: 129.0 });

    // 두 번째(최신) 좌표 응답이 먼저 도착
    d2.resolve(mockFetchResponse("Busan, South Korea"));
    await waitFor(() => expect(result.current.data?.address).toBe("Busan, South Korea"));

    // 첫 번째(구) 좌표 응답이 뒤늦게 도착 — 최신 상태를 덮어쓰면 결함
    d1.resolve(mockFetchResponse("Seoul, South Korea"));
    await new Promise((r) => setTimeout(r, 0));

    expect(result.current.data?.address).toBe("Busan, South Korea");
  });

  test("동일 좌표로 재호출 시 캐시를 재사용하고 fetch 를 다시 호출하지 않는다 (staleTime: Infinity)", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(mockFetchResponse("Seoul, South Korea"));
    const testWrapper = wrapper();

    const { result, rerender } = renderHook(
      ({ lat, lng }: { lat: number; lng: number }) => useReverseGeocode(lat, lng),
      { wrapper: testWrapper, initialProps: { lat: 37.5, lng: 127.0 } }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(global.fetch).toHaveBeenCalledTimes(1);

    rerender({ lat: 40, lng: 130 }); // 다른 좌표로 변경 후
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(global.fetch).toHaveBeenCalledTimes(2);

    rerender({ lat: 37.5, lng: 127.0 }); // 원래 좌표로 복귀 — 캐시 사용
    await waitFor(() => expect(result.current.data?.address).toBe("Seoul, South Korea"));
    expect(global.fetch).toHaveBeenCalledTimes(2); // 추가 호출 없음
  });
});
