import { Calendar, CalendarClock, CloudSun, Wind } from "lucide-react";

import { getPresetRange } from "@/components/common/dynamic-filters";
import { hasPicAssigned } from "@/lib/flightplan-derive";
import { fetchAircraftList } from "@/services/aircraft";
import { fetchReservationList } from "@/services/reservation";
import { fetchScheduleList, type Schedule } from "@/services/schedule";
import { fetchWniDashboard, type WniDashboardFlight } from "@/services/wni";
import type { PrepareResult, PresentationScenario, PresentationVars } from "./types";

// 프레젠테이션 시나리오 정의. docs/16-presentation.md §5.
//
// 문구 원칙 (시연 흐름 바와 같다): 청중에게 보여주는 화면 설명만 쓴다. 발표자 지시·내부
// 사정은 넣지 않고, 그 화면에 실제로 있는 것만 말한다.
//
// 화면 소개 시나리오(전세 운송 ~ 대시보드)는 시연 흐름 바(demo-flow-bar.tsx)가 이미
// 검증해 둔 지목 대상과 문구(layout.demo-flow-bar.*)를 그대로 쓴다 — 같은 화면을 두 가지
// 말로 설명하지 않기 위함이다.

/** 오늘(로컬) 날짜 YYYY-MM-DD. */
function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 비행계획서를 만들 수 있는 운항 — "비행계획서 생성" 버튼의 사전 검증과 같은 조건이다
 * (기장 배정 + 기체·출발·도착·출발 시각).
 */
function canCreateFlightplan(s: Schedule): boolean {
  return (
    !!s.id &&
    !!s.flightDate &&
    !!s.aircraftId &&
    !!s.departureHeliportId &&
    !!s.arrivalHeliportId &&
    !!s.etd &&
    hasPicAssigned(s.crew)
  );
}

/**
 * Flight Plan 시나리오의 대상 운항을 고른다.
 * 오늘 이후의 가장 가까운 운항 중, 비행계획서가 아직 없는 것을 먼저 쓴다(빈 상태에서
 * 만들어지는 모습을 보여줄 수 있다). 없으면 이미 있는 운항에서 "자동 채우기" 로 같은
 * 흐름을 보여준다.
 */
export function pickFlightplanSchedule(
  schedules: readonly Schedule[],
  from: string,
): Schedule | null {
  const candidates = schedules
    .filter((s) => canCreateFlightplan(s) && (s.flightDate ?? "") >= from)
    .sort((a, b) =>
      `${a.flightDate} ${a.etd}`.localeCompare(`${b.flightDate} ${b.etd}`),
    );
  return candidates.find((s) => !s.fplId) ?? candidates[0] ?? null;
}

async function prepareFlightplan(): Promise<PrepareResult> {
  const schedules = await fetchScheduleList({});
  const picked = pickFlightplanSchedule(schedules, today());
  if (!picked?.id || !picked.flightDate) {
    return { ok: false, reason: "presentation.error.noScheduleForFlightplan" };
  }
  return { ok: true, vars: { scheduleId: picked.id, date: picked.flightDate } };
}

/** 왼쪽 메뉴의 항목. 모든 시나리오는 메뉴를 눌러 들어가는 것부터 보여준다. */
function menu(href: string): readonly string[] {
  return [`[data-slot="sidebar-content"] a[href="${href}"]`];
}

const SCHEDULE_DETAIL = '[data-demo-region="panel-right"]';
const ACTIVE_TAB_PANEL = `${SCHEDULE_DETAIL} [role="tabpanel"][data-state="active"]`;

