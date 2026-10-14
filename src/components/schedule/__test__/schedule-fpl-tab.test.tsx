/**
 * ScheduleFplTab — hydrate / 버전 전환 / readOnly 결함 후보 탐지 테스트.
 *
 * 대상 결함 패턴:
 *   2) 필드 부분 유실 — BE row → form hydrate 시 SECTIONS 전체 필드가 전수로 반영되는지 검증.
 *   3) historical/readOnly 컨텍스트 충돌 — readOnly 또는 구버전 조회 시 liveOverlay(PIC/flightRules
 *      스케줄 미러링)가 적용되지 않아야 한다.
 *   4) 버전 전환 잔류 — v2 조회 중 v1 로 전환하면 v2 값이 폼에 남지 않아야 한다.
 */
import React from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/__test-utils__/render";
import { ScheduleFplTab } from "@/components/schedule/schedule-fpl-tab";

// ─── 외부 의존성 Mock ───────────────────────────────────────────────────────

const getMock = jest.fn();
const postMock = jest.fn();
const putMock = jest.fn();

jest.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...args: unknown[]) => getMock(...(args as [string])),
    post: (...args: unknown[]) => postMock(...args),
    put: (...args: unknown[]) => putMock(...args),
    delete: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

// ─── 헬리포트 / 항공기 마스터 fixture — SearchableCombobox 표시값 매칭용 ─────

const HELIPORTS = [
  { heliportCode: "RKSS", heliportName: "Gimpo", icaoCode: "RKSS" },
  { heliportCode: "RKSI", heliportName: "Incheon", icaoCode: "RKSI" },
  { heliportCode: "RKPC", heliportName: "Jeju City", icaoCode: "RKPC" },
  { heliportCode: "RKPK", heliportName: "Gimhae", icaoCode: "RKPK" },
  { heliportCode: "RKTU", heliportName: "Cheongju", icaoCode: "RKTU" },
];

const AIRCRAFTS = [
  { registrationNo: "HL9609", aircraftModel: "AW139", status: "AVAILABLE" },
];

// 전 필드에 서로 다른 dummy 값을 채운 BE FPL row — 필드별 개별 식별 가능하도록 구성.
const FPL_ROW_V1 = {
  id: "fpl-1",
  scheduleId: "sch-1",
  version: 1,
  createdAt: "2026-08-01T00:00:00Z",
  flightRules: "I",
  flightType: "S",
  departureAerodrome: "RKSS",
  departureTime: "05:30:00",
  departureAlternate: "RKSI",
  cruisingSpeed: "N0165",
  cruisingLevel: "A025",
  route: "DCT V1ROUTE",
  destinationAerodrome: "RKPC",
  totalEet: "0145",
  alternateAerodrome: "RKPK",
  secondAlternate: "RKTU",
  dof: "2026-08-01",
  operator: "V1OPR",
  regMark: "HL9609",
  selcalCode: "AAAA",
  otherInfo: "V1 OTHER INFO",
  endurance: "0300",
  personsOnBoard: 3,
  emergencyEquipment: "R/V S/M",
  pilotInCommand: "V1 PIC",
  sarTime: "0030",
  remarks: "V1 REMARKS",
  supplementaryInfo: "V1 SUPPLEMENTARY",
  takeoffFuel: 100,
  enrouteFuel: 200,
  reserveFuel: 300,
  finalReserveFuel: 400,
  diversionFuel: 500,
};

// v2 — v1 과 값이 겹치지 않도록 전 필드 다른 값.
const FPL_ROW_V2 = {
  ...FPL_ROW_V1,
  id: "fpl-2",
  version: 2,
  createdAt: "2026-08-02T00:00:00Z",
  flightRules: "V",
  flightType: "N",
  departureAerodrome: "RKSI",
  departureTime: "09:15:00",
  departureAlternate: "RKSS",
  cruisingSpeed: "N0180",
  cruisingLevel: "A030",
  route: "DCT V2ROUTE",
  destinationAerodrome: "RKPK",
  totalEet: "0200",
  alternateAerodrome: "RKTU",
  secondAlternate: "RKPC",
  dof: "2026-08-02",
  operator: "V2OPR",
  selcalCode: "BBBB",
  otherInfo: "V2 OTHER INFO",
  endurance: "0400",
  personsOnBoard: 5,
  emergencyEquipment: "R/U S/P",
  pilotInCommand: "V2 PIC",
  sarTime: "0045",
  remarks: "V2 REMARKS",
  supplementaryInfo: "V2 SUPPLEMENTARY",
  takeoffFuel: 150,
  enrouteFuel: 250,
  reserveFuel: 350,
  finalReserveFuel: 450,
  diversionFuel: 550,
};

