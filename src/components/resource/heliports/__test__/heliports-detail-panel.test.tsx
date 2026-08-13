/**
 * HeliportsDetailPanel — 외부 객체 prop hydration 검증 (docs/16 §4 B).
 *
 * 이 패널은 `React.useState(() => toRequest(heliport))` 로 외부 객체를 초기값에 담고,
 * `useEffect([heliport])` 로 재hydrate 한다. 초기값-only 로 쓰이거나 부분 병합(spread)
 * 으로 바뀌면 목록에서 다른 헬리포트를 선택했을 때 **일부 필드만** 갱신되고 나머지는
 * 이전 선택 값이 남는다(wb-manifest-calculator 실사례와 동일 유형).
 *
 * 그래서 검증은 대표 필드 몇 개가 아니라 3개 탭(프로필/위치/시설)의 폼 필드 전수로 한다.
 *
 * 두 fixture 모두 REGISTERED(Type A) 로 둔다 — OFF_AIRPORT 면 허가 유효기간에서 status 를
 * 파생하는 effect 가 개입해 status 필드의 hydrate 여부를 판별할 수 없게 된다.
 */
import { screen, fireEvent, within } from "@testing-library/react";
import { renderWithProviders } from "@/__test-utils__/render";
import { HeliportsDetailPanel } from "@/components/resource/heliports/heliports-detail-panel";
import type { Heliport } from "@/services/heliport";

// 훅 목의 반환값은 **참조 고정** — 매 렌더 새 객체를 주면 패널의
// useEffect([clearancesQuery.data]) 가 무한 루프에 빠진다(기존 heliport-permit-document 테스트 주석 참조).
const mockEmptyClearances = { data: [] as unknown[], isPending: false };
const mockMutation = { mutateAsync: jest.fn(), mutate: jest.fn() };
const mockEmptyDocs = { data: [] as unknown[], isPending: false };
// useEnumOptions 는 query 객체가 아니라 string[] 를 반환한다.
// SearchableCombobox 는 items 안에서 value 를 찾아야 표시하므로 두 fixture 의 ICAO 를 모두 담는다.
const mockIcaoOptions = ["RKSS", "RKPC"];

jest.mock("@/services/documents", () => ({
  ...jest.requireActual("@/services/documents"),
  useDocumentList: () => mockEmptyDocs,
  useUploadDocument: () => mockMutation,
}));

jest.mock("@/services/heliport", () => ({
  ...jest.requireActual("@/services/heliport"),
  useClearances: () => mockEmptyClearances,
  useAddClearance: () => mockMutation,
  useUpdateClearance: () => mockMutation,
  useDeleteClearance: () => mockMutation,
}));

jest.mock("@/services/enums", () => ({
  useEnumOptions: () => mockIcaoOptions,
}));

// 지도는 jsdom 에서 동작하지 않는다 — 폼 hydrate 검증 범위 밖.
jest.mock("mapbox-gl", () => ({
  __esModule: true,
  default: { Map: jest.fn(), Marker: jest.fn(), NavigationControl: jest.fn() },
}));

// 패널이 지도 스타일 때문에 useTheme 을 쓰는데 renderWithProviders 에 ThemeProvider 가 없다.
jest.mock("@/components/layout/theme-provider", () => ({
  useTheme: () => ({ theme: "light", toggleTheme: jest.fn() }),
}));

const HELIPORT_A: Heliport = {
  id: "RKSS",
  heliportCode: "RKSS",
  heliportName: "Gimpo",
  heliportType: "REGISTERED",
  heliportSubtype: "PUBLIC",
  heliportForm: "SURFACE",
  icaoCode: "RKSS",
  region: "Seoul",
  address: "Gangseo-gu, Seoul",
  latitude: 37.5583,
  longitude: 126.7906,
  elevationFt: 58,
  contactPhone: "02-1111-1111",
  operatingHours: "09:00-18:00",
  status: "ACTIVE",
  radiusNm: 3,
  maxWeightTon: 7.5,
  fuelAvailable: true,
  nightOps: true,
  obstacleFree: true,
  memo: "MEMO A",
} as Heliport;