const flightplan: PresentationScenario = {
  id: "schedule",
  icon: CalendarClock,
  title: "presentation.fpl.title",
  summary: "presentation.fpl.summary",
  prepare: prepareFlightplan,
  steps: [
    {
      title: "presentation.fpl.dashboardStartTitle",
      description: "presentation.fpl.dashboardStartDescription",
      route: () => "/dashboard",
      target: ['[data-demo-region="dashboard-action"]'],
    },
    {
      title: "presentation.fpl.introTitle",
      description: "presentation.fpl.introDescription",
      target: menu("/schedule"),
      action: "click",
      // id 를 주소에 넣지 않는다 — 넣으면 화면이 스스로 선택해 버려 "눌러서 열었다" 가 안 보인다.
      route: (v) => `/schedule?date=${v.date}`,
      reveal: ['[data-demo-region="panel-left"]'],
    },
    {
      title: "presentation.fpl.selectTitle",
      description: "presentation.fpl.selectDescription",
      target: (v) => [`[data-testid="schedule-row-${v.scheduleId}"]`],
      action: "click",
      reveal: [SCHEDULE_DETAIL],
    },
    {
      title: "presentation.fpl.basicTitle",
      description: "presentation.fpl.basicDescription",
      target: [ACTIVE_TAB_PANEL],
    },
    {
      title: "presentation.fpl.crewTitle",
      description: "presentation.fpl.crewDescription",
      target: [`${SCHEDULE_DETAIL} [role="tab"][id$="-trigger-crew"]`],
      action: "click",
      reveal: [ACTIVE_TAB_PANEL],
    },
    {
      title: "presentation.fpl.openTabTitle",
      description: "presentation.fpl.openTabDescription",
      target: [`${SCHEDULE_DETAIL} [role="tab"][id$="-trigger-fpl"]`],
      action: "click",
      reveal: ['[data-testid="fpl-empty-state"]', '[data-testid="fpl-action-bar"]'],
    },
    {
      title: "presentation.fpl.createTitle",
      description: "presentation.fpl.createDescription",
      target: [
        '[data-testid="fpl-create-button"]',
        '[data-testid="fpl-autofill-button"]',
      ],
      action: "click",
      reveal: ['[data-testid="fpl-section-1"]'],
    },
    {
      title: "presentation.fpl.scrollTitle",
      description: "presentation.fpl.scrollDescription",
      target: ['[data-testid="fpl-section-1"]'],
      action: "scroll",
      scrollIn: "ancestor",
    },
    {
      title: "presentation.fpl.departureTitle",
      description: "presentation.fpl.departureDescription",
      target: ['[data-testid="fpl-field-departureAerodrome"]'],
    },
    {
      title: "presentation.fpl.cruiseTitle",
      description: "presentation.fpl.cruiseDescription",
      target: ['[data-testid="fpl-field-cruisingSpeed"]'],
    },
    {
      title: "presentation.fpl.picTitle",
      description: "presentation.fpl.picDescription",
      target: ['[data-testid="fpl-field-pilotInCommand"]'],
    },
    {
      title: "presentation.fpl.fuelTitle",
      description: "presentation.fpl.fuelDescription",
      target: ['[data-testid="fpl-field-takeoffFuel"]'],
    },
    {
      title: "presentation.fpl.editLevelTitle",
      description: "presentation.fpl.editLevelDescription",
      target: ['[data-testid="fpl-field-cruisingLevel"]'],
      action: "type",
      text: "A030",
      clear: true,
    },
    {
      title: "presentation.fpl.editTypeTitle",
      description: "presentation.fpl.editTypeDescription",
      target: ['[data-testid="fpl-field-flightType"] [role="combobox"]'],
      action: "select",
      // 선택지 순서: S 정기 / N 비정기 / G 일반 / M 군용 / X 기타 (lib/flightplan-options.ts)
      option: ['[role="listbox"] [role="option"]:nth-child(2)'],
    },
    {
      title: "presentation.fpl.editRemarkTitle",
      description: "presentation.fpl.editRemarkDescription",
      target: ['[data-testid="fpl-field-remarks"]'],
      action: "type",
      text: "presentation.fpl.editRemarkText",
    },
    {
      title: "presentation.fpl.saveTitle",
      description: "presentation.fpl.saveDescription",
      target: ['[data-testid="fpl-save-button"]'],
      action: "click",
      reveal: ['[data-testid="fpl-version-select-trigger"]'],
    },
    {
      title: "presentation.fpl.pdfTitle",
      description: "presentation.fpl.pdfDescription",
      target: ['[data-testid="fpl-preview-pdf-button"]'],
      action: "click",
      reveal: ['[data-testid="fpl-preview-dialog"]'],
      hold: 2500,
    },

    {
      title: "presentation.fpl.doneTitle",
      description: "presentation.fpl.doneDescription",
      closeOverlays: true,
      target: ['[data-testid="fpl-action-bar"]'],
    },
    {
      title: "presentation.fpl.dashboardEndTitle",
      description: "presentation.fpl.dashboardEndDescription",
      target: menu("/dashboard"),
      action: "click",
      route: () => "/dashboard",
      reveal: ['[data-demo-region="dashboard-action"]'],
    },
  ],
};

