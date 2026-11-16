import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import HeliportsPage from "@/app/(main)/resource/heliports/page";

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
  usePathname: () => "/resource/heliports",
}));

describe("HeliportsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 카드 렌더, heliports 경로 호출", async () => {
    getMock.mockResolvedValue([
      {
        id: "h1",
        heliportCode: "RKSS",
        heliportName: "Gimpo",
        region: "Seoul",
        status: "ACTIVE",
      },
    ]);
    renderWithProviders(<HeliportsPage />);
    await waitFor(() => {
      // 반응형 이중 렌더(모바일 카드 + 데스크톱 테이블)로 jsdom 에선 중복 매치 → 첫 매치만 확인
      expect(screen.getAllByText("RKSS")[0]).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/heliports",
      expect.objectContaining({
        query: expect.any(Object),
      })
    );
  });

  test("에러 상태 노출", async () => {
    getMock.mockRejectedValue(new Error("boom"));
    renderWithProviders(<HeliportsPage />);
    await waitFor(() => {
      expect(screen.getByTestId("heliport-error")).toBeInTheDocument();
    });
  });
});
