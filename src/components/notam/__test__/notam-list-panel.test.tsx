import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { NotamListPanel } from "@/components/notam/notam-list-panel";
import type { AipNotam } from "@/services/weather";

// 실제 RKSI NOTAM 원문 형태 (BE /api/v1/aip/notam) — decodeNotam 이 파싱 가능한 최소 구성.
const FULL_TEXT =
  "GG RKZZNAXX 280821 RKRRYNYX (A1069/26 NOTAMN " +
  "Q)RKRR/QFMAU/IV/BO/A/000/999/3728N12626E005 A)RKSI B)2607290100 C)2607300900 " +
  "E)TDWR(TERMINAL DOPPLER WEATHER RADAR) NOT AVBL DUE TO WIP)";

const ITEM: AipNotam = {
  location: "RKSI",
  notamNo: "A1069/26",
  // BE 실제 응답 형식 그대로 (ICAO 공식 문구 + " / " 구분자).
  qcodeMean:
    "Meteorological service (specify type) / Not available (specify reason if appropriate)",
  ecode: "TDWR(TERMINAL DOPPLER WEATHER RADAR) NOT AVBL DUE TO WIP",
  fullText: FULL_TEXT,
  fir: "RKRR",
};

function renderPanel(props: Partial<React.ComponentProps<typeof NotamListPanel>> = {}) {
  return renderWithProviders(
    <NotamListPanel
      location="RKSI"
      items={[ITEM]}
      onBack={() => {}}
      {...props}
    />,
  );
}

describe("NotamListPanel — 목록 ↔ 상세 전환", () => {
  test("목록 항목 클릭 시 상세 뷰로 전환되고 원문·항목표가 표시된다", () => {
    renderPanel();

    // 목록 뷰 — 클릭 가능한 항목.
    const card = screen.getByTestId("notam-item");
    fireEvent.click(card);

    // 상세 뷰 — 원문 blockquote (본문 텍스트가 동일해 항목표와 중복되므로 개수로 확인).
    expect(screen.getAllByText(/TDWR\(TERMINAL DOPPLER WEATHER RADAR\)/).length).toBe(2);
    // 항목표 — QCODE 행 (qcode + qcodeMean 이 한 셀에 표시됨).
    expect(document.body.textContent).toContain(
      "QFMAU · Meteorological service (specify type) / Not available (specify reason if appropriate)",
    );
  });

  // 해석문만 두면 위 blockquote 원문의 어느 글자에서 나온 값인지 대조할 수 없다.
  test("Q라인 3축은 원문 글자를 해석문 앞에 병기한다", () => {
    renderPanel();
    fireEvent.click(screen.getByTestId("notam-item"));

    expect(document.body.textContent).toContain("IV · IFR and VFR");
    expect(document.body.textContent).toContain(
      "BO · PIB entry, Flight operations",
    );
    expect(document.body.textContent).toContain("A · Aerodrome");
  });

  test("상세 뷰에서 뒤로 가기 클릭 시 목록으로 복귀한다", () => {
    renderPanel();

    fireEvent.click(screen.getByTestId("notam-item"));
    expect(screen.getByText("Back")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Back"));

    expect(screen.getByTestId("notam-item")).toBeInTheDocument();
    expect(screen.queryByText("Back")).not.toBeInTheDocument();
  });

  test("목록 항목은 키보드(Enter)로도 상세 뷰를 연다", () => {
    renderPanel();

    const card = screen.getByTestId("notam-item");
    fireEvent.keyDown(card, { key: "Enter" });

    expect(screen.getByText("Back")).toBeInTheDocument();
  });

  test("공항(location)이 바뀌면 상세 뷰가 목록으로 초기화된다", () => {
    const { rerender } = renderPanel();

    fireEvent.click(screen.getByTestId("notam-item"));
    expect(screen.getByText("Back")).toBeInTheDocument();

    rerender(
      <NotamListPanel location="RKTU" items={[]} onBack={() => {}} />,
    );

    expect(screen.queryByText("Back")).not.toBeInTheDocument();
  });

  test("우측 패널의 '공항 목록으로' 버튼 클릭 시 onBack 이 호출된다", () => {
    const onBack = jest.fn();
    renderPanel({ onBack });

    fireEvent.click(screen.getByText("Airport List"));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("NotamListPanel — 로딩·에러·미선택 상태", () => {
  test("isLoading 이면 location 유무와 무관하게 로딩 상태를 보여준다", () => {
    renderPanel({ location: null, isLoading: true });

    expect(screen.getByTestId("notam-items-loading")).toBeInTheDocument();
  });

  test("isError 이면 재시도 버튼과 함께 에러 상태를 보여준다", () => {
    const onRetry = jest.fn();
    renderPanel({ isError: true, onRetry });

    expect(screen.getByTestId("notam-items-error")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Retry"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("location 이 없으면 공항 선택 안내가 표시된다", () => {
    renderPanel({ location: null, items: [] });

    expect(screen.getByText("No Airport Selected")).toBeInTheDocument();
  });
});