function setupMocks(versions: Array<Record<string, unknown>>) {
  getMock.mockImplementation((url: string) => {
    if (url === "/api/v1/operational-schedules") return Promise.resolve([]);
    if (url.startsWith("/api/v1/operational-schedules/")) {
      return Promise.resolve({
        id: "sch-1",
        aircraftId: "HL9609",
        flightDate: "2026-08-05",
        crew: [],
        tripId: undefined,
        departureHeliportId: "RKSS",
        arrivalHeliportId: "RKPC",
        flightRule: "V", // liveOverlay 가 적용되면 이 값이 flightRules 를 덮어써야 함
      });
    }
    if (url.includes("/flightplans/") && url.endsWith("/versions")) {
      return Promise.resolve(versions);
    }
    if (url.includes("/heliports")) return Promise.resolve(HELIPORTS);
    if (url.includes("/aircrafts")) return Promise.resolve(AIRCRAFTS);
    if (url.includes("/crew-members")) return Promise.resolve([]);
    if (url.includes("/weight-balances")) {
      return Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
    }
    if (url.includes("/documents/")) return Promise.resolve([]);
    return Promise.resolve([]);
  });
  postMock.mockResolvedValue({ id: "fpl-1", version: 1 });
  putMock.mockResolvedValue({ id: "fpl-1", version: 1 });
}

// ─── 필드 추출 헬퍼 ─────────────────────────────────────────────────────────
// label 텍스트(en, defaultLang)로 필드 wrapper(label.parentElement) 를 찾은 뒤
// 컨트롤 종류별로 표시값을 추출한다.

function fieldContainer(labelText: string): HTMLElement {
  const label = Array.from(document.querySelectorAll("label")).find(
    (el) => el.textContent?.trim() === labelText,
  );
  if (!label) throw new Error(`Label "${labelText}" not found`);
  return (label.parentElement as HTMLElement) ?? label;
}

function textboxValue(labelText: string): string {
  const c = fieldContainer(labelText);
  return within(c).getByRole("textbox").getAttribute("value") ??
    (within(c).getByRole("textbox") as HTMLTextAreaElement).value ?? "";
}

function numberValue(labelText: string): string {
  const c = fieldContainer(labelText);
  return (within(c).getByRole("spinbutton") as HTMLInputElement).value;
}

function comboboxText(labelText: string): string {
  const c = fieldContainer(labelText);
  return within(c).getByRole("combobox").textContent ?? "";
}

function timeValue(labelText: string): string {
  const c = fieldContainer(labelText);
  const inputs = within(c).getAllByRole("textbox") as HTMLInputElement[];
  return `${inputs[0].value}:${inputs[1].value}`;
}

// SECTIONS 전 필드 — [label, extractor, expectedKeyOnRow] 형태로 v1/v2 fixture 값과 비교.
type FieldSpec = { label: string; get: () => string; key: keyof typeof FPL_ROW_V1 };
const TEXT_FIELDS: FieldSpec[] = [
  { label: "Cruising Speed", get: () => textboxValue("Cruising Speed"), key: "cruisingSpeed" },
  { label: "Cruising Level", get: () => textboxValue("Cruising Level"), key: "cruisingLevel" },
  { label: "Route", get: () => textboxValue("Route"), key: "route" },
  { label: "Total EET (HHmm)", get: () => textboxValue("Total EET (HHmm)"), key: "totalEet" },
  { label: "Operator (OPR)", get: () => textboxValue("Operator (OPR)"), key: "operator" },
  { label: "SELCAL Code (SEL)", get: () => textboxValue("SELCAL Code (SEL)"), key: "selcalCode" },
  { label: "Raw / Other", get: () => textboxValue("Raw / Other"), key: "otherInfo" },
  { label: "Endurance", get: () => textboxValue("Endurance"), key: "endurance" },
  {
    label: "Emergency Equipment (incl. R/·S/ indicators)",
    get: () => textboxValue("Emergency Equipment (incl. R/·S/ indicators)"),
    key: "emergencyEquipment",
  },
  { label: "Pilot in Command", get: () => textboxValue("Pilot in Command"), key: "pilotInCommand" },
  { label: "SAR Time", get: () => textboxValue("SAR Time"), key: "sarTime" },
  { label: "Remarks", get: () => textboxValue("Remarks"), key: "remarks" },
  { label: "Raw / Additional", get: () => textboxValue("Raw / Additional"), key: "supplementaryInfo" },
];

