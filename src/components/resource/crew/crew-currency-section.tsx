"use client";

import { ChevronRight, Info } from "lucide-react";
import { useLanguage } from "@/components/layout/language-provider";
import { StatusBadge } from "@/components/common/status-badge";
import { CURRENCY_STATUS } from "@/lib/status";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  deriveCurrencyStatus,
  type CrewCurrencyResponse,
  type CurrencyStatus,
  type RecencyEvent,
} from "@/lib/crew-currency";
import {
  NightHistoryList,
  InstrumentHistoryList,
} from "@/components/resource/crew/crew-currency-history";

// 운항승무원 자격유지(Currency) — 법적 3요건 신호등 + 충족 카운트 + D-N.
// 순수 표시 컴포넌트: data 가 있으면 렌더, 없으면 로딩/빈 상태.
// 데이터 소스: GET /crew-members/{id}/currency (useCrewCurrency → fromApiCrewCurrency 매핑).
// 이착륙형(최근비행·야간)의 카운트는 이륙·착륙 중 작은 값 — 충족 판정과 같은 기준이다.
// 내역(이륙 N · 착륙 M)은 카드에 보조 줄로 함께 노출한다. 계기비행은 이 줄이 없어
// 줄 수가 다르므로 배지 행을 mt-auto 로 카드 하단에 고정해 3열 높이를 맞춘다.

type LangMap = { ko: string; en: string };

interface CrewCurrencySectionProps {
  /** GET /crew-members/{id}/currency 응답을 표시 계약으로 매핑한 값. 미조회면 undefined. */
  data?: CrewCurrencyResponse;
  loading?: boolean;
  /**
   * 최근비행경험 카운트의 근거가 된 운항 목록 (buildRecencyEvents). 주면 카드 클릭 시
   * Popover 로 펼쳐진다. 스케줄을 조회하지 않는 화면은 생략 — 카드는 그대로 비대화형.
   */
  events?: RecencyEvent[];
  /**
   * 주면 야간·계기 카드도 클릭 시 근거 목록 Popover 가 열린다. 두 목록은 창 길이가
   * 서로 다르고(90일 / 6개월) 야간은 일출·일몰 조회까지 필요해, 팝오버가 열릴 때
   * 자체적으로 조회한다(CrewCurrencyHistory). 미지정이면 종전대로 비대화형.
   */
  employeeNo?: string;
}

/** 자정 기준 D-N. currentUntil 없거나 파싱 불가면 null. */
function daysLeft(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((d.getTime() - today.getTime()) / 86_400_000);
}

