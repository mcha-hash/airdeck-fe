import { act, fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { SessionCountdown } from "@/components/layout/session-countdown";
import { setSessionExpiresAt } from "@/lib/auth/token-expiry";
import { refresh as refreshSession } from "@/services/auth";
import { redirectToLogin } from "@/lib/api/client";
import { toast } from "sonner";

jest.mock("@/services/auth", () => ({
  refresh: jest.fn(),
}));

jest.mock("@/lib/api/client", () => ({
  redirectToLogin: jest.fn(),
}));

// handleRefresh 는 소프트 네비게이션(useRouter().replace)을 쓴다 — 토스트가
// 페인트되기 전에 문서가 파기되는 window.location 하드 네비게이션 문제 회피.
const replaceMock = jest.fn();
jest.mock("@/lib/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const refreshMock = refreshSession as jest.MockedFunction<typeof refreshSession>;
const redirectMock = redirectToLogin as jest.MockedFunction<typeof redirectToLogin>;
const toastSuccessMock = toast.success as jest.MockedFunction<typeof toast.success>;
const toastErrorMock = toast.error as jest.MockedFunction<typeof toast.error>;

describe("SessionCountdown", () => {
  beforeEach(() => {
    window.localStorage.clear();
    refreshMock.mockReset();
    refreshMock.mockResolvedValue(undefined);
    redirectMock.mockReset();
    replaceMock.mockReset();
    toastSuccessMock.mockReset();
    toastErrorMock.mockReset();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test("저장된 만료 시각이 없으면 아무것도 렌더하지 않는다", () => {
    const { container } = renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });
    expect(container).toBeEmptyDOMElement();
  });

  test("만료까지 남은 시간을 MM:SS 로 표시한다", () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(125);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });

    expect(screen.getByTestId("session-countdown")).toHaveTextContent("02:05");
  });

  test("시간이 흐르면 1초 단위로 갱신된다", () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(600);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });
    expect(screen.getByTestId("session-countdown")).toHaveTextContent("10:00");

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(screen.getByTestId("session-countdown")).toHaveTextContent("09:57");
  });

  test("만료 후에는 '재로그인' 라벨로 전환된다", () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(2);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(screen.getByTestId("session-countdown")).toHaveTextContent("재로그인");
  });

  test("만료 1분 초과면 자동 갱신을 호출하지 않는다", () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(120);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });

    act(() => {
      jest.advanceTimersByTime(30_000);
    });

    expect(refreshMock).not.toHaveBeenCalled();
  });

  test("만료 1분 이내로 진입하면 자동 갱신을 1회만 호출한다", () => {
    refreshMock.mockResolvedValue(undefined);
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(70); // 1분 10초

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });
    expect(refreshMock).not.toHaveBeenCalled();

    // 11초 진행 → 남은 59초 (임계 진입)
    act(() => {
      jest.advanceTimersByTime(11_000);
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);

    // 추가로 더 흘러도 같은 만료 시각이라 추가 호출 없음
    act(() => {
      jest.advanceTimersByTime(20_000);
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  test("클릭 시 수동 갱신: refresh 호출 + 성공 토스트", async () => {
    refreshMock.mockResolvedValue(undefined);
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(600);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });

    await act(async () => {
      fireEvent.click(screen.getByTestId("session-countdown"));
    });

    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(toastSuccessMock).toHaveBeenCalledWith("세션이 연장되었습니다.");
  });

  test("클릭 시 수동 갱신 실패하면 에러 토스트 + 로그인 페이지로 소프트 이동", async () => {
    refreshMock.mockRejectedValue(new Error("network"));
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(600);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });

    await act(async () => {
      fireEvent.click(screen.getByTestId("session-countdown"));
    });

    expect(toastErrorMock).toHaveBeenCalledWith(
      "세션이 만료되었습니다. 다시 로그인해 주세요."
    );
    // 하드 네비게이션(window.location)이 아닌 useRouter().replace 로 이동해야
    // 토스트가 언마운트 전에 페인트된다.
    expect(replaceMock).toHaveBeenCalledWith("/login");
    expect(redirectMock).not.toHaveBeenCalled();
  });

  test("만료 후 클릭 시 로그인 페이지로 이동 (refresh 미호출)", () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    setSessionExpiresAt(2);

    renderWithProviders(<SessionCountdown />, { defaultLang: "ko" });

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    const button = screen.getByTestId("session-countdown");
    expect(button).toHaveTextContent("재로그인");

    // 만료 임박 구간(<=60s) 진입 시점에 자동 갱신이 1회 발생할 수 있으므로
    // 만료 후 클릭 동작 자체를 검증하기 위해 호출 이력을 초기화한다.
    refreshMock.mockClear();

    act(() => {
      fireEvent.click(button);
    });

    expect(refreshMock).not.toHaveBeenCalled();
    expect(redirectMock).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("airdeck.session.expires_at")).toBeNull();
  });
});
