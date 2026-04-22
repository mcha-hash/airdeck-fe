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

  test("목록이 로드되면 카테고리 섹션과 설정 항목을 렌더한다", async () => {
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

    await waitFor(() => {
      expect(screen.getByText("General")).toBeInTheDocument();
    });
    expect(screen.getByText("Features")).toBeInTheDocument();
    expect(screen.getByText("Site Title")).toBeInTheDocument();
    expect(screen.getByText("Feature Toggle")).toBeInTheDocument();
    expect(screen.getByText("Max Connections")).toBeInTheDocument();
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

    const input = screen.getByRole("textbox", { name: "Site Title" });
    fireEvent.change(input, { target: { value: "NewTitle" } });

    const saveButton = screen.getByRole("button", { name: "Save Changes" });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(putMock).toHaveBeenCalledWith("/api/v1/app-settings/site.title", {
        settingKey: "site.title",
        settingValue: "NewTitle",
      });
    });
  });
});
