import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import FleetPage from "@/app/(main)/resource/fleet/page";

const getPageMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();
const deleteMock = jest.fn();
const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
    getPage: (...args: unknown[]) => getPageMock(...args),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: (...args: unknown[]) => deleteMock(...args),
  },
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <FleetPage />
    </QueryClientProvider>
  );
}

describe("FleetPage", () => {
  beforeEach(() => {
    getMock.mockReset();
    getPageMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    deleteMock.mockReset();
  });

  test("목록이 로드되면 카드를 렌더한다", async () => {
    getPageMock.mockResolvedValue({
      items: [
        {
          id: "a1",
          registrationNo: "HL-9201",
          aircraftModel: "AW139",
          baseHeliportName: "GMP",
          status: "AVAILABLE",
        },
      ],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("HL-9201")).toBeInTheDocument();
    });
    expect(screen.getByText("AW139")).toBeInTheDocument();
    expect(screen.getByText("GMP")).toBeInTheDocument();
    expect(getPageMock).toHaveBeenCalledWith(
      "/api/v1/aircraft",
      expect.objectContaining({
        query: expect.objectContaining({
          page: 0,
          size: 20,
          sort: "registrationNo",
          direction: "ASC",
        }),
      })
    );
  });

  test("에러 상태에서 재시도 버튼이 노출된다", async () => {
    getPageMock.mockRejectedValue(new Error("boom"));

    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId("fleet-error")).toBeInTheDocument();
    });
    expect(screen.getByText("다시 시도")).toBeInTheDocument();
  });

  test("생성 mutation 후 목록 쿼리가 refetch 된다", async () => {
    getPageMock.mockResolvedValueOnce({
      items: [],
      page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
    });
    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId("fleet-empty")).toBeInTheDocument();
    });

    // New Aircraft 버튼 클릭 (list panel 의 것)
    const newButtons = screen.getAllByRole("button", { name: /New Aircraft/i });
    fireEvent.click(newButtons[0]);

    // Registration No 입력 후 저장
    const input = await screen.findByLabelText(/Registration No/i);
    fireEvent.change(input, { target: { value: "HL-9999" } });

    postMock.mockResolvedValue({
      id: "new",
      registrationNo: "HL-9999",
      status: "AVAILABLE",
    });
    // 생성 후 refetch 시 새 목록 반환
    getPageMock.mockResolvedValueOnce({
      items: [
        {
          id: "new",
          registrationNo: "HL-9999",
          status: "AVAILABLE",
        },
      ],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save Aircraft/i }));

    await waitFor(() => {
      expect(postMock).toHaveBeenCalledWith("/api/v1/aircraft", {
        registrationNo: "HL-9999",
        status: "AVAILABLE",
      });
    });

    // invalidate → 두 번째 getPage 호출
    await waitFor(() => {
      expect(getPageMock).toHaveBeenCalledTimes(2);
    });
  });
});
