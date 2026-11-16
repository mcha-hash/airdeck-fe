import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import PassengersPage from "@/app/(main)/resource/passengers/page";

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

describe("PassengersPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("목록 로드 golden path", async () => {
    getMock.mockResolvedValue([
      { id: "p1", passengerName: "Kim", phone: "010-1234-5678" },
    ]);
    renderWithProviders(<PassengersPage />);
    await waitFor(() => {
      // 반응형 이중 렌더(모바일 카드 + 데스크톱 테이블)로 jsdom 에선 중복 매치 → 첫 매치만 확인
      expect(screen.getAllByText("Kim")[0]).toBeInTheDocument();
    });
  });
});
