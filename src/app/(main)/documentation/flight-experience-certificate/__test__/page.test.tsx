import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import FlightExperienceCertificatePage from "@/app/(main)/documentation/flight-experience-certificate/page";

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
  usePathname: () => "/documentation/flight-experience-certificate",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("FlightExperienceCertificatePage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 비행 경험 증명서를 렌더하고 documents/flight-experience-certificate/list 를 호출", async () => {
    mockGetByUrl({
      "documents/flight-experience-certificate/list": [
        {
          employeeNo: "E001",
          version: 1,
          originalFilename: "exp-cert-e001.pdf",
          createdAt: "2026-08-01T10:00:00",
        },
      ],
      "/api/v1/crew-members": [
        { employeeNo: "E001", fullName: "Hong Gildong" },
      ],
    });

    renderWithProviders(<FlightExperienceCertificatePage />);

    await waitFor(() => {
      expect(screen.getAllByText(/exp-cert-e001\.pdf/).length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/flight-experience-certificate/list"
    );
  });

  test("빈 목록이면 empty 상태 문구 표시", async () => {
    mockGetByUrl({});

    renderWithProviders(<FlightExperienceCertificatePage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No flight experience certificates found").length
      ).toBeGreaterThan(0);
    });
  });

  test("에러 응답이어도 크래시하지 않고 empty 상태로 폴백한다", async () => {
    getMock.mockRejectedValue(new Error("server down"));

    renderWithProviders(<FlightExperienceCertificatePage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No flight experience certificates found").length
      ).toBeGreaterThan(0);
    });
  });
});