/** 전세 운송 화면의 기본 조회 기간 (화면과 같은 프리셋을 쓴다). */
function thisMonth(): { startDate: string; endDate: string } {
  const { from, to } = getPresetRange("thisMonth");
  const ymd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { startDate: ymd(from), endDate: ymd(to) };
}

/** 전세 운송 카드 목록의 첫 페이지 크기 (reservation-list-panel 의 pageSize). */
const CHARTER_FIRST_PAGE = 20;

/**
 * 전세 운송 시나리오의 대상을 고른다 — 화면 목록(이번 달)에 보이는 예약 중, 앞으로
 * 운항이 남아 있는 것. 지난 편은 상세에서 기본으로 숨겨지므로 남은 편이 있어야 한다.
 */
export function pickReservationFlight(
  reservationIds: readonly string[],
  schedules: readonly Schedule[],
  from: string,
): Schedule | null {
  const visible = new Set(reservationIds);
  const upcoming = schedules
    .filter(
      (s) =>
        !!s.id &&
        !!s.reservationContractId &&
        visible.has(s.reservationContractId) &&
        (s.flightDate ?? "") >= from,
    )
    .sort((a, b) =>
      `${a.flightDate} ${a.etd}`.localeCompare(`${b.flightDate} ${b.etd}`),
    );
  return upcoming[0] ?? null;
}

async function prepareCharter(): Promise<PrepareResult> {
  const [reservations, schedules, aircrafts] = await Promise.all([
    fetchReservationList(thisMonth()),
    fetchScheduleList({}),
    fetchAircraftList({}),
  ]);
  // 카드 목록 첫 페이지에 보이는 예약만 고른다 — 화면은 계약번호 순으로 20개씩 보여준다.
  const ids = [...reservations]
    .sort((a, b) => (a.contractNo ?? "\uffff").localeCompare(b.contractNo ?? "\uffff"))
    .slice(0, CHARTER_FIRST_PAGE)
    .map((r) => r.id)
    .filter((id): id is string => !!id);
  const flight = pickReservationFlight(ids, schedules, today());
  if (!flight?.id || !flight.reservationContractId || !flight.flightDate) {
    return { ok: false, reason: "presentation.error.noReservationWithFlights" };
  }
  // 운항 편 추가 시연에 쓸 기체 — 운항 가능(AVAILABLE) 상태여야 추가가 받아들여진다.
  const usable = aircrafts.find(
    (a) => !!a.registrationNo && (a.status ?? "").toUpperCase() === "AVAILABLE",
  );
  if (!usable?.registrationNo || !flight.departureHeliportId || !flight.arrivalHeliportId) {
    return { ok: false, reason: "presentation.error.noReservationWithFlights" };
  }
  return {
    ok: true,
    vars: {
      reservationId: flight.reservationContractId,
      scheduleId: flight.id,
      existingScheduleIds: schedules
        .filter((s) => s.reservationContractId === flight.reservationContractId && !!s.id)
        .map((s) => s.id)
        .join(","),
      date: flight.flightDate,
      aircraftId: usable.registrationNo,
      // 같은 노선을 거꾸로 한 편 더 넣는다 (돌아오는 편).
      departureId: flight.arrivalHeliportId,
      arrivalId: flight.departureHeliportId,
    },
  };
}

const RESERVATION_DETAIL = '[data-demo-region="panel-right"]';

/**
 * 시연 중 추가한 편의 행 — 시작할 때 이미 있던 편을 모두 뺀 행이다. 추가한 편이 아직
 * 목록에 안 나타났을 때 원래 있던 다른 편을 지우는 일이 없도록, 기존 편은 전부 제외한다.
 */
function addedRow(v: PresentationVars): string {
  const existing = v.existingScheduleIds
    .split(",")
    .map((id) => `:not([data-testid="schedule-row-${id}"])`)
    .join("");
  return `${RESERVATION_DETAIL} tr[data-testid^="schedule-row-"]${existing}`;
}