const NUMBER_FIELDS: FieldSpec[] = [
  { label: "Persons On Board", get: () => numberValue("Persons On Board"), key: "personsOnBoard" },
  { label: "Takeoff Fuel (kg)", get: () => numberValue("Takeoff Fuel (kg)"), key: "takeoffFuel" },
  { label: "Enroute Fuel (kg)", get: () => numberValue("Enroute Fuel (kg)"), key: "enrouteFuel" },
  { label: "Reserve Fuel (kg)", get: () => numberValue("Reserve Fuel (kg)"), key: "reserveFuel" },
  { label: "Final Reserve Fuel (kg)", get: () => numberValue("Final Reserve Fuel (kg)"), key: "finalReserveFuel" },
  { label: "Diversion Fuel (kg)", get: () => numberValue("Diversion Fuel (kg)"), key: "diversionFuel" },
];

const COMBOBOX_FIELDS: FieldSpec[] = [
  { label: "Departure Aerodrome", get: () => comboboxText("Departure Aerodrome"), key: "departureAerodrome" },
  { label: "Takeoff Alternate (DEP)", get: () => comboboxText("Takeoff Alternate (DEP)"), key: "departureAlternate" },
  { label: "Destination", get: () => comboboxText("Destination"), key: "destinationAerodrome" },
  { label: "1st Alternate", get: () => comboboxText("1st Alternate"), key: "alternateAerodrome" },
  { label: "2nd Alternate", get: () => comboboxText("2nd Alternate"), key: "secondAlternate" },
];

async function waitForFormMounted() {
  await waitFor(() =>
    expect(screen.getByTestId("fpl-version-select-trigger")).toBeInTheDocument(),
  );
  await waitFor(() => {
    expect(
      Array.from(document.querySelectorAll("label")).some(
        (el) => el.textContent?.trim() === "Route",
      ),
    ).toBe(true);
  });
}

describe("ScheduleFplTab — 필드 전수 hydrate (readOnly, 패턴 2)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks([FPL_ROW_V1]);
  });

  test("readOnly + 명시 version=1 조회 시 SECTIONS 의 모든 필드가 BE row 값 그대로 표시된다", async () => {
    renderWithProviders(
      <ScheduleFplTab scheduleId="sch-1" readOnly version={1} />,
    );
    await waitForFormMounted();

    for (const f of TEXT_FIELDS) {
      await waitFor(() =>
        expect(f.get()).toBe(String(FPL_ROW_V1[f.key])),
      );
    }
    for (const f of NUMBER_FIELDS) {
      await waitFor(() => expect(f.get()).toBe(String(FPL_ROW_V1[f.key])));
    }
    for (const f of COMBOBOX_FIELDS) {
      await waitFor(() =>
        expect(f.get()).toContain(String(FPL_ROW_V1[f.key])),
      );
    }
    // regMark(아이오크래프트 콤보박스)
    await waitFor(() =>
      expect(comboboxText("Registration (REG)")).toContain("HL9609"),
    );
    // date / time
    await waitFor(() => expect(textboxValue("Date of Flight (DOF)")).toBe("2026-08-01"));
    await waitFor(() => expect(timeValue("EOBT")).toBe("05:30"));
  });

  test("readOnly 컨텍스트에서는 liveOverlay(스케줄 flightRule 미러링)가 적용되지 않고 BE row 의 flightRules 가 그대로 표시된다 (패턴 3)", async () => {
    // fixture: BE row flightRules="I", schedule.flightRule="V" — 서로 다른 값으로 충돌 유도.
    renderWithProviders(
      <ScheduleFplTab scheduleId="sch-1" readOnly version={1} />,
    );
    await waitForFormMounted();

    await waitFor(() => {
      const c = fieldContainer("Flight Rules");
      const trigger = within(c).getByRole("combobox");
      // BE row 값 "I"(IFR) 가 보존되어야 하며, schedule.flightRule("V")로 덮이면 결함.
      expect(trigger.textContent).toContain("I");
    });
  });
});

