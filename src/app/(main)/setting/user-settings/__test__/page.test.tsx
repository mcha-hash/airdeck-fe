import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import UserSettingsPage from "@/app/(main)/setting/user-settings/page";

const getMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: jest.fn(),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn(),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

describe("UserSettingsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
  });

  test("카테고리(5개)가 좌측에 렌더되고 초기 선택은 Display", async () => {
    getMock.mockResolvedValue({
      userId: "u1",
      displayTheme: "dark",
      dashboardFontSizePx: 14,
      dateFormat: "YYYY-MM-DD",
      timeFormat: "HH:mm",
      timezone: "Asia/Seoul",
      notificationsEmailEnabled: true,
      listPageSize: 20,
    });

    renderWithProviders(<UserSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByTestId("user-settings-category-Display")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByTestId("user-settings-category-Date & Time")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("user-settings-category-Notifications")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("user-settings-category-Dashboard")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("user-settings-category-List")
    ).toBeInTheDocument();

    // 기본 선택 Display → displayTheme, dashboardFontSizePx 렌더
    expect(
      screen.getByTestId("user-setting-row-displayTheme")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("user-setting-row-dashboardFontSizePx")
    ).toBeInTheDocument();
  });

  test("카테고리 클릭 시 해당 그룹 필드만 표시된다", async () => {
    getMock.mockResolvedValue({
      userId: "u1",
      displayTheme: "dark",
      notificationsEmailEnabled: true,
    });

    renderWithProviders(<UserSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByTestId("user-settings-category-Notifications")
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByTestId("user-settings-category-Notifications")
    );

    await waitFor(() => {
      expect(
        screen.getByTestId("user-setting-row-notificationsEmailEnabled")
      ).toBeInTheDocument();
    });
    // Display 필드는 안 보여야 함
    expect(
      screen.queryByTestId("user-setting-row-displayTheme")
    ).toBeNull();
  });

  test("에러 상태 → Failed to load 메시지", async () => {
    getMock.mockRejectedValue(new Error("Network"));

    renderWithProviders(<UserSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByText("Failed to load user settings")
      ).toBeInTheDocument();
    });
  });

  test("글자 크기 프리셋 선택 후 Save → partial update PUT 호출", async () => {
    getMock.mockResolvedValue({
      userId: "u1",
      dashboardFontSizePx: 14,
    });
    putMock.mockResolvedValue({
      userId: "u1",
      dashboardFontSizePx: 18,
    });

    renderWithProviders(<UserSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByTestId("user-setting-row-dashboardFontSizePx")
      ).toBeInTheDocument();
    });

    // "아주 크게"(18px) 프리셋 선택
    fireEvent.click(screen.getByTestId("font-size-preset-18"));

    fireEvent.click(screen.getByTestId("user-settings-save"));

    await waitFor(() => {
      // partial update — 변경된 필드만 body 에 포함
      expect(putMock).toHaveBeenCalledWith("/api/v1/user-settings", {
        dashboardFontSizePx: 18,
      });
    });
  });

  test("보안 카테고리 → 비밀번호 변경 PUT /api/v1/user-settings/password 호출", async () => {
    getMock.mockResolvedValue({ userId: "u1" });
    putMock.mockResolvedValue(undefined);

    renderWithProviders(<UserSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByTestId("user-settings-category-Security")
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("user-settings-category-Security"));

    await waitFor(() => {
      expect(
        screen.getByTestId("password-change-current")
      ).toBeInTheDocument();
    });

    fireEvent.change(screen.getByTestId("password-change-current"), {
      target: { value: "oldpass1" },
    });
    fireEvent.change(screen.getByTestId("password-change-new"), {
      target: { value: "newpass12" },
    });
    fireEvent.change(screen.getByTestId("password-change-confirm"), {
      target: { value: "newpass12" },
    });

    fireEvent.click(screen.getByTestId("password-change-submit"));

    await waitFor(() => {
      expect(putMock).toHaveBeenCalledWith("/api/v1/user-settings/password", {
        currentPassword: "oldpass1",
        newPassword: "newpass12",
      });
    });
  });

  test("boolean 필드 토글 → Save → PUT 호출", async () => {
    getMock.mockResolvedValue({
      userId: "u1",
      notificationsEmailEnabled: false,
    });
    putMock.mockResolvedValue({
      userId: "u1",
      notificationsEmailEnabled: true,
    });

    renderWithProviders(<UserSettingsPage />);

    await waitFor(() => {
      expect(
        screen.getByTestId("user-settings-category-Notifications")
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByTestId("user-settings-category-Notifications")
    );

    await waitFor(() => {
      expect(
        screen.getByTestId("user-setting-row-notificationsEmailEnabled")
      ).toBeInTheDocument();
    });

    // Switch 는 role="switch" 로 렌더
    const switches = screen.getAllByRole("switch");
    fireEvent.click(switches[0]);

    fireEvent.click(screen.getByTestId("user-settings-save"));

    await waitFor(() => {
      expect(putMock).toHaveBeenCalledWith("/api/v1/user-settings", {
        notificationsEmailEnabled: true,
      });
    });
  });
});
