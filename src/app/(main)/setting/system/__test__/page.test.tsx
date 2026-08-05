import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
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

// SETTING_META 등록 키를 사용. resolveLabel 은 getSettingMeta(settingKey).label 을 우선 사용.
// companyName → "Company Name" (General), defaultPageSize → "Default Page Size" (General)
// maintenanceMode → "Maintenance Mode" (Operations / BOOLEAN)

describe("SystemPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    putMock.mockReset();
  });

  test("카테고리 목록과 초기 선택 그룹의 설정이 렌더된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "companyName",
        settingValue: "AirDeck Corp",
        settingType: "STRING",
        category: "General",
        sortOrder: 1,
      },
      {
        settingKey: "maintenanceMode",
        settingValue: "false",
        settingType: "BOOLEAN",
        category: "Operations",
        sortOrder: 1,
      },
      {
        settingKey: "defaultPageSize",
        settingValue: "20",
        settingType: "INTEGER",
        category: "General",
        sortOrder: 2,
      },
    ]);

    renderWithProviders(<SystemPage />);

    // 카테고리(좌측)
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /General/ })
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Operations/ })
    ).toBeInTheDocument();

    // 초기 선택 그룹은 SETTING_CATEGORY_ORDER 기준 (General 이 Operations 보다 앞)
    expect(screen.getByText("Company Name")).toBeInTheDocument();
    expect(screen.getByText("Default Page Size")).toBeInTheDocument();
  });

  // BE 는 category 를 대문자(GENERAL/OPERATIONS 등)로 내려준다. orderCategories 가
  // SETTING_CATEGORY_ORDER(TitleCase)와 대소문자 무관 매칭을 못 하면 알파벳 폴백으로
  // 밀려나는 회귀가 있었다 — 대문자 입력으로 실제 정렬 순서를 검증한다.
  test("BE 대문자 category(GENERAL/OPERATIONS)도 SETTING_CATEGORY_ORDER 순서로 표시된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "maintenanceMode",
        settingValue: "false",
        settingType: "BOOLEAN",
        category: "OPERATIONS",
        sortOrder: 1,
      },
      {
        settingKey: "companyName",
        settingValue: "AirDeck Corp",
        settingType: "STRING",
        category: "GENERAL",
        sortOrder: 1,
      },
    ]);

    renderWithProviders(<SystemPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /General/ })
      ).toBeInTheDocument();
    });

    const categoryButtons = screen
      .getAllByRole("button")
      .filter((b) => /General|Operations/.test(b.textContent ?? ""));
    // SETTING_CATEGORY_ORDER: General 이 Operations 보다 앞이어야 한다.
    expect(categoryButtons[0]).toHaveTextContent("General");
    expect(categoryButtons[1]).toHaveTextContent("Operations");

    // 초기 선택 그룹도 순서상 첫 항목인 General
    expect(screen.getByText("Company Name")).toBeInTheDocument();
  });

  test("다른 카테고리 버튼 클릭 시 해당 그룹 설정만 표시된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "companyName",
        settingValue: "AirDeck Corp",
        settingType: "STRING",
        category: "General",
        sortOrder: 1,
      },
      {
        settingKey: "maintenanceMode",
        settingValue: "false",
        settingType: "BOOLEAN",
        category: "Operations",
        sortOrder: 1,
      },
    ]);

    renderWithProviders(<SystemPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /General/ })
      ).toBeInTheDocument();
    });

    // 기본: General 선택됨 (SETTING_CATEGORY_ORDER 기준) → Company Name 보임
    expect(screen.getByText("Company Name")).toBeInTheDocument();

    // Operations 클릭 → Maintenance Mode 보임
    fireEvent.click(screen.getByRole("button", { name: /Operations/ }));
    await waitFor(() => {
      expect(screen.getByText("Maintenance Mode")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 Failed to load settings 메시지가 표시된다", async () => {
    getMock.mockRejectedValue(new Error("Network Error"));

    renderWithProviders(<SystemPage />);

    await waitFor(() => {
      expect(screen.getByText("Failed to load settings")).toBeInTheDocument();
    });
  });

  test("빈 데이터 상태에서 No settings found 메시지가 표시된다", async () => {
    getMock.mockResolvedValue([]);

    renderWithProviders(<SystemPage />);

    await waitFor(() => {
      expect(screen.getByText("No settings found")).toBeInTheDocument();
    });
  });

  test("값 변경 후 Save 클릭 시 PUT이 호출된다", async () => {
    getMock.mockResolvedValue([
      {
        settingKey: "companyName",
        settingValue: "AirDeck Corp",
        settingType: "STRING",
        category: "General",
        sortOrder: 1,
      },
    ]);
    putMock.mockResolvedValue({
      settingKey: "companyName",
      settingValue: "NewCorp",
    });

    renderWithProviders(<SystemPage />);

    await waitFor(() => {
      expect(screen.getByText("Company Name")).toBeInTheDocument();
    });

    const input = screen.getByRole("textbox", { name: /Company Name/ });
    fireEvent.change(input, { target: { value: "NewCorp" } });

    const saveButton = screen.getByRole("button", { name: "Save Changes" });
    fireEvent.click(saveButton);

    // 기본 scope 는 SERVER → /api/v1/server-settings/{key}. body 는 { settingValue } 만 전달.
    await waitFor(() => {
      expect(putMock).toHaveBeenCalledWith("/api/v1/server-settings/companyName", {
        settingValue: "NewCorp",
      });
    });
  });
});
