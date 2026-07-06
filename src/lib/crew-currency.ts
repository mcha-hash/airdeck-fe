// 운항승무원 자격유지(Currency/Recency) — FE 임시 계약 + 상태 파생.
//
// 법적 3요건: ①최근비행경험(90일 내 이착륙 3회) ②야간비행(90일 내 야간 이착륙 1회)
//             ③계기비행(180일 내 계기 6시간 AND 계기접근 6회).
// 야간·계기는 과거 일출/일몰·IFR 실적이 필요해 FE 가 계산할 수 없고 BE 가 산출한다.
//
// BE 엔드포인트(/crew-members/{employeeNo}/currency, /crew-members/currency-summary)와
// 응답 타입은 아직 swagger 미반영(docs/crew-currency-be-fields.md). BE 머지 후
// `npm run gen:api` 로 생성되는 타입으로 아래 인터페이스를 교체한다(임시 상수/타입 도입 패턴).

import type { components } from "@/types/api";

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
  required: number;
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
 * BE 는 요건별 met(`current`)·카운트·`lastFlightDate` 만 제공하고 만료일은 없다
 * → `currentUntil=null` 로 두면 상태가 VALID/EXPIRED 2단계로 degrade 된다
 *   (WARNING/D-N 은 BE 가 만료일을 내려주면 기존 로직이 자동 활성).
 * 참고: instrument 는 `windowMonths`(개월) 단위라 windowDays 로 근사(표시엔 미사용).
 */
export function fromApiCrewCurrency(
  api: components["schemas"]["CrewCurrencyResponse"],
): CrewCurrencyResponse {
  const recent = api.recentExperience ?? {};
  const night = api.nightExperience ?? {};
  const inst = api.instrumentExperience ?? {};
  return {
    employeeNo: api.employeeNo ?? "",
    asOf: api.asOfDate ?? "",
    recentFlight: {
      windowDays: recent.windowDays ?? 90,
      met: recent.current ?? false,
      currentUntil: null,
      lastDate: recent.lastFlightDate ?? null,
      required: recent.requiredLandings ?? 0,
      count: recent.actualLandings ?? 0,
    },
    nightFlight: {
      windowDays: night.windowDays ?? 90,
      met: night.current ?? false,
      currentUntil: null,
      lastDate: night.lastFlightDate ?? null,
      required: night.requiredLandings ?? 0,
      count: night.actualLandings ?? 0,
    },
    instrument: {
      windowDays: (inst.windowMonths ?? 6) * 30,
      met: inst.current ?? false,
      currentUntil: null,
      requiredHours: inst.requiredHours ?? 0,
      requiredApproaches: inst.requiredApproaches ?? 0,
      hours: inst.actualHours ?? 0,
      approaches: inst.actualApproaches ?? 0,
    },
  };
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
export const CURRENCY_REASON_LABEL: Record<CurrencyReason, { ko: string; en: string }> = {
  recentFlight: { ko: "최근비행", en: "Recent" },
  nightFlight: { ko: "야간", en: "Night" },
  instrument: { ko: "계기", en: "Instrument" },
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