// A 와 값이 하나도 겹치지 않게 구성 — 필드별로 어느 쪽이 남았는지 개별 판별 가능하도록.
const HELIPORT_B: Heliport = {
  id: "RKPC",
  heliportCode: "RKPC",
  heliportName: "Jeju",
  heliportType: "REGISTERED",
  heliportSubtype: "PRIVATE",
  heliportForm: "ROOFTOP",
  icaoCode: "RKPC",
  region: "Jeju",
  address: "Jeju-si, Jeju",
  latitude: 33.5113,
  longitude: 126.493,
  elevationFt: 118,
  contactPhone: "064-2222-2222",
  operatingHours: "07:00-21:00",
  status: "INACTIVE",
  radiusNm: 5,
  maxWeightTon: 4.2,
  fuelAvailable: false,
  nightOps: false,
  obstacleFree: false,
  memo: "MEMO B",
} as Heliport;

// 선택 필드가 전부 비어 있는 헬리포트 — 이전 선택 값의 잔류를 드러낸다.
const HELIPORT_EMPTY: Heliport = {
  id: "RKTU",
  heliportCode: "RKTU",
  heliportName: "Cheongju",
  heliportType: "REGISTERED",
} as Heliport;

const DEFAULT_LAT = "37.5665";
const DEFAULT_LNG = "126.978";

// ─── 필드 추출 헬퍼 ─────────────────────────────────────────────────────────

function inputValue(id: string): string {
  const el = document.getElementById(id);
  if (!el) throw new Error(`field #${id} not found`);
  return (el as HTMLInputElement | HTMLTextAreaElement).value;
}

/** shadcn Select 트리거 — 선택된 항목 텍스트를 그대로 렌더한다. */
function selectText(id: string): string {
  const el = document.getElementById(id);
  if (!el) throw new Error(`select #${id} not found`);
  return el.textContent ?? "";
}

/** status Select 는 트리거에 id 가 없어 label(htmlFor) 컨테이너를 거쳐 찾는다. */
function statusText(): string {
  const label = Array.from(document.querySelectorAll("label")).find(
    (el) => el.getAttribute("for") === "status",
  );
  if (!label?.parentElement) throw new Error("status field not found");
  return within(label.parentElement).getByRole("combobox").textContent ?? "";
}

function checkboxState(id: string): string {
  const el = document.getElementById(id);
  if (!el) throw new Error(`checkbox #${id} not found`);
  return el.getAttribute("data-state") ?? "";
}

// Radix Tabs 트리거는 click 이 아니라 mousedown 으로 활성화된다.
function openTab(name: string) {
  fireEvent.mouseDown(screen.getByRole("tab", { name }));
}

function panel(heliport: Heliport) {
  return (
    <HeliportsDetailPanel
      heliport={heliport}
      onClose={jest.fn()}
      onSave={jest.fn()}
      onDelete={jest.fn()}
    />
  );
}

/** 프로필/위치/시설 3개 탭의 폼 필드 전수 스냅샷. */
function readAllFields() {
  const profile = {
    heliportCode: inputValue("heliportCode"),
    heliportName: inputValue("heliportName"),
    region: inputValue("region"),
    heliportSubtype: selectText("heliportSubtype"),
    heliportForm: selectText("heliportForm"),
    heliportType: selectText("heliportType"),
    icaoCode: screen.getByTestId("icaoCode").textContent ?? "",
    address: inputValue("address"),
    status: statusText(),
    contactPhone: inputValue("contactPhone"),
    operatingHours: inputValue("operatingHours"),
  };

  openTab("Geographic");
  const geographic = {
    latitude: inputValue("latitude"),
    longitude: inputValue("longitude"),
    elevationFt: inputValue("elevationFt"),
  };

  openTab("Facilities");
  const facilities = {
    radiusNm: inputValue("radiusNm"),
    maxWeightTon: inputValue("maxWeightTon"),
    fuelAvailable: checkboxState("fuelAvailable"),
    nightOps: checkboxState("nightOps"),
    obstacleFree: checkboxState("obstacleFree"),
    memo: inputValue("memo"),
  };

  openTab("Profile");
  return { ...profile, ...geographic, ...facilities };
}

