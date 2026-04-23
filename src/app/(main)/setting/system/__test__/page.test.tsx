import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SystemPage from "@/app/(main)/setting/system/page";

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

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SystemPage />
    </QueryClientProvider>
  );
}

describe("SystemPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
  });

  test("카테고리 목록과 초기 선택 그룹의 설정이 렌더된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "site.title",
        settingValue: "AirDeck",
        settingType: "STRING",
        category: "General",
        label: "Site Title",
        description: "사이트 제목",
        sortOrder: 1,
      },
      {
        settingKey: "feature.enabled",
        settingValue: "true",
        settingType: "BOOLEAN",
        category: "Features",
        label: "Feature Toggle",
        sortOrder: 1,
      },
      {
        settingKey: "max.connections",
        settingValue: "10",
        settingType: "INTEGER",
        category: "General",
        label: "Max Connections",
        sortOrder: 2,
      },
    ]);

    renderPage();

    // 카테고리(좌측)
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /General/ })
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Features/ })
    ).toBeInTheDocument();

    // 초기 선택 그룹은 SETTING_CATEGORY_ORDER 기준 (General 이 Features 보다 앞)
    expect(screen.getByText("Site Title")).toBeInTheDocument();
    expect(screen.getByText("Max Connections")).toBeInTheDocument();
  });

  test("다른 카테고리 버튼 클릭 시 해당 그룹 설정만 표시된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "site.title",
        settingValue: "AirDeck",
        settingType: "STRING",
        category: "General",
        label: "Site Title",
        sortOrder: 1,
      },
      {
        settingKey: "feature.enabled",
        settingValue: "true",
        settingType: "BOOLEAN",
        category: "Features",
        label: "Feature Toggle",
        sortOrder: 1,
      },
    ]);

    renderPage();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /General/ })
      ).toBeInTheDocument();
    });

    // 기본: General 선택됨 (SETTING_CATEGORY_ORDER 기준) → Site Title 보임
    expect(screen.getByText("Site Title")).toBeInTheDocument();

    // Features 클릭 → Feature Toggle 보임
    fireEvent.click(screen.getByRole("button", { name: /Features/ }));
    await waitFor(() => {
      expect(screen.getByText("Feature Toggle")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 Failed to load settings 메시지가 표시된다", async () => {
    getMock.mockRejectedValue(new Error("Network Error"));

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Failed to load settings")).toBeInTheDocument();
    });
  });

  test("빈 데이터 상태에서 No settings found 메시지가 표시된다", async () => {
    getMock.mockResolvedValue([]);

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("No settings found")).toBeInTheDocument();
    });
  });

  test("값 변경 후 Save 클릭 시 PUT이 호출된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "site.title",
        settingValue: "AirDeck",
        settingType: "STRING",
        category: "General",
        label: "Site Title",
        sortOrder: 1,
      },
    ]);
    putMock.mockResolvedValue({
      settingKey: "site.title",
      settingValue: "NewTitle",
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Site Title")).toBeInTheDocument();
    });

    const input = screen.getByRole("textbox", { name: /Site Title/ });
    fireEvent.change(input, { target: { value: "NewTitle" } });

    const saveButton = screen.getByRole("button", { name: "Save Changes" });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(putMock).toHaveBeenCalledWith("/api/v1/frontend-settings/site.title", {
        settingKey: "site.title",
        settingValue: "NewTitle",
      });
    });
  });
});