const charter: PresentationScenario = {
  id: "charter",
  icon: Calendar,
  title: "layout.demo-flow-bar.title",
  summary: "layout.demo-flow-bar.caption",
  prepare: prepareCharter,
  steps: [
    {
      title: "presentation.charter.dashboardStartTitle",
      description: "presentation.charter.dashboardStartDescription",
      route: () => "/dashboard",
      target: ['[data-demo-region="dashboard-timeline"]'],
    },
    {
      title: "presentation.charter.enterTitle",
      description: "presentation.charter.enterDescription",
      target: menu("/charter-reservation"),
      action: "click",
      route: () => "/charter-reservation",
      reveal: ['[data-demo-region="panel-left"]'],
    },
    {
      title: "presentation.charter.statusTitle",
      description: "presentation.charter.statusDescription",
      target: ['[data-testid="reservation-status-cards"]'],
    },
    {
      title: "presentation.charter.cardTitle",
      description: "presentation.charter.cardDescription",
      target: ['[data-testid="reservation-view-card"]'],
      action: "click",
      reveal: (v) => [`[data-testid="reservation-card-${v.reservationId}"]`],
    },
    {
      title: "presentation.charter.openTitle",
      description: "presentation.charter.openDescription",
      target: (v) => [`[data-testid="reservation-card-${v.reservationId}"]`],
      action: "click",
      reveal: [RESERVATION_DETAIL],
    },
    {
      title: "presentation.charter.profileTitle",
      description: "presentation.charter.profileDescription",
      target: [`${RESERVATION_DETAIL} [role="tabpanel"][data-state="active"]`],
    },
    {
      title: "presentation.charter.schedulesTitle",
      description: "presentation.charter.schedulesDescription",
      target: [`${RESERVATION_DETAIL} [role="tab"][id$="-trigger-schedules"]`],
      action: "click",
      reveal: (v) => [`${RESERVATION_DETAIL} [data-testid="schedule-row-${v.scheduleId}"]`],
    },
    {
      title: "presentation.charter.addTitle",
      description: "presentation.charter.addDescription",
      target: ['[data-demo-region="charter-schedule-add"]'],
    },
    {
      title: "presentation.charter.openAddTitle",
      description: "presentation.charter.openAddDescription",
      target: ['[data-testid="toggle-add-schedule-form"]'],
      action: "click",
      reveal: ['[data-testid="add-schedule-aircraft"]'],
    },
    {
      title: "presentation.charter.pickAircraftTitle",
      description: "presentation.charter.pickAircraftDescription",
      target: ['[data-testid="add-schedule-aircraft"]'],
      action: "select",
      search: (v) => v.aircraftId,
      option: (v) => [`[data-testid="combobox-option"][data-value="${v.aircraftId}"]`],
    },
    {
      title: "presentation.charter.typeDateTitle",
      description: "presentation.charter.typeDateDescription",
      // 칸 왼쪽의 달력 단추를 눌러 달력에서 날짜를 고른다.
      target: ['[data-testid="add-schedule-date-field"] [data-testid="date-picker-trigger"]'],
      action: "select",
      option: (v) => [`[data-date="${v.date}"]`],
      resultTarget: ['[data-testid="add-schedule-date-field"]'],
    },
    {
      title: "presentation.charter.pickDepartureTitle",
      description: "presentation.charter.pickDepartureDescription",
      target: ['[data-testid="add-schedule-departure"]'],
      action: "select",
      // 사람처럼 코드를 쳐서 찾는다.
      search: (v) => v.departureId,
      option: (v) => [`[data-testid="combobox-option"][data-value="${v.departureId}"]`],
    },
    {
      title: "presentation.charter.pickArrivalTitle",
      description: "presentation.charter.pickArrivalDescription",
      target: ['[data-testid="add-schedule-arrival"]'],
      action: "select",
      search: (v) => v.arrivalId,
      option: (v) => [`[data-testid="combobox-option"][data-value="${v.arrivalId}"]`],
    },
    {
      title: "presentation.charter.typeEtdTitle",
      description: "presentation.charter.typeTimeDescription",
      // 칸 왼쪽의 시계 단추를 눌러 시 → 분을 고른다.
      target: ['[data-testid="add-schedule-etd"] [data-testid="time-picker-trigger"]'],
      action: "select",
      options: [
        ['[data-testid="time-picker-hour"][data-value="14"]'],
        ['[data-testid="time-picker-minute"][data-value="00"]'],
      ],
      resultTarget: ['[data-testid="add-schedule-etd"]'],
    },
    {
      title: "presentation.charter.typeEtaTitle",
      description: "presentation.charter.typeTimeDescription",
      target: ['[data-testid="add-schedule-eta"] [data-testid="time-picker-trigger"]'],
      action: "select",
      options: [
        ['[data-testid="time-picker-hour"][data-value="14"]'],
        ['[data-testid="time-picker-minute"][data-value="40"]'],
      ],
      resultTarget: ['[data-testid="add-schedule-eta"]'],
    },
    {
      title: "presentation.charter.addRowTitle",
      description: "presentation.charter.addRowDescription",
      target: ['[data-testid="add-schedule-button"]'],
      action: "click",
      // 방금 만든 편 — 원래 있던 편이 아닌 행.
      reveal: (v) => [addedRow(v)],
    },
    {
      title: "presentation.charter.deleteRowTitle",
      description: "presentation.charter.deleteRowDescription",
      target: (v) => [`${addedRow(v)} [data-testid="schedule-row-delete"]`],
      action: "click",
      reveal: ['[data-testid="confirm-dialog-confirm"]'],
    },
    {
      title: "presentation.charter.confirmDeleteTitle",
      description: "presentation.charter.confirmDeleteDescription",
      target: ['[data-testid="confirm-dialog-confirm"]'],
      action: "click",
    },
    {
      title: "presentation.charter.rowTitle",
      description: "presentation.charter.rowDescription",
      target: (v) => [`${RESERVATION_DETAIL} [data-testid="schedule-row-${v.scheduleId}"]`],
      action: "click",
      reveal: ['[data-testid="schedule-edit-dialog"]'],
    },
    {
      title: "presentation.charter.linkTitle",
      description: "presentation.charter.linkDescription",
      closeOverlays: true,
      target: menu("/schedule"),
      action: "click",
      route: (v) => `/schedule?id=${v.scheduleId}&date=${v.date}`,
      reveal: (v) => [`[data-testid="schedule-row-${v.scheduleId}"]`],
    },
    {
      title: "presentation.charter.dashboardEndTitle",
      description: "presentation.charter.dashboardEndDescription",
      target: menu("/dashboard"),
      action: "click",
      route: () => "/dashboard",
      reveal: ['[data-demo-region="dashboard-timeline"]'],
    },
  ],
};

