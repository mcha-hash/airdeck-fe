// 운항승무원 자격유지(Currency/Recency) — FE 임시 계약 + 상태 파생.
//
// 법적 3요건: ①최근비행경험(90일 내 이착륙 3회) ②야간비행(90일 내 야간 이착륙 1회)
//             ③계기비행(180일 내 계기 6시간 AND 계기접근 6회).
// 야간·계기는 과거 일출/일몰·IFR 실적이 필요해 FE 가 계산할 수 없고 BE 가 산출한다.
//
// BE 엔드포인트(/crew-members/{employeeNo}/currency, /crew-members/currency-summary)와
// 응답 타입은 아직 swagger 미반영(docs/crew-currency-be-fields.md). BE 머지 후
// `npm run gen:api` 로 생성되는 타입으로 아래 인터페이스를 교체한다(임시 상수/타입 도입 패턴).

import type { Msg } from "@/lib/i18n";
import type { components } from "@/types/api";
import type { Schedule } from "@/services/schedule";

/** currentUntil 이 N일 이내로 임박하면 WARNING. 규정 변경 대비 FE 상수(문서 초안 15일). */
export const CURRENCY_WARN_DAYS = 15;

/** 모든 요건 공통 — 충족 여부 + 자격유지 마지막 날(미충족이면 null). */
export interface CurrencyRequirement {
  windowDays: number;
  /** count >= required (또는 계기는 hours·approaches 동시 충족) */
  met: boolean;
  /** 신규 비행이 없을 때 자격유지가 유지되는 마지막 날. 미충족이면 null. */
  currentUntil: string | null;
  /** 가장 최근 실적 일자 (없으면 null) */
  lastDate?: string | null;
}

/** 이착륙 카운트형 요건(①최근비행·②야간비행). */
export interface CountCurrencyRequirement extends CurrencyRequirement {
  /** 이륙·착륙에 각각 적용되는 요구 횟수 */
  required: number;
  /** 창 내 이륙 횟수 — 본인이 수행한 것만(수행자 미기재편은 1회 산입) */
  takeoffs: number;
  /** 창 내 착륙 횟수 — 동일 규칙 */
  landings: number;
  /** 충족을 좌우하는 값 = min(takeoffs, landings). BE 의 met 판정과 같은 기준. */
  count: number;
}

/** 계기비행 요건(③) — 시간·접근 2조건. */
export interface InstrumentCurrencyRequirement extends CurrencyRequirement {
  requiredHours: number;
  requiredApproaches: number;
  hours: number;
  approaches: number;
}

/** 엔드포인트 ① 상세 응답. */
export interface CrewCurrencyResponse {
  employeeNo: string;
  /** 계산 기준일(보통 today, Asia/Seoul) */
  asOf: string;
  recentFlight: CountCurrencyRequirement;
  nightFlight: CountCurrencyRequirement;
  instrument: InstrumentCurrencyRequirement;
}

/** 엔드포인트 ② 요약 — 요건별 { met, currentUntil } 만(경량). */
export interface CrewCurrencySummaryRequirement {
  met: boolean;
  currentUntil: string | null;
}

export interface CrewCurrencySummaryItem {
  employeeNo: string;
  crewName: string;
  recentFlight: CrewCurrencySummaryRequirement;
  nightFlight: CrewCurrencySummaryRequirement;
  instrument: CrewCurrencySummaryRequirement;
}

/**
 * BE 응답(swagger `CrewCurrencyResponse`) → FE 표시 계약 매핑.
 * 이착륙형(①②)은 BE 가 이륙·착륙을 따로 내려주고 met 도 "이륙 ≥ required AND 착륙 ≥ required"
 * 이므로, 표시 카운트는 둘 중 작은 값을 쓴다 — 큰 쪽만 보이면 met=false 인데 숫자는 충족으로 읽힌다.
 * 참고: instrument 는 `windowMonths`(개월) 단위라 windowDays 로 근사(표시엔 미사용).
 */
