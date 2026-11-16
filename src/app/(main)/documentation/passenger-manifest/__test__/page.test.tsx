import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import PassengerManifestPage from "@/app/(main)/documentation/passenger-manifest/page";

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
  usePathname: () => "/documentation/passenger-manifest",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("PassengerManifestPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 탑승객 명단을 렌더하고 documents/passenger-manifest/list 를 호출", async () => {
    mockGetByUrl({
      "documents/passenger-manifest/list": [
        {
          scheduleId: "s1",
          version: 1,
          originalFilename: "manifest-s1.pdf",
          createdAt: "2026-08-01T10:00:00",
        },
      ],
      "operational-schedules": [
        { id: "s1", scheduleNo: "SCH-001", flightDate: "2026-08-01" },
      ],
    });

    renderWithProviders(<PassengerManifestPage />);

    await waitFor(() => {
      expect(screen.getAllByText(/manifest-s1\.pdf/).length).toBeGreaterThan(0);
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/passenger-manifest/list"
    );
  });

  test("빈 목록이면 empty 상태 문구 표시", async () => {
    mockGetByUrl({});

    renderWithProviders(<PassengerManifestPage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No passenger manifests found").length
      ).toBeGreaterThan(0);
    });
  });

  test("에러 응답이어도 크래시하지 않고 empty 상태로 폴백한다", async () => {
    getMock.mockRejectedValue(new Error("server down"));

    renderWithProviders(<PassengerManifestPage />);

    await waitFor(() => {
      expect(
        screen.getAllByText("No passenger manifests found").length
      ).toBeGreaterThan(0);
    });
  });
});
