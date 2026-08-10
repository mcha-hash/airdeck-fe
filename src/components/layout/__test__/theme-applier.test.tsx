import { render } from "@testing-library/react";
import { ThemeApplier } from "@/components/layout/theme-applier";

// useUserSetting / useTheme 을 대체해 ThemeApplier 의 해석 규칙만 검증한다.
const setThemeMock = jest.fn();
let settingValue: string | undefined;

jest.mock("@/services/user-settings", () => ({
  useUserSetting: () => ({ data: { displayTheme: settingValue } }),
}));
jest.mock("@/components/layout/theme-provider", () => ({
  useTheme: () => ({ theme: "light", setTheme: setThemeMock }),
}));

/**
 * prefers-color-scheme 을 모킹한다. 브라우저와 동일하게 **같은 MediaQueryList 객체의
 * matches 가 바뀌고** 등록된 리스너가 발화하는 방식이어야 한다 — 객체를 갈아끼우면
 * 이미 구독한 쪽이 옛 객체를 보고 있어 실제 동작을 재현하지 못한다.
 */
function mockColorScheme(prefersDark: boolean) {
  const listeners: Array<() => void> = [];
  const mq = {
    matches: prefersDark,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: (_: string, cb: () => void) => listeners.push(cb),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  };
  (window.matchMedia as unknown as jest.Mock).mockImplementation(() => mq);
  return {
    /** OS 설정이 바뀐 상황 — matches 를 바꾸고 change 리스너를 발화시킨다. */
    switchTo(dark: boolean) {
      mq.matches = dark;
      listeners.forEach((cb) => cb());
    },
  };
}

describe("ThemeApplier — 사용자 테마 설정 적용", () => {
  beforeEach(() => {
    setThemeMock.mockClear();
    settingValue = undefined;
  });

  test("displayTheme=dark 이면 다크로 적용한다", () => {
    settingValue = "dark";
    render(<ThemeApplier />);
    expect(setThemeMock).toHaveBeenCalledWith("dark");
  });

  test("displayTheme=light 이면 라이트로 적용한다", () => {
    settingValue = "light";
    render(<ThemeApplier />);
    expect(setThemeMock).toHaveBeenCalledWith("light");
  });

  test("설정이 없으면 테마를 건드리지 않는다 (캐시된 테마 유지)", () => {
    settingValue = undefined;
    render(<ThemeApplier />);
    expect(setThemeMock).not.toHaveBeenCalled();
  });

  test("알 수 없는 값이면 테마를 건드리지 않는다", () => {
    settingValue = "sepia";
    render(<ThemeApplier />);
    expect(setThemeMock).not.toHaveBeenCalled();
  });

  test("displayTheme=system + OS 다크 → 다크", () => {
    settingValue = "system";
    mockColorScheme(true);
    render(<ThemeApplier />);
    expect(setThemeMock).toHaveBeenCalledWith("dark");
  });

  test("displayTheme=system + OS 라이트 → 라이트", () => {
    settingValue = "system";
    mockColorScheme(false);
    render(<ThemeApplier />);
    expect(setThemeMock).toHaveBeenCalledWith("light");
  });

  test("system 일 때 OS 설정이 바뀌면 새로고침 없이 따라간다", () => {
    settingValue = "system";
    const os = mockColorScheme(false);
    render(<ThemeApplier />);
    expect(setThemeMock).toHaveBeenLastCalledWith("light");

    os.switchTo(true);
    expect(setThemeMock).toHaveBeenLastCalledWith("dark");

    os.switchTo(false);
    expect(setThemeMock).toHaveBeenLastCalledWith("light");
  });
});