export function fromApiCrewCurrency(
  api: components["schemas"]["CrewCurrencyResponse"],
): CrewCurrencyResponse {
  const recent = api.recentExperience ?? {};
  const night = api.nightExperience ?? {};
  const inst = api.instrumentExperience ?? {};
  const recentTakeoffs = recent.actualTakeoffs ?? 0;
  const recentLandings = recent.actualLandings ?? 0;
  const nightTakeoffs = night.actualTakeoffs ?? 0;
  const nightLandings = night.actualLandings ?? 0;
  return {
    employeeNo: api.employeeNo ?? "",
    asOf: api.asOfDate ?? "",
    recentFlight: {
      windowDays: recent.windowDays ?? 90,
      met: recent.current ?? false,
      currentUntil: recent.currentUntil ?? null,
      lastDate: recent.lastFlightDate ?? null,
      required: recent.requiredLandings ?? 0,
      takeoffs: recentTakeoffs,
      landings: recentLandings,
      count: Math.min(recentTakeoffs, recentLandings),
    },
    nightFlight: {
      windowDays: night.windowDays ?? 90,
      met: night.current ?? false,
      currentUntil: night.currentUntil ?? null,
      lastDate: night.lastFlightDate ?? null,
      required: night.requiredLandings ?? 0,
      takeoffs: nightTakeoffs,
      landings: nightLandings,
      count: Math.min(nightTakeoffs, nightLandings),
    },
    instrument: {
      windowDays: (inst.windowMonths ?? 6) * 30,
      met: inst.current ?? false,
      currentUntil: inst.currentUntil ?? null,
      requiredHours: inst.requiredHours ?? 0,
      requiredApproaches: inst.requiredApproaches ?? 0,
      hours: inst.actualHours ?? 0,
      approaches: inst.actualApproaches ?? 0,
    },
  };
}

// ── 이착륙 이력 — 카운트의 근거가 된 운항 목록 ────────────────────────────────

/** 창 내 운항 1건 — 자격유지 카운트에 얼마가 산입됐는지. */
export interface RecencyEvent {
  id: string;
  /** 운항일 (YYYY-MM-DD) */
  date: string;
  scheduleNo: string;
  /** "GMP/CJU" — 한쪽만 있으면 그 값, 둘 다 없으면 "-" */
  route: string;
  /** 본인에게 산입된 이륙 횟수 (0 이면 타인이 수행) */
  takeoffs: number;
  landings: number;
  /** 수행자 미기재라 레거시 규칙(탑승 전원 1회)으로 산입된 건 */
  assumed: boolean;
  /** 원본 스케줄 UUID(`s.id`) — 폴백 없음. 없으면 해당 운항으로 이동 불가. */
  scheduleId?: string;
}

/**
 * 본인에게 산입할 이륙(또는 착륙) 횟수 — BE 산정과 동일 규칙.
 * 수행자 미기재편은 1회(레거시), 기재편은 본인이 수행했을 때만.
 */
export function performedCount(
  by: string | null | undefined,
  count: number | null | undefined,
  employeeNo: string,
): number {
  if (!by) return 1;
  return by === employeeNo ? (count ?? 1) : 0;
}

/**
 * 창(기본 90일) 내 이착륙 이력 — 카운트가 어디서 나왔는지 보여주는 근거 목록.
 * BE currency 응답은 집계값과 lastFlightDate 만 주므로 스케줄에서 같은 규칙으로 재구성한다.
 * 산입 0건(타인이 이착륙을 모두 수행)인 운항도 남긴다 — 카운트가 낮은 이유를 설명해준다.
 * 야간·계기 이력은 일몰 판정·flightRule 이 없어 이 함수로 만들 수 없다(BE 전용).
 */
