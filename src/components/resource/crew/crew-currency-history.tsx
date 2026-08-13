"use client";

import * as React from "react";
import { useLanguage } from "@/components/layout/language-provider";
import { useScheduleList } from "@/services/schedule";
import { useHeliportList } from "@/services/heliport";
import { useSunTimesBatch, type SunPoint } from "@/services/weather";
import { todayInTz } from "@/lib/tz";
import {
  buildInstrumentEvents,
  buildNightCandidates,
  isNightTime,
  nightContribution,
} from "@/lib/crew-currency";
import { L } from "@/lib/i18n/common";

// 자격유지 야간(②)·계기(③) 카운트의 근거 목록. 팝오버가 열릴 때만 마운트되므로
// 조회도 그 시점에 시작된다(카드 렌더만으로는 요청이 나가지 않는다).

/** "YYYY-MM-DD" 에서 days 만큼 뺀 날. UTC 자정 기준이라 로컬 오프셋 영향 없음. */
function daysBefore(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" 에서 months 만큼 뺀 날. */
function monthsBefore(ymd: string, months: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

function ListShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="max-h-72 overflow-y-auto">
      <div className="sticky top-0 z-10 bg-popover border-b px-3 py-2">
        <p className="text-xs font-semibold">{title}</p>
        <p className="text-xs text-muted-foreground font-mono">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function Message({ text }: { text: string }) {
  return <p className="px-3 py-4 text-xs text-muted-foreground">{text}</p>;
}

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

// ── 야간비행(②) ──────────────────────────────────────────────────────────────

export function NightHistoryList({
  employeeNo,
  windowDays,
  takeoffs,
  landings,
}: {
  employeeNo: string;
  windowDays: number;
  takeoffs: number;
  landings: number;
}) {
  const { t, lang } = useLanguage();
  const ko = lang === "ko";

  const end = todayInTz();
  const schedulesQuery = useScheduleList({
    startDate: daysBefore(end, windowDays),
    endDate: end,
  });
  const heliportsQuery = useHeliportList({});

  const candidates = buildNightCandidates(
    schedulesQuery.data ?? [],
    employeeNo,
    windowDays,
  );

  // 헬리포트 좌표 — 일출·일몰은 지점마다 다르므로 출발지/도착지를 각각 쓴다.
  const coordByCode = new Map<string, { lat: number; lon: number }>();
  for (const h of heliportsQuery.data ?? []) {
    if (h.heliportCode && h.latitude != null && h.longitude != null) {
      coordByCode.set(h.heliportCode, { lat: h.latitude, lon: h.longitude });
    }
  }

  const sunKeyOf = (code: string, date: string): string | null => {
    const c = coordByCode.get(code);
    return c && date ? `${c.lat},${c.lon},${date}` : null;
  };

  // (좌표, 날짜) 중복 제거 — 같은 날 같은 헬리포트를 여러 leg 가 쓰면 1회만 조회한다.
  const pointMap = new Map<string, SunPoint>();
  for (const c of candidates) {
    for (const code of [c.departureHeliportId, c.arrivalHeliportId]) {
      const coord = coordByCode.get(code);
      const key = sunKeyOf(code, c.date);
      if (coord && key && !pointMap.has(key)) {
        pointMap.set(key, { key, lat: coord.lat, lon: coord.lon, date: c.date });
      }
    }
  }
  const points = [...pointMap.values()];

  const sunQuery = useSunTimesBatch(points, {
    enabled: !schedulesQuery.isPending && !heliportsQuery.isPending,
  });
  const sun = sunQuery.data ?? {};

  // 창 내 완료 운항 전부를 야간 판정한 뒤, 야간에 해당하는 건만 목록에 남긴다.
  // (판정에는 전 후보의 일출·일몰이 필요하므로 조회 대상은 줄지 않는다.)
  const rows = candidates
    .map((c) => {
      const depKey = sunKeyOf(c.departureHeliportId, c.date);
      const arrKey = sunKeyOf(c.arrivalHeliportId, c.date);
      const sunDep = depKey ? sun[depKey] : undefined;
      const sunArr = arrKey ? sun[arrKey] : undefined;
      const contrib = nightContribution(c, sunDep, sunArr);
      const isNightLeg =
        isNightTime(c.atd, sunDep) === true ||
        isNightTime(c.ata, sunArr) === true;
      return {
        ...c,
        countedTakeoffs: contrib.takeoffs,
        countedLandings: contrib.landings,
        counted: contrib.takeoffs + contrib.landings,
        isNightLeg,
        /** 야간 운항이긴 한데 본인 산입이 0 — 카운트가 낮은 이유를 설명해준다. */
        nightButNotMine:
          !contrib.unknown && isNightLeg && contrib.takeoffs + contrib.landings === 0,
        unknown: contrib.unknown,
      };
    })
    // 주간 운항은 제외. 판정 불가(unknown)는 야간일 수 있어 남긴다.
    .filter((r) => r.isNightLeg || r.unknown);

  // 조회할 지점이 없으면(후보 0건·좌표 없음) sunQuery 는 enabled:false 라 isPending 이 계속 true 다.
  // 그대로 쓰면 빈 목록에서도 "일출·일몰 조회 중..." 이 사라지지 않는다.
  const loading =
    schedulesQuery.isPending ||
    heliportsQuery.isPending ||
    (points.length > 0 && sunQuery.isPending);
  const unknownCount = rows.filter((r) => r.unknown).length;

  return (
    <ListShell
      title={t({
        ko: `최근 ${windowDays}일 야간 이착륙`,
        en: `Night takeoffs/landings, last ${windowDays} days`,
      })}
      subtitle={
        ko ? `이륙 ${takeoffs} · 착륙 ${landings}` : `T/O ${takeoffs} · LDG ${landings}`
      }
    >
      {loading ? (
        <Message text={t({ ko: "일출·일몰 조회 중...", en: "Loading sun times..." })} />
      ) : rows.length === 0 ? (
        <Message
          text={t({
            ko: `최근 ${windowDays}일 내 야간 이착륙이 없습니다.`,
            en: `No night takeoffs or landings in the last ${windowDays} days.`,
          })}
        />
      ) : (
        <>
          <ul className="divide-y">
            {rows.map((r) => {
              const scheduleId = r.scheduleId;
              const rowContent = (
                <>
                  <span className="font-mono text-muted-foreground shrink-0">
                    {r.date.slice(5)}
                  </span>
                  <span className="font-mono shrink-0">{r.scheduleNo || "-"}</span>
                  <span className="font-mono text-muted-foreground truncate">
                    {r.route}
                  </span>
                  <span className="ml-auto shrink-0 flex items-center gap-1.5">
                    <span className="font-mono text-muted-foreground">
                      {r.atd || "--:--"}/{r.ata || "--:--"}
                    </span>
                    <span
                      className={
                        r.counted > 0
                          ? "font-mono font-medium text-primary"
                          : "font-mono text-muted-foreground"
                      }
                    >
                      {r.unknown
                        ? "?"
                        : r.nightButNotMine
                          ? t({ ko: "야간(타인)", en: "night (other)" })
                          : [
                              r.countedTakeoffs > 0
                                ? (ko ? "이" : "T/O") +
                                  (r.countedTakeoffs > 1 ? `${r.countedTakeoffs}` : "")
                                : null,
                              r.countedLandings > 0
                                ? (ko ? "착" : "LDG") +
                                  (r.countedLandings > 1 ? `${r.countedLandings}` : "")
                                : null,
                            ]
                              .filter(Boolean)
                              .join("·") || "—"}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={r.id}>
                  {scheduleId ? (
                    <button
                      type="button"
                      onClick={() => openScheduleTab(scheduleId, r.date)}
                      aria-label={t({
                        ko: `${r.date} ${r.scheduleNo || "-"} 운항 상세로 이동`,
                        en: `Open flight detail for ${r.scheduleNo || r.date}`,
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
          <p className="px-3 py-2 text-xs text-muted-foreground border-t">
            {t({
              ko: "이착륙 시각이 일출 전이거나 일몰 후이고, 본인이 수행한 건만 산입됩니다.",
              en: "Counted only when the time is before sunrise or after sunset and you performed it.",
            })}
            {unknownCount > 0 &&
              t({
                ko: ` 좌표·일출 정보가 없어 ${unknownCount}건은 판정하지 못했습니다(?).`,
                en: ` ${unknownCount} flight(s) could not be determined (?) — missing coordinates or sun data.`,
              })}
          </p>
        </>
      )}
    </ListShell>
  );
}

// ── 계기비행(③) ──────────────────────────────────────────────────────────────

export function InstrumentHistoryList({
  employeeNo,
  windowMonths,
  hours,
  approaches,
}: {
  employeeNo: string;
  windowMonths: number;
  hours: number;
  approaches: number;
}) {
  const { t, lang } = useLanguage();
  const ko = lang === "ko";

  const end = todayInTz();
  const schedulesQuery = useScheduleList({
    startDate: monthsBefore(end, windowMonths),
    endDate: end,
  });

  const events = buildInstrumentEvents(
    schedulesQuery.data ?? [],
    employeeNo,
    windowMonths,
  );

  return (
    <ListShell
      title={t({
        ko: `최근 ${windowMonths}개월 계기 운항`,
        en: `Instrument legs, last ${windowMonths} months`,
      })}
      subtitle={
        ko ? `${hours}시간 · 접근 ${approaches}회` : `${hours}h · Appr ${approaches}`
      }
    >
      {schedulesQuery.isPending ? (
        <Message text={t(L.loading)} />
      ) : events.length === 0 ? (
        <Message
          text={t({
            ko: "창 내 계기(I/Y/Z) 운항이 없습니다.",
            en: "No instrument (I/Y/Z) flights in the window.",
          })}
        />
      ) : (
        <>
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
                  <span className="ml-auto shrink-0 flex items-center gap-1.5">
                    <span className="font-mono text-muted-foreground">
                      {e.flightRule}
                    </span>
                    <span className="font-mono font-medium">
                      {(e.minutes / 60).toFixed(1)}h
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
          <p className="px-3 py-2 text-xs text-muted-foreground border-t">
            {t({
              ko: "비행규칙이 I/Y/Z 인 운항이 계기접근 1회로 산입됩니다.",
              en: "Each leg with flight rule I/Y/Z counts as one approach.",
            })}
          </p>
        </>
      )}
    </ListShell>
  );
}
