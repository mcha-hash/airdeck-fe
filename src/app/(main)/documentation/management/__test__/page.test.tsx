import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import ManagementPage from "@/app/(main)/documentation/management/page";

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
  usePathname: () => "/documentation/management",
}));

function mockGetByUrl(map: Record<string, unknown>) {
  getMock.mockImplementation((url: string) => {
    for (const key of Object.keys(map)) {
      if (url.includes(key)) return Promise.resolve(map[key]);
    }
    return Promise.resolve([]);
  });
}

describe("ManagementPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
    deleteMock.mockReset();
  });

  test("휴지통 목록이 로드되면 항목을 렌더하고 documents/trash 를 호출", async () => {
    mockGetByUrl({
      "/api/v1/documents/trash/summary": {
        count: 1,
        totalBytes: 1024,
        retentionDays: 30,
        nextPurgeAt: "2026-09-01",
      },
      "/api/v1/documents/trash": [
        {
          id: "doc1",
          originalFilename: "deleted-doc.pdf",
          createdAt: "2026-08-01T10:00:00",
        },
      ],
    });

    renderWithProviders(<ManagementPage />);

    await waitFor(() => {
      expect(screen.getByText("deleted-doc.pdf")).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/documents/trash",
      expect.objectContaining({ skipErrorToast: true })
    );
  });

  test("빈 휴지통이면 empty 상태 문구 표시", async () => {
    mockGetByUrl({
      "/api/v1/documents/trash/summary": { count: 0, totalBytes: 0 },
      "/api/v1/documents/trash": [],
    });

    renderWithProviders(<ManagementPage />);

    await waitFor(() => {
      expect(screen.getByText("Trash is empty.")).toBeInTheDocument();
    });
  });

  test("목록 조회 에러 시 크래시하지 않고 에러 상태와 재시도 버튼을 표시한다", async () => {
    getMock.mockRejectedValue(new Error("server down"));

    renderWithProviders(<ManagementPage />);

    await waitFor(() => {
      expect(
        screen.getByText(
          "Could not load the list. The server may not be connected yet."
        )
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