export function buildRecencyEvents(
  schedules: Schedule[],
  employeeNo: string,
  windowDays = 90,
  asOf: Date = startOfToday(),
): RecencyEvent[] {
  if (!employeeNo) return [];
  const to = new Date(asOf);
  to.setHours(0, 0, 0, 0);
  const from = new Date(to);
  from.setDate(to.getDate() - windowDays);

  return schedules
    .filter((s) => (s.status ?? "").toUpperCase() === "FINISHED")
    .filter((s) => (s.crew ?? []).some((c) => c.crewId === employeeNo))
    .filter((s) => {
      if (!s.flightDate) return false;
      const d = new Date(`${s.flightDate}T00:00:00`);
      if (Number.isNaN(d.getTime())) return false;
      return d >= from && d <= to;
    })
    .map((s) => {
      const dep = s.departureHeliportId ?? "";
      const arr = s.arrivalHeliportId ?? "";
      return {
        id: s.id ?? s.scheduleNo ?? `${s.flightDate}-${dep}`,
        date: s.flightDate ?? "",
        scheduleNo: s.scheduleNo ?? "",
        route: dep && arr ? `${dep}/${arr}` : dep || arr || "-",
        takeoffs: performedCount(s.takeoffBy, s.takeoffCount, employeeNo),
        landings: performedCount(s.landingBy, s.landingCount, employeeNo),
        assumed: !s.takeoffBy || !s.landingBy,
        scheduleId: s.id,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export type CurrencyStatus = "VALID" | "WARNING" | "EXPIRED";

/** 자정 기준 날짜 차이(일). dateStr 없거나 파싱 불가면 null. (expiry-helpers 와 동일 규약) */
function daysUntil(dateStr: string | null | undefined, today: Date): number | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor((d.getTime() - today.getTime()) / 86_400_000);
}

/**
 * 요건 원자료(met·currentUntil) → 신호등 상태.
 * BE 는 met·count·currentUntil 원자료만 제공, 상태/임박은 FE 파생(만료 D-N 패턴과 동일).
 * - EXPIRED: 미충족(!met)
 * - WARNING: 충족이나 currentUntil 이 warnDays 이내(이미 지났으면 0 이하도 WARNING 으로 본다)
 * - VALID:   그 외
 */
export function deriveCurrencyStatus(
  req: { met: boolean; currentUntil: string | null },
  today: Date,
  warnDays: number = CURRENCY_WARN_DAYS,
): CurrencyStatus {
  if (!req.met) return "EXPIRED";
  const left = daysUntil(req.currentUntil, today);
  if (left !== null && left <= warnDays) return "WARNING";
  return "VALID";
}

/** 3요건 중 최악 상태(EXPIRED > WARNING > VALID). 카드/위젯 대표 상태에 사용. */
export function worstCurrencyStatus(statuses: CurrencyStatus[]): CurrencyStatus {
  if (statuses.includes("EXPIRED")) return "EXPIRED";
  if (statuses.includes("WARNING")) return "WARNING";
  return "VALID";
}

/** 요약 항목(요건 3종)의 대표 상태. 대시보드 정렬/버킷용. */
export function summaryWorstStatus(
  item: CrewCurrencySummaryItem,
  today: Date,
  warnDays: number = CURRENCY_WARN_DAYS,
): CurrencyStatus {
  return worstCurrencyStatus([
    deriveCurrencyStatus(item.recentFlight, today, warnDays),
    deriveCurrencyStatus(item.nightFlight, today, warnDays),
    deriveCurrencyStatus(item.instrument, today, warnDays),
  ]);
}

// ── 대시보드 위젯용 — 자격유지 주의(임박/만료) 승무원 집계 ─────────────────────

export type CurrencyReason = "recentFlight" | "nightFlight" | "instrument";

const REQUIREMENT_ORDER: readonly CurrencyReason[] = [
  "recentFlight",
  "nightFlight",
  "instrument",
];

/** 요건 짧은 라벨 — Popover 리스트용 (상세 규정은 crew-currency-section). */
export const CURRENCY_REASON_LABEL: Record<CurrencyReason, Msg> = {
  recentFlight: { key: "lib.crew-currency.recentFlight" },
  nightFlight: { key: "lib.crew-currency.nightFlight" },
  instrument: { key: "lib.crew-currency.instrument" },
};

export interface CrewCurrencyAttentionItem {
  employeeNo: string;
  crewName: string;
  /** WARNING | EXPIRED (VALID 은 제외) */
  status: Exclude<CurrencyStatus, "VALID">;
  /** 대표 요건 — EXPIRED 면 가장 먼저 깨진 요건, WARNING 이면 가장 임박한 요건 */
  reason: CurrencyReason;
  /** WARNING 이면 남은 일수, EXPIRED(미충족)면 null */
  daysLeft: number | null;
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * 요약 목록에서 자격유지 "주의(임박/만료)" 승무원만 추려 반환.
 * 승무원당 1건 — 미충족 요건이 있으면 EXPIRED(가장 먼저 깨진 요건), 없고 임박만 있으면
 * WARNING(가장 임박한 요건). 정렬: EXPIRED 먼저, 그 다음 daysLeft 오름차순.
 */
export function findCurrencyAttention(
  list: CrewCurrencySummaryItem[],
  today: Date = startOfToday(),
  warnDays: number = CURRENCY_WARN_DAYS,
): CrewCurrencyAttentionItem[] {
  const out: CrewCurrencyAttentionItem[] = [];
  for (const item of list) {
    const reqs = REQUIREMENT_ORDER.map((reason) => {
      const req = item[reason];
      return {
        reason,
        status: deriveCurrencyStatus(req, today, warnDays),
        daysLeft: req.met ? daysUntil(req.currentUntil, today) : null,
      };
    });

    const expired = reqs.find((r) => r.status === "EXPIRED");
    if (expired) {
      out.push({
        employeeNo: item.employeeNo,
        crewName: item.crewName,
        status: "EXPIRED",
        reason: expired.reason,
        daysLeft: null,
      });
      continue;
    }

    const warnings = reqs.filter((r) => r.status === "WARNING");
    if (warnings.length > 0) {
      const pick = warnings.reduce((min, r) =>
        r.daysLeft != null && (min.daysLeft == null || r.daysLeft < min.daysLeft)
          ? r
          : min,
      );
      out.push({
        employeeNo: item.employeeNo,
        crewName: item.crewName,
        status: "WARNING",
        reason: pick.reason,
        daysLeft: pick.daysLeft,
      });
    }
  }

  out.sort((a, b) => {
    if (a.status !== b.status) return a.status === "EXPIRED" ? -1 : 1;
    return (a.daysLeft ?? -1) - (b.daysLeft ?? -1);
  });
  return out;
}

/** 주의 목록 → KPI 버킷(만료/임박). */
export function bucketCurrency(items: CrewCurrencyAttentionItem[]): {
  total: number;
  expired: number;
  warning: number;
} {
  let expired = 0;
  let warning = 0;
  for (const i of items) {
    if (i.status === "EXPIRED") expired += 1;
    else warning += 1;
  }
  return { total: items.length, expired, warning };
}

// ── 야간(②)·계기(③) 이력 — 카운트의 근거가 된 운항 목록 ──────────────────────
//
// BE 산출 규칙을 그대로 재현한다(2026-08-10 실데이터 대조로 일치 확인):
//  · 계기: flightRule 이 I/Y/Z 인 완료 leg 를 접근 1회로 세고, 그 비행시간을 합산.
//          swagger InstrumentStatus "실제 계기비행 시간 (I/Y/Z leg 합)" / "실제 계기접근 횟수 (I/Y/Z leg 수)".
//          탑승 전원 산정 — 이착륙 수행자와 무관하다.
//  · 야간: 이착륙 시각이 그 지점·그 날짜의 일출 전이거나 일몰 후이면 야간.
//          횟수 귀속은 ①과 같은 수행자 기준(performedCount).

/** BE 가 계기접근으로 세는 flightRule 값. */
export const INSTRUMENT_FLIGHT_RULES = ["I", "Y", "Z"] as const;

/** 계기 창 내 운항 1건. */
export interface InstrumentEvent {
  id: string;
  date: string;
  scheduleNo: string;
  route: string;
  /** I / Y / Z */
  flightRule: string;
  /** 그 leg 의 비행시간(분). 미기재면 0. */
  minutes: number;
  /** 원본 스케줄 UUID(`s.id`) — 폴백 없음. 없으면 해당 운항으로 이동 불가. */
  scheduleId?: string;
}

/** 야간 판정 대상 운항 1건 — 야간 여부는 일출/일몰을 받아온 뒤 결정한다. */
export interface NightCandidate {
  id: string;
  date: string;
  scheduleNo: string;
  route: string;
  /** "HH:mm" — 없으면 빈 문자열 */
  atd: string;
  ata: string;
  departureHeliportId: string;
  arrivalHeliportId: string;
  /** 본인에게 산입될 이륙·착륙 횟수 (야간으로 판정된 경우에만 실제 산입) */
  takeoffs: number;
  landings: number;
  assumed: boolean;
  /** 원본 스케줄 UUID(`s.id`) — 폴백 없음. 없으면 해당 운항으로 이동 불가. */
  scheduleId?: string;
}

/** 창 시작일 계산 — asOf 에서 days 만큼 뺀 날 0시. */
function windowStart(asOf: Date, days: number): Date {
  const from = new Date(asOf);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - days);
  return from;
}

/** 본인이 탑승한 완료 운항만, 창 안으로 좁힌다. */
function crewFinishedInWindow(
  schedules: Schedule[],
  employeeNo: string,
  from: Date,
  to: Date,
): Schedule[] {
  return schedules
    .filter((s) => (s.status ?? "").toUpperCase() === "FINISHED")
    .filter((s) => (s.crew ?? []).some((c) => c.crewId === employeeNo))
    .filter((s) => {
      if (!s.flightDate) return false;
      const d = new Date(`${s.flightDate}T00:00:00`);
      if (Number.isNaN(d.getTime())) return false;
      return d >= from && d <= to;
    });
}

function routeOf(s: Schedule): string {
  const dep = s.departureHeliportId ?? "";
  const arr = s.arrivalHeliportId ?? "";
  return dep && arr ? `${dep}/${arr}` : dep || arr || "-";
}

/** BE LocalTime("HH:mm:ss")을 "HH:mm" 으로. 없으면 빈 문자열. */
function hhmm(v: string | undefined): string {
  return v ? v.slice(0, 5) : "";
}

/**
 * 계기비행(③) 카운트의 근거 목록. 창은 개월 단위(BE windowMonths, 기본 6).
 * 시간 합계는 표시용으로만 쓰고 충족 판정은 BE 값을 따른다 — BE 가 소수 1자리로 반올림해
 * 분 단위 재계산과 미세하게 어긋날 수 있다(실측: 15분 → FE 0.25h vs BE 0.3h).
 */
export function buildInstrumentEvents(
  schedules: Schedule[],
  employeeNo: string,
  windowMonths = 6,
  asOf: Date = startOfToday(),
): InstrumentEvent[] {
  if (!employeeNo) return [];
  const to = new Date(asOf);
  to.setHours(0, 0, 0, 0);
  const from = new Date(to);
  from.setMonth(from.getMonth() - windowMonths);

  return crewFinishedInWindow(schedules, employeeNo, from, to)
    .filter((s) =>
      (INSTRUMENT_FLIGHT_RULES as readonly string[]).includes(
        (s.flightRule ?? "").toUpperCase(),
      ),
    )
    .map((s) => ({
      id: s.id ?? s.scheduleNo ?? `${s.flightDate}-${routeOf(s)}`,
      date: s.flightDate ?? "",
      scheduleNo: s.scheduleNo ?? "",
      route: routeOf(s),
      flightRule: (s.flightRule ?? "").toUpperCase(),
      minutes: s.flightTimeMinutes ?? 0,
      scheduleId: s.id,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * 야간비행(②) 판정 후보 — 창 내 완료 운항 전부. 이착륙 시각·지점을 함께 넘겨
 * 호출부가 일출/일몰을 조회한 뒤 야간 여부를 확정한다.
 */
export function buildNightCandidates(
  schedules: Schedule[],
  employeeNo: string,
  windowDays = 90,
  asOf: Date = startOfToday(),
): NightCandidate[] {
  if (!employeeNo) return [];
  const to = new Date(asOf);
  to.setHours(0, 0, 0, 0);
  const from = windowStart(to, windowDays);

  return crewFinishedInWindow(schedules, employeeNo, from, to)
    .map((s) => ({
      id: s.id ?? s.scheduleNo ?? `${s.flightDate}-${routeOf(s)}`,
      date: s.flightDate ?? "",
      scheduleNo: s.scheduleNo ?? "",
      route: routeOf(s),
      atd: hhmm(s.atd),
      ata: hhmm(s.ata),
      departureHeliportId: s.departureHeliportId ?? "",
      arrivalHeliportId: s.arrivalHeliportId ?? "",
      takeoffs: performedCount(s.takeoffBy, s.takeoffCount, employeeNo),
      landings: performedCount(s.landingBy, s.landingCount, employeeNo),
      assumed: !s.takeoffBy || !s.landingBy,
      scheduleId: s.id,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * 시각이 야간인가 — 일출 전이거나 일몰 후. 시각이나 일출/일몰을 모르면 null(판정 불가).
 * "HH:mm" 문자열 비교로 충분하다(둘 다 같은 로컬 타임존, 제로패딩 고정폭).
 */
export function isNightTime(
  time: string,
  sun: { sunrise: string | null; sunset: string | null } | undefined,
): boolean | null {
  if (!time || !sun?.sunrise || !sun?.sunset) return null;
  return time < sun.sunrise || time > sun.sunset;
}

/**
 * 야간 이착륙 산입 — **야간 AND 본인 수행** 둘 다 만족해야 센다.
 * 야간이어도 타인이 수행했으면 0 이다(BE 도 같은 조합으로 센다 — 야간 실적 보유
 * 승무원 10명 전수 대조로 확인, 2026-08-10). 일출/일몰을 모르면 unknown.
 */
export function nightContribution(
  candidate: Pick<NightCandidate, "atd" | "ata" | "takeoffs" | "landings">,
  sunAtDeparture: { sunrise: string | null; sunset: string | null } | undefined,
  sunAtArrival: { sunrise: string | null; sunset: string | null } | undefined,
): { takeoffs: number; landings: number; unknown: boolean } {
  const nightTakeoff = isNightTime(candidate.atd, sunAtDeparture);
  const nightLanding = isNightTime(candidate.ata, sunAtArrival);
  return {
    takeoffs: nightTakeoff === true ? candidate.takeoffs : 0,
    landings: nightLanding === true ? candidate.landings : 0,
    unknown: nightTakeoff === null || nightLanding === null,
  };
}
