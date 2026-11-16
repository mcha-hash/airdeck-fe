import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import AirworthinessCertificatePage from "@/app/(main)/documentation/airworthiness-certificate/page";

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
  usePathname: () => "/documentation/airworthiness-certificate",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("AirworthinessCertificatePage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 감항증명서를 렌더하고 documents/airworthiness-certificate/list 를 호출", async () => {
    mockGetByUrl({
      "documents/airworthiness-certificate/list": [
        {
          registrationNo: "HL-9201",
          version: 1,
          originalFilename: "airworthiness-hl9201.pdf",
          createdAt: "2026-08-01T10:00:00",
        },
      ],
      "/api/v1/aircrafts": [
        { registrationNo: "HL-9201", aircraftModel: "AW139" },
      ],
    });

    renderWithProviders(<AirworthinessCertificatePage />);

    await waitFor(() => {
      expect(
        screen.getAllByText(/airworthiness-hl9201\.pdf/).length
      ).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/airworthiness-certificate/list"
    );
  });

  test("빈 목록이면 empty 상태 문구 표시", async () => {
    mockGetByUrl({});

    renderWithProviders(<AirworthinessCertificatePage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No airworthiness certificates found").length
      ).toBeGreaterThan(0);
    });
  });

  test("에러 응답이어도 크래시하지 않고 empty 상태로 폴백한다", async () => {
    getMock.mockRejectedValue(new Error("server down"));

    renderWithProviders(<AirworthinessCertificatePage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No airworthiness certificates found").length
      ).toBeGreaterThan(0);
    });
  });
});
