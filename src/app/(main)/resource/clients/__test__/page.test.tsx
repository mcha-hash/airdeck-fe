import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import ClientsPage from "@/app/(main)/resource/clients/page";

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
}));

describe("ClientsPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("목록 로드 golden path", async () => {
    getMock.mockResolvedValue([
      {
        id: "co1",
        companyName: "Acme",
        ceoName: "홍길동",
        status: "ACTIVE",
      },
    ]);
    renderWithProviders(<ClientsPage />);
    await waitFor(() => {
      // 반응형 이중 렌더(모바일 카드 + 데스크톱 테이블)로 jsdom 에선 중복 매치 → 첫 매치만 확인
      expect(screen.getAllByText("Acme")[0]).toBeInTheDocument();
    });
  });
});