const FIELDS_A = {
  heliportCode: "RKSS",
  heliportName: "Gimpo",
  region: "Seoul",
  heliportSubtype: "PUBLIC",
  heliportForm: "SURFACE",
  // 트리거 안에 HeliportCategoryBadge("A")가 함께 렌더된다.
  heliportType: "ARegistered/ICAO",
  icaoCode: "RKSS",
  address: "Gangseo-gu, Seoul",
  status: "ACTIVE",
  contactPhone: "02-1111-1111",
  operatingHours: "09:00-18:00",
  latitude: "37.5583",
  longitude: "126.7906",
  elevationFt: "58",
  radiusNm: "3",
  maxWeightTon: "7.5",
  fuelAvailable: "checked",
  nightOps: "checked",
  obstacleFree: "checked",
  memo: "MEMO A",
};

const FIELDS_B = {
  heliportCode: "RKPC",
  heliportName: "Jeju",
  region: "Jeju",
  heliportSubtype: "PRIVATE",
  heliportForm: "ROOFTOP",
  heliportType: "ARegistered/ICAO",
  icaoCode: "RKPC",
  address: "Jeju-si, Jeju",
  status: "INACTIVE",
  contactPhone: "064-2222-2222",
  operatingHours: "07:00-21:00",
  latitude: "33.5113",
  longitude: "126.493",
  elevationFt: "118",
  radiusNm: "5",
  maxWeightTon: "4.2",
  fuelAvailable: "unchecked",
  nightOps: "unchecked",
  obstacleFree: "unchecked",
  memo: "MEMO B",
};

describe("HeliportsDetailPanel — 외부 heliport prop 교체 hydration", () => {
  test("heliport 를 A→B 로 교체하면 3개 탭의 모든 폼 필드가 B 값으로 갱신된다", () => {
    const { rerender } = renderWithProviders(panel(HELIPORT_A));

    // A 가 실제로 폼에 들어와 있는지 먼저 확인 — 이게 없으면 B 검증이 공허해진다.
    expect(readAllFields()).toEqual(FIELDS_A);

    rerender(panel(HELIPORT_B));

    expect(readAllFields()).toEqual(FIELDS_B);
  });

  test("선택 필드가 비어 있는 헬리포트로 교체하면 이전 값이 남지 않고 비워진다", () => {
    const { rerender } = renderWithProviders(panel(HELIPORT_A));
    expect(readAllFields()).toEqual(FIELDS_A);

    rerender(panel(HELIPORT_EMPTY));

    expect(readAllFields()).toEqual({
      heliportCode: "RKTU",
      heliportName: "Cheongju",
      region: "",
      // Select 는 값이 없으면 placeholder("Select") 를 표시한다.
      heliportSubtype: "Select",
      heliportForm: "Select",
      heliportType: "ARegistered/ICAO",
      icaoCode: "Select",
      address: "",
      // status 미지정 → toRequest 기본값 ACTIVE
      status: "ACTIVE",
      contactPhone: "",
      operatingHours: "",
      // 좌표 미지정 → toRequest 기본 좌표(서울)
      latitude: DEFAULT_LAT,
      longitude: DEFAULT_LNG,
      elevationFt: "",
      radiusNm: "",
      maxWeightTon: "",
      fuelAvailable: "unchecked",
      nightOps: "unchecked",
      obstacleFree: "unchecked",
      memo: "",
    });
  });
});