describe("ScheduleFplTab — 편집 컨텍스트 liveOverlay (패턴 3, 반대 방향)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks([FPL_ROW_V2, FPL_ROW_V1]);
    getMock.mockImplementation((url: string) => {
      if (url === "/api/v1/operational-schedules") return Promise.resolve([]);
      if (url.startsWith("/api/v1/operational-schedules/")) {
        return Promise.resolve({
          id: "sch-1",
          aircraftId: "HL9609",
          flightDate: "2026-08-05",
          crew: [{ role: "C", crewId: "E001", crewName: "LIVE PIC" }],
          tripId: undefined,
          departureHeliportId: "RKSS",
          arrivalHeliportId: "RKPC",
          flightRule: "V",
        });
      }
      if (url.includes("/flightplans/") && url.endsWith("/versions")) {
        return Promise.resolve([FPL_ROW_V2, FPL_ROW_V1]);
      }
      if (url.includes("/heliports")) return Promise.resolve(HELIPORTS);
      if (url.includes("/aircrafts")) return Promise.resolve(AIRCRAFTS);
      if (url.includes("/crew-members")) return Promise.resolve([]);
      if (url.includes("/weight-balances")) {
        return Promise.reject(Object.assign(new Error("Not Found"), { status: 404 }));
      }
      if (url.includes("/documents/")) return Promise.resolve([]);
      return Promise.resolve([]);
    });
  });

  test("편집(비readOnly) + 최신 버전 조회 시 PIC 가 schedule.crew 로 live 미러링된다", async () => {
    renderWithProviders(<ScheduleFplTab scheduleId="sch-1" />);
    await waitForFormMounted();

    await waitFor(() =>
      expect(textboxValue("Pilot in Command")).toBe("LIVE PIC"),
    );
  });

  test("편집(비readOnly) + 구버전(v1) 조회 시 PIC 는 live 미러링되지 않고 v1 스냅샷 값이 표시된다 (패턴 3)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleFplTab scheduleId="sch-1" />);
    await waitForFormMounted();
    await waitFor(() => expect(textboxValue("Pilot in Command")).toBe("LIVE PIC"));

    const versionTrigger = screen.getByTestId("fpl-version-select-trigger");
    await user.click(versionTrigger);
    const v1Row = await screen.findByTestId("fpl-version-row-1");
    await user.click(v1Row);

    await waitFor(() =>
      expect(textboxValue("Pilot in Command")).toBe(FPL_ROW_V1.pilotInCommand),
    );
  });
});

describe("ScheduleFplTab — 버전 전환 잔류 (패턴 4)", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks([FPL_ROW_V2, FPL_ROW_V1]); // BE 최신순(DESC)
  });

  test("v2 조회 중 이력에서 v1 로 전환하면 v2 값이 폼에 남지 않고 전부 v1 값으로 교체된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleFplTab scheduleId="sch-1" readOnly />);
    await waitForFormMounted();

    // 최신(v2) 값이 먼저 표시되는지 확인
    await waitFor(() => expect(textboxValue("Route")).toBe(FPL_ROW_V2.route));

    // 버전 Select 열어 v1 선택
    const versionTrigger = screen.getByTestId("fpl-version-select-trigger");
    await user.click(versionTrigger);
    const v1Row = await screen.findByTestId("fpl-version-row-1");
    await user.click(v1Row);

    // route/otherInfo/remarks 등 대표 필드가 v1 값으로 완전히 교체됐는지 확인 (v2 잔류 없음)
    for (const f of TEXT_FIELDS) {
      await waitFor(() =>
        expect(f.get()).toBe(String(FPL_ROW_V1[f.key])),
      );
    }
    for (const f of NUMBER_FIELDS) {
      await waitFor(() => expect(f.get()).toBe(String(FPL_ROW_V1[f.key])));
    }
  });
});

describe("ScheduleFplTab — 이전 FPL 불러오기", () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    setupMocks([]);
    const base = getMock.getMockImplementation()!;
    getMock.mockImplementation((url: string) => {
      if (url.startsWith("/api/v1/operational-schedules/")) {
        return Promise.resolve({
          id: "sch-1",
          aircraftId: "HL9609",
          flightDate: "2026-08-05",
          etd: "14:20:00",
          crew: [{ role: "C", crewName: "NOW PIC" }],
          departureHeliportId: "RKSS",
          arrivalHeliportId: "RKPC",
          flightRule: "V",
        });
      }
      if (url === "/api/v1/flightplans") {
        return Promise.resolve([
          { ...FPL_ROW_V1, scheduleId: "old-1", regMark: "HL9610", flightRules: "V" },
        ]);
      }
      return base(url);
    });
  });

  test("빈 상태에서 같은 구간 이전 FPL 을 고르면 항로는 복사되고 호기·출발시간·기장·운항일은 현재 스케줄 값이 된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ScheduleFplTab scheduleId="sch-1" />);

    await waitFor(() =>
      expect(screen.getByTestId("fpl-load-previous-button")).toBeEnabled(),
    );
    await user.click(screen.getByTestId("fpl-load-previous-button"));
    await user.click(await screen.findByTestId("fpl-previous-old-1"));

    await waitFor(() => expect(textboxValue("Route")).toBe(FPL_ROW_V1.route));
    expect(textboxValue("Remarks")).toBe(FPL_ROW_V1.remarks);
    expect(textboxValue("Pilot in Command")).toBe("NOW PIC");
    expect(comboboxText("Registration (REG)")).toContain("HL9609");
    expect(textboxValue("Date of Flight (DOF)")).toBe("2026-08-05");
    expect(timeValue("EOBT")).toBe("14:20");
  });
});
