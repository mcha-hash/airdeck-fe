import { screen, waitFor, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import NotamPage from "@/app/(main)/notam/page";

const getMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...args),
  },
}));

// 지도는 mapbox(WebGL) 라 jsdom 에서 렌더할 수 없다. 이 파일은 필터·그룹핑·선택 로직을
// 검증하므로 스텁으로 대체한다.
jest.mock("@/components/schedule/route-map", () => ({
  RouteMap: () => <div data-testid="route-map-stub" />,
}));

// 최소한의 유효 NOTAM 원문 — Q)/B)/C) 라인 포함해 notam-geo 파서가 in-force·active 로 판정하도록 구성.
function notamFullText(notamNo: string, ecode: string) {
  return `(${notamNo} NOTAMN\nQ) RKRR/QWPLW/IV/M/W/000/999/3737N12727E005\nA) RKSI B) 2501010000 C) PERM\nE) ${ecode}`;
}

const FIXTURE = [
  {
    location: "RKSI",
    notamNo: "A1234/26",
    qcodeMean: "OBSTACLE",
    ecode: "CRANE ERECTED",
    fullText: notamFullText("A1234/26", "CRANE ERECTED"),
  },
  {
    location: "RKSI",
    notamNo: "A1235/26",
    qcodeMean: "RWY CLSD",
    ecode: "RUNWAY CLOSED",
    fullText: notamFullText("A1235/26", "RUNWAY CLOSED"),
  },
  {
    location: "RKTU",
    notamNo: "B5678/26",
    qcodeMean: "NAV",
    ecode: "VOR OUT OF SERVICE",
    fullText: notamFullText("B5678/26", "VOR OUT OF SERVICE"),
  },
];

describe("NotamPage", () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  test("FIR 단위로 1회 조회 + 공항별 그룹핑·배지 카운트 렌더", async () => {
    getMock.mockResolvedValue(FIXTURE);
    renderWithProviders(<NotamPage />);

    await waitFor(() => {
      expect(screen.getAllByText("RKSI")[0]).toBeInTheDocument();
    });
    expect(screen.getByText("RKTU")).toBeInTheDocument();

    expect(getMock).toHaveBeenCalledWith(
      "/api/v1/aip/notam",
      expect.objectContaining({
        query: expect.objectContaining({ fir: "RKRR" }),
      }),
    );
    // FIR 조회는 useAipNotamFir 1회만 — location 단위 훅과 병행 호출되지 않음.
    expect(getMock).toHaveBeenCalledTimes(1);

    // 최초 로드 시 자동 선택하지 않음 — 사용자가 명시적으로 공항을 선택해야 한다.
    expect(screen.getByText("No Airport Selected")).toBeInTheDocument();

    // 공항 선택 → 우측에 해당 NOTAM 본문 노출.
    fireEvent.click(screen.getAllByText("RKSI")[0]);
    await waitFor(() => {
      expect(screen.getByText("CRANE ERECTED")).toBeInTheDocument();
    });
  });

  test("에러 상태 노출", async () => {
    getMock.mockRejectedValue(new Error("boom"));
    renderWithProviders(<NotamPage />);
    await waitFor(() => {
      expect(screen.getByTestId("notam-error")).toBeInTheDocument();
    });
  });

  test("다른 공항 선택 시 우측 목록이 갱신됨", async () => {
    getMock.mockResolvedValue(FIXTURE);
    renderWithProviders(<NotamPage />);

    await waitFor(() => {
      expect(screen.getAllByText("RKSI")[0]).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByText("RKSI")[0]);
    await waitFor(() => {
      expect(screen.getByText("CRANE ERECTED")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("RKTU"));

    await waitFor(() => {
      expect(screen.getByText("VOR OUT OF SERVICE")).toBeInTheDocument();
    });
    expect(screen.queryByText("CRANE ERECTED")).not.toBeInTheDocument();
  });

  test("'공항 목록으로' 버튼 클릭 시 공항 미선택 상태로 복귀한다", async () => {
    getMock.mockResolvedValue(FIXTURE);
    renderWithProviders(<NotamPage />);

    await waitFor(() => {
      expect(screen.getAllByText("RKSI")[0]).toBeInTheDocument();
    });
    fireEvent.click(screen.getAllByText("RKSI")[0]);
    await waitFor(() => {
      expect(screen.getByText("CRANE ERECTED")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Airport List"));

    await waitFor(() => {
      expect(screen.getByText("No Airport Selected")).toBeInTheDocument();
    });
    expect(screen.queryByText("CRANE ERECTED")).not.toBeInTheDocument();
  });
});