/** 브리핑 시트가 있는, 오늘 이후의 가장 가까운 운항. */
export function pickBriefingSchedule(
  schedules: readonly Schedule[],
  from: string,
): Schedule | null {
  return (
    schedules
      .filter((s) => !!s.id && !!s.briefingSheetId && (s.flightDate ?? "") >= from)
      .sort((a, b) =>
        `${a.flightDate} ${a.etd}`.localeCompare(`${b.flightDate} ${b.etd}`),
      )[0] ?? null
  );
}

async function prepareWeather(): Promise<PrepareResult> {
  const picked = pickBriefingSchedule(await fetchScheduleList({}), today());
  if (!picked?.id || !picked.flightDate) {
    return { ok: false, reason: "presentation.error.noScheduleForBriefing" };
  }
  return { ok: true, vars: { scheduleId: picked.id, date: picked.flightDate } };
}

const WEATHER_STRIP = '[data-demo-region="dashboard-weather-strip"]';

const weather: PresentationScenario = {
  id: "weather",
  icon: CloudSun,
  title: "presentation.weather.title",
  summary: "presentation.weather.summary",
  prepare: prepareWeather,
  steps: [
    {
      title: "presentation.weather.dashboardStartTitle",
      description: "presentation.weather.dashboardStartDescription",
      route: () => "/dashboard",
      target: [WEATHER_STRIP],
    },
    {
      title: "presentation.weather.airportTitle",
      description: "presentation.weather.airportDescription",
      target: ['[data-testid="weather-airport-select"]'],
      action: "click",
      reveal: ['[role="listbox"]'],
    },
    {
      title: "presentation.weather.airportPickTitle",
      description: "presentation.weather.airportPickDescription",
      target: ['[data-testid="weather-airport-RKPC"]'],
      action: "click",
      reveal: [WEATHER_STRIP],
    },
    {
      title: "presentation.weather.routeTitle",
      description: "presentation.weather.routeDescription",
      target: ['[data-demo-region="dashboard-route-weather"]'],
    },
    {
      title: "presentation.weather.mapTitle",
      description: "presentation.weather.mapDescription",
      target: ['[data-testid="route-weather-row"]'],
      action: "click",
      reveal: ['[data-testid="route-weather-dialog"]'],
      hold: 5200,
    },
    {
      title: "presentation.weather.metarTitle",
      description: "presentation.weather.metarDescription",
      target: ['[data-testid="route-metar-taf-button"]'],
      action: "click",
      reveal: ['[data-testid="route-metar-taf-popover"]'],
    },
    {
      title: "presentation.weather.mapNotamTitle",
      description: "presentation.weather.mapNotamDescription",
      target: ['[data-testid="route-notam-button"]'],
      action: "click",
      reveal: ['[data-testid="route-notam-popover"]'],
    },
    {
      title: "presentation.weather.notamEnterTitle",
      description: "presentation.weather.notamEnterDescription",
      closeOverlays: true,
      target: menu("/notam"),
      action: "click",
      route: () => "/notam",
      reveal: ['[data-demo-region="notam-search"]'],
    },
    {
      title: "presentation.weather.notamAirportTitle",
      description: "presentation.weather.notamAirportDescription",
      target: ['[data-testid="notam-airport"]'],
      action: "click",
      reveal: ['[data-testid="notam-item"]'],
    },
    {
      title: "presentation.weather.notamDetailTitle",
      description: "presentation.weather.notamDetailDescription",
      target: ['[data-testid="notam-item"]'],
      action: "click",
      reveal: ['[data-testid="notam-detail"]'],
    },
    {
      title: "presentation.weather.scheduleTitle",
      description: "presentation.weather.scheduleDescription",
      target: menu("/schedule"),
      action: "click",
      route: (v) => `/schedule?date=${v.date}`,
      reveal: ['[data-demo-region="panel-left"]'],
    },
    {
      title: "presentation.weather.selectTitle",
      description: "presentation.weather.selectDescription",
      target: (v) => [`[data-testid="schedule-row-${v.scheduleId}"]`],
      action: "click",
      reveal: [SCHEDULE_DETAIL],
    },
    {
      title: "presentation.weather.briefingTitle",
      description: "presentation.weather.briefingDescription",
      target: [`${SCHEDULE_DETAIL} [role="tab"][id$="-trigger-briefing"]`],
      action: "click",
      reveal: ['[data-testid="briefing-notam-section"]', ACTIVE_TAB_PANEL],
    },
    {
      title: "presentation.weather.briefingScrollTitle",
      description: "presentation.weather.briefingScrollDescription",
      target: ['[data-testid="briefing-notam-section"]'],
      action: "scroll",
      scrollIn: "ancestor",
    },
    {
      title: "presentation.weather.pdfTitle",
      description: "presentation.weather.pdfDescription",
      target: ['[data-testid="briefing-preview-pdf-button"]'],
      action: "click",
      reveal: ['[data-testid="briefing-preview-dialog"]'],
      hold: 2500,
    },
    {
      title: "presentation.weather.pdfScrollTitle",
      description: "presentation.weather.pdfScrollDescription",
      target: ['[data-testid="briefing-preview-dialog"]'],
      action: "scroll",
    },
    {
      title: "presentation.weather.dashboardEndTitle",
      description: "presentation.weather.dashboardEndDescription",
      closeOverlays: true,
      target: menu("/dashboard"),
      action: "click",
      route: () => "/dashboard",
      reveal: [WEATHER_STRIP],
    },
  ],
};

