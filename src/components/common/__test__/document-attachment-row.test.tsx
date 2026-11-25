import { screen, fireEvent } from "@testing-library/react";
import { ShieldCheck } from "lucide-react";
import { renderWithProviders } from "@/__test-utils__/render";
import { DocumentAttachmentRow } from "@/components/common/document-attachment-row";

const listMock = jest.fn();

// 펼쳤을 때만 마운트되는 내부 섹션은 자체 조회를 하므로 목킹한다.
jest.mock("@/services/documents", () => ({
  ...jest.requireActual("@/services/documents"),
  useDocumentList: (...args: unknown[]) => listMock(...args),
  useUploadDocument: () => ({ mutateAsync: jest.fn() }),
}));

const PROPS = {
  documentKey: "HL1001",
  docType: "noise-certificate" as const,
  Icon: ShieldCheck,
  title: { key: "fleet-schedule.fleet-schedule-detail-panel.title_3" } as const,
  emptyMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.emptyMessage_3" } as const,
  uploadErrorMessage: { key: "fleet-schedule.fleet-schedule-detail-panel.uploadErrorMessage_3" } as const,
  testIdPrefix: "fleet-noise",
};

beforeEach(() => {
  listMock.mockReset();
  listMock.mockReturnValue({ data: [], isPending: false });
});

describe("DocumentAttachmentRow", () => {
  test("접힌 상태에서는 제목과 상태 배지만 보이고 업로드 UI 는 없다", () => {
    renderWithProviders(<DocumentAttachmentRow {...PROPS} count={0} />);

    expect(screen.getByText("Noise Cert.")).toBeInTheDocument();
    expect(screen.getByText("MISSING")).toBeInTheDocument();
    // 빈 상태 점선 박스·업로드 버튼이 접힌 채로 노출되면 안 된다(5종 반복 시 노이즈의 원인).
    expect(screen.queryByText("Upload PDF")).not.toBeInTheDocument();
    expect(screen.queryByText("No files attached.")).not.toBeInTheDocument();
  });

  test("첨부가 있으면 건수를 배지에 표시한다", () => {
    renderWithProviders(<DocumentAttachmentRow {...PROPS} count={2} />);
    expect(screen.getByText("ATTACHED 2")).toBeInTheDocument();
    expect(screen.queryByText("MISSING")).not.toBeInTheDocument();
  });

  test("클릭하면 펼쳐져 업로드 UI 가 나타나고 aria-expanded 가 바뀐다", () => {
    renderWithProviders(<DocumentAttachmentRow {...PROPS} count={0} />);

    const toggle = screen.getByTestId("fleet-noise-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Upload PDF")).toBeInTheDocument();
    expect(screen.getByText("No noise certificate PDFs attached.")).toBeInTheDocument();
  });

  test("다시 클릭하면 접힌다", () => {
    renderWithProviders(<DocumentAttachmentRow {...PROPS} count={0} />);
    const toggle = screen.getByTestId("fleet-noise-toggle");

    fireEvent.click(toggle);
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Upload PDF")).not.toBeInTheDocument();
  });

  test("건수 조회 중(undefined)에는 배지를 숨긴다 — '없음' 오표시 방지", () => {
    renderWithProviders(
      <DocumentAttachmentRow {...PROPS} count={undefined} />,
    );

    expect(screen.getByText("Noise Cert.")).toBeInTheDocument();
    expect(screen.queryByText("MISSING")).not.toBeInTheDocument();
    expect(screen.queryByText(/ATTACHED/)).not.toBeInTheDocument();
  });

  test("펼치면 설정된 docType 으로 파일 목록을 조회한다", () => {
    renderWithProviders(<DocumentAttachmentRow {...PROPS} count={0} />);
    fireEvent.click(screen.getByTestId("fleet-noise-toggle"));

    expect(listMock).toHaveBeenCalledWith("noise-certificate", "HL1001");
  });
});
