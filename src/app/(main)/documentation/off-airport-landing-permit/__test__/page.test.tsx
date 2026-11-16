import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import OffAirportLandingPermitPage from "@/app/(main)/documentation/off-airport-landing-permit/page";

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
  usePathname: () => "/documentation/off-airport-landing-permit",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("OffAirportLandingPermitPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 장외 이착륙장 허가를 렌더하고 documents/off-airport-landing-permit/list 를 호출", async () => {
    mockGetByUrl({
      "documents/off-airport-landing-permit/list": [
        {
          heliportCode: "RKPC",
          version: 1,
          originalFilename: "permit-rkpc.pdf",
          createdAt: "2026-08-01T10:00:00",
        },
      ],
      "/api/v1/aircrafts": [],
      "/api/v1/heliports": [
        { heliportCode: "RKPC", heliportName: "제주 장외장" },
      ],
    });

    renderWithProviders(<OffAirportLandingPermitPage />);

    await waitFor(() => {
      expect(screen.getAllByText(/permit-rkpc\.pdf/).length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/off-airport-landing-permit/list"
    );
  });

  test("빈 목록이면 empty 상태 문구 표시", async () => {
    mockGetByUrl({});

    renderWithProviders(<OffAirportLandingPermitPage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No heliport landing permits found").length
      ).toBeGreaterThan(0);
    });
  });

  test("에러 응답이어도 크래시하지 않고 empty 상태로 폴백한다", async () => {
    getMock.mockRejectedValue(new Error("server down"));

    renderWithProviders(<OffAirportLandingPermitPage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No heliport landing permits found").length
      ).toBeGreaterThan(0);
    });
  });
});