/** 날짜를 하루 앞당긴다 (YYYY-MM-DD). */
function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() - 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * WNI 저고도 예보 값이 실제로 들어온 편 (예보는 최신 발표부터 +10시간까지만 있다).
 * 서버는 예보 범위 밖인 편에도 상태 OK 를 주므로, 순항 바람 값이 있는지로 가린다.
 */
export function pickWniFlight(flights: readonly WniDashboardFlight[]): WniDashboardFlight | null {
  return (
    flights.find(
      (f) => !!f.scheduleId && f.lowLevelStatus === "OK" && f.cruiseMaxHeadwindKt != null,
    ) ?? null
  );
}

/**
 * WNI 시나리오의 대상 편 — 오늘 편 중 예보 범위에 드는 것, 없으면 어제 편.
 * 이른 새벽에는 오늘 편이 아직 예보 범위 밖이라 어제 편을 쓴다.
 */
async function prepareWni(): Promise<PrepareResult> {
  for (const date of [today(), dayBefore(today())]) {
    const picked = pickWniFlight((await fetchWniDashboard(date)).flights ?? []);
    if (picked?.scheduleId) return { ok: true, vars: { scheduleId: picked.scheduleId, date } };
  }
  return { ok: false, reason: "presentation.error.noFlightForWni" };
}

