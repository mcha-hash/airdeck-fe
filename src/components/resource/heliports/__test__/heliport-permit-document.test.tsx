import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { HeliportsDetailPanel } from "@/components/resource/heliports/heliports-detail-panel";
import type { Heliport } from "@/services/heliport";

const documentListMock = jest.fn();
const uploadMutateAsync = jest.fn();

jest.mock("@/services/documents", () => ({
  ...jest.requireActual("@/services/documents"),
  useDocumentList: (...args: unknown[]) => documentListMock(...args),
  useUploadDocument: () => ({ mutateAsync: uploadMutateAsync }),
}));

// 훅 목은 **참조가 고정된** 결과를 돌려줘야 한다. 매 렌더 새 배열을 만들면
// 패널의 `useEffect([clearancesQuery.data])`(허가 유효기간 → status 동기화)가
// 무한 루프에 빠진다("Maximum update depth exceeded").
const mockEmptyClearances = { data: [] as unknown[], isPending: false };
const mockMutation = { mutateAsync: jest.fn() };
// useEnumOptions 는 query 객체가 아니라 string[] 를 반환한다.
const mockEmptyEnum: string[] = [];

jest.mock("@/services/heliport", () => ({
  ...jest.requireActual("@/services/heliport"),
  useClearances: () => mockEmptyClearances,
  useAddClearance: () => mockMutation,
  useUpdateClearance: () => mockMutation,
  useDeleteClearance: () => mockMutation,
}));

jest.mock("@/services/enums", () => ({
  useEnumOptions: () => mockEmptyEnum,
}));

// mapbox 는 jsdom 에서 동작하지 않는다 — 위치 탭은 이 테스트 범위 밖.
jest.mock("mapbox-gl", () => ({
  __esModule: true,
  default: { Map: jest.fn(), Marker: jest.fn(), NavigationControl: jest.fn() },
}));

// 패널이 지도 스타일 때문에 useTheme 을 쓰는데 renderWithProviders 에 ThemeProvider 가 없다.
jest.mock("@/components/layout/theme-provider", () => ({
  useTheme: () => ({ theme: "light", toggleTheme: jest.fn() }),
}));

// id 는 swagger 상 heliportCode 와 같은 값을 담는 호환 shim 이라, 테스트에서는
// 일부러 다른 값을 넣어 어느 쪽이 문서 키로 쓰이는지 구별한다.
const TYPE_B: Heliport = {
  id: "shim-should-not-be-used",
  heliportCode: "RKSS",
  heliportName: "김포",
  heliportType: "OFF_AIRPORT",
} as Heliport;

// Radix Tabs 트리거는 click 이 아니라 mousedown 으로 활성화된다 — fireEvent.click 은 무시된다.
function openClearancesTab() {
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Clearances/ }));
}

function renderPanel(heliport: Heliport | null) {
  return renderWithProviders(
    <HeliportsDetailPanel
      heliport={heliport}
      onClose={jest.fn()}
      onSave={jest.fn()}
      onDelete={jest.fn()}
    />,
  );
}

const EMPTY_DOCS = { data: [] as unknown[], isPending: false };

beforeEach(() => {
  documentListMock.mockReset();
  uploadMutateAsync.mockReset();
  // 마찬가지로 참조 고정 — mockReturnValue 는 매번 같은 객체를 돌려준다.
  documentListMock.mockReturnValue(EMPTY_DOCS);
});

describe("헬리포트 허가 공문서 (off-airport-landing-permit)", () => {
  test("문서 조회는 heliport.id 가 아니라 heliportCode 를 키로 쓴다", () => {
    renderPanel(TYPE_B);

    expect(documentListMock).toHaveBeenCalledWith(
      "off-airport-landing-permit",
      "RKSS",
    );
    // id(shim) 가 키로 새어 들어가면 안 된다 — 값이 갈리는 날 조용히 깨진다.
    expect(documentListMock).not.toHaveBeenCalledWith(
      "off-airport-landing-permit",
      "shim-should-not-be-used",
    );
  });

  test("신규 생성 중에는 heliportCode 가 없어 조회 키가 null 이다", () => {
    renderPanel(null);

    const permitCalls = documentListMock.mock.calls.filter(
      (c) => c[0] === "off-airport-landing-permit",
    );
    for (const call of permitCalls) {
      expect(call[1]).toBeNull();
    }
  });

  test("허가 탭에 접힌 공문서 행이 있고 펼치면 업로드가 나온다", () => {
    renderPanel(TYPE_B);

    openClearancesTab();

    const toggle = screen.getByTestId("heliport-permit-doc-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // 접힌 상태에서는 업로드 UI 가 노출되지 않는다.
    expect(screen.queryByText("Upload PDF")).not.toBeInTheDocument();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Upload PDF")).toBeInTheDocument();
  });

  test("첨부 건수가 배지로 표시된다", () => {
    documentListMock.mockReturnValue({
      data: [{ id: "d1", version: 1 }, { id: "d2", version: 2 }],
      isPending: false,
    });
    renderPanel(TYPE_B);

    openClearancesTab();

    expect(screen.getByText("ATTACHED 2")).toBeInTheDocument();
  });

  test("Type A(정규 헬리포트)는 허가 탭 자체가 없어 공문서 행도 없다", () => {
    renderPanel({ ...TYPE_B, heliportType: "REGISTERED" } as Heliport);

    expect(
      screen.queryByRole("tab", { name: /Clearances/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("heliport-permit-doc-toggle"),
    ).not.toBeInTheDocument();
  });
});
