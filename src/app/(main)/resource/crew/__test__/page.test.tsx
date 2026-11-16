import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import CrewPage from "@/app/(main)/resource/crew/page";

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const patchMock = jest.fn();
const deleteMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("@/lib/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/resource/crew",
}));

describe("CrewPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("목록 로드 및 crew-members 호출", async () => {
    getMock.mockResolvedValue({
      kpi: { activeCount: 1, totalCount: 1, totalFlightHoursSum: 0 },
      content: [
        {
          id: "c1",
          employeeNo: "EMP001",
          crewName: "Kim",
          crewRole: "C",
          status: "ACTIVE",
        },
      ],
    });

    renderWithProviders(<CrewPage />);

    await waitFor(() => {
      // 반응형 이중 렌더(모바일 카드 + 데스크톱 테이블)로 jsdom 에선 중복 매치 → 첫 매치만 확인
      expect(screen.getAllByText("EMP001")[0]).toBeInTheDocument();
    });

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/crew-members",
      expect.objectContaining({
        query: expect.any(Object),
      })
    );
  });

  test("빈 목록이면 empty 상태 표시", async () => {
    getMock.mockResolvedValue({
      kpi: { activeCount: 0, totalCount: 0, totalFlightHoursSum: 0 },
      content: [],
    });
    renderWithProviders(<CrewPage />);
    await waitFor(() => {
      expect(screen.getByTestId("crew-empty")).toBeInTheDocument();
    });
  });
});