const wni: PresentationScenario = {
  id: "wni",
  icon: Wind,
  title: "presentation.wni.title",
  summary: "presentation.wni.summary",
  prepare: prepareWni,
  steps: [
    {
      title: "presentation.wni.dashboardStartTitle",
      description: "presentation.wni.dashboardStartDescription",
      route: () => "/dashboard",
      target: [WEATHER_STRIP],
    },
    {
      title: "presentation.wni.enterTitle",
      description: "presentation.wni.enterDescription",
      target: menu("/wni-weather"),
      action: "click",
      route: () => "/wni-weather",
      reveal: ['[data-testid="wni-route-lowlevel"]'],
    },
    {
      title: "presentation.wni.dateTitle",
      description: "presentation.wni.dateDescription",
      target: ['[data-testid="date-picker-trigger"]'],
      action: "select",
      option: (v) => [`[data-date="${v.date}"]`],
      resultTarget: (v) => [`[data-testid="wni-flight-row-${v.scheduleId}"]`],
    },
    {
      title: "presentation.wni.flightTitle",
      description: "presentation.wni.flightDescription",
      target: (v) => [`[data-testid="wni-flight-row-${v.scheduleId}"]`],
      action: "click",
      reveal: ['[data-testid="wni-route-lowlevel"]'],
    },
    {
      title: "presentation.wni.routeTitle",
      description: "presentation.wni.routeDescription",
      target: ['[data-testid="wni-route-lowlevel"]'],
    },
    {
      title: "presentation.wni.sectionTitle",
      description: "presentation.wni.sectionDescription",
      target: ['[data-testid="wni-vertical-section"]'],
    },
    {
      title: "presentation.wni.headwindTitle",
      description: "presentation.wni.headwindDescription",
      target: ['[data-testid="wni-section-mode-headwind"]'],
      action: "click",
      reveal: ['[data-testid="wni-vertical-section"]'],
    },
    {
      title: "presentation.wni.tempTitle",
      description: "presentation.wni.tempDescription",
      target: ['[data-testid="wni-section-mode-temp"]'],
      action: "click",
      reveal: ['[data-testid="wni-vertical-section"]'],
    },
    {
      title: "presentation.wni.heliportTitle",
      description: "presentation.wni.heliportDescription",
      target: ['[data-testid="wni-heliport-toggle-arrival"]'],
      action: "click",
      reveal: ['[data-testid="wni-heliport-lowlevel"]'],
      hold: 10000,
    },
    {
      title: "presentation.wni.radarTitle",
      description: "presentation.wni.radarDescription",
      target: ['[data-testid="wni-radar"]'],
      hold: 5000,
    },
    {
      title: "presentation.wni.statusTitle",
      description: "presentation.wni.statusDescription",
      target: ['[data-testid="wni-status"]'],
    },
    {
      title: "presentation.wni.dashboardEndTitle",
      description: "presentation.wni.dashboardEndDescription",
      target: menu("/dashboard"),
      action: "click",
      route: () => "/dashboard",
      reveal: [WEATHER_STRIP],
    },
  ],
};

/**
 * 주제 목록에 나오는 순서 = 업무 흐름. 주요 내용만 둔다(docs/16 §8).
 * 겹치는 주제는 두지 않는다 — 비행계획서 생성은 운항 스케줄 시나리오 안에 있다.
 */
export const PRESENTATION_SCENARIOS: PresentationScenario[] = [charter, flightplan, weather, wni];

export function findScenario(id: string | null): PresentationScenario | null {
  return PRESENTATION_SCENARIOS.find((s) => s.id === id) ?? null;
}
