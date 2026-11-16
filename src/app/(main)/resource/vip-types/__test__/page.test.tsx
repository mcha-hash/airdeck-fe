import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import VipTypesPage from "@/app/(main)/resource/vip-types/page";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/resource/vip-types",
}));

describe("VipTypesPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 VIP 유형 카드를 렌더한다", async () => {
    getMock.mockResolvedValue([
      {
        code: "KIP",
        name: "KE VIP",
        description: "대한항공 VIP 승객",
      },
    ]);

    renderWithProviders(<VipTypesPage />);

    await waitFor(() => {
      // 반응형 이중 렌더(모바일 카드 + 데스크톱 테이블)로 jsdom 에선 중복 매치 → 첫 매치만 확인
      expect(screen.getAllByText("KE VIP")[0]).toBeInTheDocument();
    });
    expect(screen.getAllByText("KIP")[0]).toBeInTheDocument();
  });

  test("빈 목록 상태에서 안내 메시지가 표시된다", async () => {
    getMock.mockResolvedValue([]);

    renderWithProviders(<VipTypesPage />);

    await waitFor(() => {
      expect(screen.getByText("No VIP types defined")).toBeInTheDocument();
    });
  });

  test("에러 상태에서 실패 메시지가 표시된다", async () => {
    getMock.mockRejectedValue(new Error("Network Error"));

    renderWithProviders(<VipTypesPage />);

    await waitFor(() => {
      expect(screen.getByText("Failed to load VIP types")).toBeInTheDocument();
    });
  });
});
