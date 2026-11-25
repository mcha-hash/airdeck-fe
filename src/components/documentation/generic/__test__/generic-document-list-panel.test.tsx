import { screen, fireEvent, within } from "@testing-library/react";
import { MapPinCheck } from "lucide-react";
import { renderWithProviders } from "@/__test-utils__/render";
import { GenericDocumentListPanel } from "@/components/documentation/generic/generic-document-list-panel";
import {
  resetDocumentSelection,
  useDocumentSelection,
  type DocumentPanelConfig,
} from "@/components/documentation/generic/document-panel-config";
import type { Document } from "@/services/documents";

const globalListMock = jest.fn();
const deleteMutateAsync = jest.fn();
const selectedDocSpy = jest.fn();

jest.mock("@/services/documents", () => ({
  ...jest.requireActual("@/services/documents"),
  useDocumentGlobalList: (...args: unknown[]) => globalListMock(...args),
  useDeleteDocument: () => ({ mutateAsync: deleteMutateAsync }),
}));

// 마스터 조회는 실제 서비스 훅을 타므로 목록만 목킹 — heliportCode 축을 검증한다.
jest.mock("@/services/aircraft", () => ({
  useAircraftList: () => ({ data: [] }),
}));
jest.mock("@/services/heliport", () => ({
  useHeliportList: () => ({
    data: [{ heliportCode: "RKSS", heliportName: "김포", region: "서울" }],
  }),
}));

const CONFIG: DocumentPanelConfig = {
  docType: "off-airport-landing-permit",
  keyField: "heliportCode",
  icon: MapPinCheck,
  title: { key: "documentation.off-airport-landing-permit.config.title" },
  badgeLabel: { key: "documentation.off-airport-landing-permit.config.badgeLabel" },
  emptyMessage: { key: "documentation.off-airport-landing-permit.config.emptyMessage" },
  noSelectionMessage: { key: "documentation.off-airport-landing-permit.config.noSelectionMessage" },
  deleteTitle: { key: "documentation.off-airport-landing-permit.config.deleteTitle" },
  deleteDescription: { key: "documentation.off-airport-landing-permit.config.deleteDescription" },
  masterFilterLabel: { key: "documentation.off-airport-landing-permit.config.masterFilterLabel" },
  masterFilterPlaceholder: "RK...",
  filenamePlaceholder: "HP-...",
  codeColumnLabel: { key: "documentation.off-airport-landing-permit.config.codeColumnLabel" },
  primaryColumnLabel: { key: "documentation.off-airport-landing-permit.config.primaryColumnLabel" },
  secondaryColumnLabel: { key: "documentation.off-airport-landing-permit.config.secondaryColumnLabel" },
};

const DOCS: Document[] = [
  {
    id: "d2",
    heliportCode: "RKSS",
    version: 2,
    originalFilename: "permit-v2.pdf",
    createdAt: "2026-07-30T01:00:00",
  },
  {
    id: "d1",
    heliportCode: "RKSS",
    version: 1,
    originalFilename: "permit-v1.pdf",
    createdAt: "2026-07-20T01:00:00",
  },
  {
    id: "d3",
    heliportCode: "RKTU",
    version: 1,
    originalFilename: "cheongju.pdf",
    createdAt: "2026-07-25T01:00:00",
  },
];

beforeEach(() => {
  globalListMock.mockReset();
  deleteMutateAsync.mockReset();
  selectedDocSpy.mockReset();
  resetDocumentSelection();
  globalListMock.mockReturnValue({ data: DOCS, isLoading: false });
});

// 선택 상태는 공용 스토어의 docType 슬롯에 들어간다. 상세 패널이 같은 슬롯을 읽는지까지
// 확인하기 위해 상세 패널 대신 얇은 probe 로 같은 훅을 구독한다.
function SelectionProbe() {
  const { selectedDoc } = useDocumentSelection(CONFIG.docType);
  selectedDocSpy(selectedDoc?.id ?? null);
  return null;
}

describe("GenericDocumentListPanel", () => {
  test("설정된 docType 으로 전사 목록을 조회한다", () => {
    renderWithProviders(<GenericDocumentListPanel config={CONFIG} />);
    expect(globalListMock).toHaveBeenCalledWith("off-airport-landing-permit");
  });

  test("heliportCode 기준으로 그룹핑하고 개정본 수를 표시한다", () => {
    renderWithProviders(<GenericDocumentListPanel config={CONFIG} />);

    // RKSS 는 v1/v2 두 건, RKTU 는 한 건. 영어 모드라 단수/복수가 갈린다.
    const body = document.body.textContent ?? "";
    expect(body).toContain("2 revisions");
    expect(body).toContain("1 revision");
    expect(body).not.toContain("1 revisions");
    expect(screen.getAllByText("RKSS").length).toBeGreaterThan(0);
    expect(screen.getAllByText("RKTU").length).toBeGreaterThan(0);
    // 마스터 인덱스에서 온 라벨이 그룹 헤더에 붙는다.
    expect(screen.getAllByText("김포").length).toBeGreaterThan(0);
  });

  test("행 클릭 시 선택 문서가 docType 슬롯에 반영된다", () => {
    renderWithProviders(
      <>
        <GenericDocumentListPanel config={CONFIG} />
        <SelectionProbe />
      </>,
    );

    expect(selectedDocSpy).toHaveBeenLastCalledWith(null);

    fireEvent.click(screen.getByText("permit-v2.pdf"));

    expect(selectedDocSpy).toHaveBeenLastCalledWith("d2");
  });

  test("빈 목록이면 설정된 안내 문구를 보여준다", () => {
    globalListMock.mockReturnValue({ data: [], isLoading: false });
    renderWithProviders(<GenericDocumentListPanel config={CONFIG} />);

    expect(screen.getByText("No heliport landing permits found")).toBeInTheDocument();
  });

  test("삭제 확인 시 heliportCode 를 key 로 삭제를 호출한다", async () => {
    deleteMutateAsync.mockResolvedValue(undefined);
    renderWithProviders(<GenericDocumentListPanel config={CONFIG} />);

    // 행 단위 삭제 버튼 — 그리드뷰 각 revision 행에 존재.
    const deleteButtons = screen.getAllByTitle("Delete");
    fireEvent.click(deleteButtons[0]);

    // 확인 모달의 확정 버튼 — 단축키 힌트(kbd)가 붙어 접근명이 "Delete D" 형태다.
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Delete/ }));

    expect(deleteMutateAsync).toHaveBeenCalledWith({
      key: "RKSS",
      version: 2,
    });
  });

  test("로딩 중에는 목록 대신 스켈레톤을 보여준다", () => {
    globalListMock.mockReturnValue({ data: undefined, isLoading: true });
    renderWithProviders(<GenericDocumentListPanel config={CONFIG} />);

    expect(screen.queryByText("permit-v2.pdf")).not.toBeInTheDocument();
  });
});