/** 계기 시간 표기 — 정수면 "6h", 소수면 "6.5h". */
function fmtHours(h: number): string {
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

interface RequirementView {
  key: "recentFlight" | "nightFlight" | "instrument";
  label: LangMap;
  /** 규정 설명 (툴팁) */
  rule: LangMap;
  /** 충족 카운트 표기 (data 있을 때) */
  count: (d: CrewCurrencyResponse) => string;
  /** 카운트 아래 보조 줄 — 이륙·착륙 내역. 없으면 미표시(계기비행) */
  detail?: (d: CrewCurrencyResponse) => LangMap;
  status: (d: CrewCurrencyResponse, today: Date) => CurrencyStatus;
  until: (d: CrewCurrencyResponse) => string | null;
}

const REQUIREMENTS: RequirementView[] = [
  {
    key: "recentFlight",
    label: { ko: "최근비행경험", en: "Recent Flight" },
    rule: { ko: "90일 내 이착륙 3회 이상", en: "≥3 takeoffs/landings in 90 days" },
    count: (d) => `${d.recentFlight.count} / ${d.recentFlight.required}`,
    detail: (d) => ({
      ko: `이륙 ${d.recentFlight.takeoffs} · 착륙 ${d.recentFlight.landings}`,
      en: `T/O ${d.recentFlight.takeoffs} · LDG ${d.recentFlight.landings}`,
    }),
    status: (d, today) => deriveCurrencyStatus(d.recentFlight, today),
    until: (d) => d.recentFlight.currentUntil,
  },
  {
    key: "nightFlight",
    label: { ko: "야간비행", en: "Night Flight" },
    rule: { ko: "90일 내 야간 이착륙 1회 이상", en: "≥1 night takeoff/landing in 90 days" },
    count: (d) => `${d.nightFlight.count} / ${d.nightFlight.required}`,
    // 카드 라벨이 이미 "야간비행" 이라 여기서 야간을 반복하지 않는다(폭 절약)
    detail: (d) => ({
      ko: `이륙 ${d.nightFlight.takeoffs} · 착륙 ${d.nightFlight.landings}`,
      en: `T/O ${d.nightFlight.takeoffs} · LDG ${d.nightFlight.landings}`,
    }),
    status: (d, today) => deriveCurrencyStatus(d.nightFlight, today),
    until: (d) => d.nightFlight.currentUntil,
  },
  {
    key: "instrument",
    label: { ko: "계기비행", en: "Instrument" },
    rule: {
      ko: "180일 내 계기 6시간 + 계기접근 6회 이상",
      en: "≥6h instrument + ≥6 approaches in 180 days",
    },
    // 헤드라인은 시간, 접근 횟수는 보조 줄로 — 다른 두 카드와 줄 구성을 맞춘다
    // (보조 줄이 근거 목록 chevron 자리이기도 하다).
    count: (d) => fmtHours(d.instrument.hours),
    detail: (d) => ({
      ko: `접근 ${d.instrument.approaches}/${d.instrument.requiredApproaches}`,
      en: `Appr ${d.instrument.approaches}/${d.instrument.requiredApproaches}`,
    }),
    status: (d, today) => deriveCurrencyStatus(d.instrument, today),
    until: (d) => d.instrument.currentUntil,
  },
];

/** 카드 공통 클래스 — 배지 행을 mt-auto 로 하단 고정하려면 flex + gap(space-y 는 특이도로 덮음). */
const CARD_CLASS =
  "rounded-md border p-2 bg-muted/30 flex flex-col gap-1.5";

/**
 * 근거 목록 행 클릭 시 새 탭에서 해당 운항 스케줄로 이동한다(Popover 는 열린 채 유지).
 * 호스트 화면 중 하나가 Dialog 내부라 같은 탭 이동은 컨텍스트를 잃는다
 * (crew-schedule-detail-panel.tsx 의 스케줄 탭과 동일한 이유로 새 탭을 쓴다).
 */
function openScheduleTab(scheduleId: string, date: string): void {
  window.open(
    `/schedule?id=${encodeURIComponent(scheduleId)}${
      date ? `&date=${encodeURIComponent(date)}` : ""
    }`,
    "_blank",
    "noopener,noreferrer",
  );
}

/** 산입 표기 — "이·착", "착", 미산입은 "—". 횟수가 2 이상이면 숫자 병기. */
function contributionLabel(e: RecencyEvent, ko: boolean): string {
  const parts: string[] = [];
  if (e.takeoffs > 0) {
    parts.push((ko ? "이" : "T/O") + (e.takeoffs > 1 ? `${e.takeoffs}` : ""));
  }
  if (e.landings > 0) {
    parts.push((ko ? "착" : "LDG") + (e.landings > 1 ? `${e.landings}` : ""));
  }
  return parts.length > 0 ? parts.join("·") : "—";
}

/** 최근비행경험 카운트의 근거 목록 — Popover 본문. */
function RecencyHistoryList({
  events,
  windowDays,
  takeoffs,
  landings,
}: {
  events: RecencyEvent[];
  windowDays: number;
  takeoffs: number;
  landings: number;
}) {
  const { t, lang } = useLanguage();
  const ko = lang === "ko";
  return (
    <div className="max-h-72 overflow-y-auto">
      <div className="sticky top-0 z-10 bg-popover border-b px-3 py-2">
        <p className="text-xs font-semibold">
          {t({
            ko: `최근 ${windowDays}일 이착륙`,
            en: `Takeoffs/landings, last ${windowDays} days`,
          })}
        </p>
        <p className="text-xs text-muted-foreground font-mono">
          {ko
            ? `이륙 ${takeoffs} · 착륙 ${landings}`
            : `T/O ${takeoffs} · LDG ${landings}`}
        </p>
      </div>

      {events.length === 0 ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">
          {t({
            ko: "창 내 완료된 운항이 없습니다.",
            en: "No completed flights in the window.",
          })}
        </p>
      ) : (
        <ul className="divide-y">
          {events.map((e) => {
            const scheduleId = e.scheduleId;
            const rowContent = (
              <>
                <span className="font-mono text-muted-foreground shrink-0">
                  {e.date.slice(5)}
                </span>
                <span className="font-mono shrink-0">{e.scheduleNo || "-"}</span>
                <span className="font-mono text-muted-foreground truncate">
                  {e.route}
                </span>
                <span className="ml-auto shrink-0 flex items-center gap-1">
                  {e.assumed && (
                    <span className="text-xs text-muted-foreground">
                      {t({ ko: "미기재", en: "unrecorded" })}
                    </span>
                  )}
                  <span
                    className={
                      e.takeoffs > 0 || e.landings > 0
                        ? "font-mono font-medium"
                        : "font-mono text-muted-foreground"
                    }
                  >
                    {contributionLabel(e, ko)}
                  </span>
                </span>
              </>
            );
            return (
              <li key={e.id}>
                {scheduleId ? (
                  <button
                    type="button"
                    onClick={() => openScheduleTab(scheduleId, e.date)}
                    aria-label={t({
                      ko: `${e.date} ${e.scheduleNo || "-"} 운항 상세로 이동`,
                      en: `Open flight detail for ${e.scheduleNo || e.date}`,
                    })}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-xs text-left hover:bg-muted/60 transition-colors"
                  >
                    {rowContent}
                  </button>
                ) : (
                  <div className="px-3 py-1.5 flex items-center gap-2 text-xs">
                    {rowContent}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CrewCurrencySection({
  data,
  loading,
  events,
  employeeNo,
}: CrewCurrencySectionProps) {
  const { t } = useLanguage();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 야간·계기 근거 목록의 Popover 본문. 카드마다 창 길이·조회 대상이 달라 분기한다.
  const historyContent = (key: RequirementView["key"]) => {
    if (!data || !employeeNo) return null;
    if (key === "nightFlight") {
      return (
        <NightHistoryList
          employeeNo={employeeNo}
          windowDays={data.nightFlight.windowDays}
          takeoffs={data.nightFlight.takeoffs}
          landings={data.nightFlight.landings}
        />
      );
    }
    return (
      <InstrumentHistoryList
        employeeNo={employeeNo}
        windowMonths={Math.round(data.instrument.windowDays / 30)}
        hours={data.instrument.hours}
        approaches={data.instrument.approaches}
      />
    );
  };

  return (
    <div className="rounded-lg border p-3 space-y-3 bg-card">
      <div className="flex items-center gap-1.5">
        <h3 className="text-sm font-semibold">
          {t({ ko: "자격유지", en: "Currency" })}
        </h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="text-muted-foreground/70 hover:text-muted-foreground"
              aria-label={t({ ko: "자격유지 안내", en: "Currency info" })}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" hideArrow className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md">
            <p className="text-xs leading-relaxed">
              {t({
                ko: "법정 최근비행경험·야간·계기 자격유지 현황. 야간·계기는 일출/일몰·계기실적이 필요해 서버가 산출합니다.",
                en: "Legal recency for recent-flight, night, and instrument currency. Night/instrument are computed server-side.",
              })}
            </p>
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {REQUIREMENTS.map((r) => {
          const status = data ? r.status(data, today) : undefined;
          const left = data ? daysLeft(r.until(data)) : null;
          // 최근비행경험은 부모가 넘긴 events, 야간·계기는 employeeNo 로 자체 조회한다.
          const interactive =
            !!data &&
            (r.key === "recentFlight" ? !!events : !!employeeNo);

          const body = (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <p className="text-xs font-medium text-muted-foreground cursor-help underline decoration-dotted decoration-muted-foreground/40 underline-offset-2">
                    {t(r.label)}
                  </p>
                </TooltipTrigger>
                <TooltipContent side="bottom" hideArrow className="bg-popover text-popover-foreground border border-border shadow-md">
                  <p className="text-xs">{t(r.rule)}</p>
                </TooltipContent>
              </Tooltip>

              {data ? (
                <>
                  <p className="text-sm font-semibold font-mono">
                    {r.count(data)}
                  </p>
                  {r.detail && (
                    <p className="text-xs text-muted-foreground font-mono leading-tight flex items-center gap-0.5">
                      <span className="truncate">{t(r.detail(data))}</span>
                      {interactive && (
                        <ChevronRight className="h-3 w-3 shrink-0" />
                      )}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-1">
                    {status && (
                      <StatusBadge
                        config={CURRENCY_STATUS}
                        value={status}
                        className="px-1.5 py-0"
                      />
                    )}
                    {status !== "EXPIRED" && left != null && left >= 0 && (
                      <span className="text-xs text-muted-foreground font-mono">
                        D-{left}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm font-semibold font-mono text-muted-foreground">
                  {loading ? "…" : "—"}
                </p>
              )}
            </>
          );

          if (interactive && data) {
            return (
              <Popover key={r.key}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={`${CARD_CLASS} text-left hover:bg-muted/60 transition-colors`}
                    aria-label={t({
                      ko: `${t(r.label)} 이력 보기`,
                      en: `View ${t(r.label)} history`,
                    })}
                  >
                    {body}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 p-0">
                  {r.key === "recentFlight" && events ? (
                    <RecencyHistoryList
                      events={events}
                      windowDays={data.recentFlight.windowDays}
                      takeoffs={data.recentFlight.takeoffs}
                      landings={data.recentFlight.landings}
                    />
                  ) : (
                    historyContent(r.key)
                  )}
                </PopoverContent>
              </Popover>
            );
          }

          return (
            <div key={r.key} className={CARD_CLASS}>
              {body}
            </div>
          );
        })}
      </div>

      {!data && !loading && (
        <p className="text-xs text-muted-foreground">
          {t({
            ko: "BE 연동 대기 — 자격유지 산출 엔드포인트 반영 후 표시됩니다.",
            en: "Awaiting backend — shown once the currency endpoint is available.",
          })}
        </p>
      )}
    </div>
  );
}
