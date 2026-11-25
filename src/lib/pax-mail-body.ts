// 탑승객 명단 메일 본문 빌더 — 순수 함수.
//
// 발송은 서버 발송이 아니라 Gmail compose URL 을 window.open 하는 방식이라
// "본문 길이 = URL 길이" 가 곧 정확성이다. Gmail 은 URL 이 길면 본문을 오류 없이
// 조용히 잘라내므로, 임계 초과 시 상세 명단을 빼고 여정 요약만 남기는 적응형 빌드가
// 필요하다. 그 임계 판정을 테스트할 수 있도록 컴포넌트에서 분리했다.

import { translate } from "@/lib/i18n";
import type { Lang } from "@/components/layout/language-provider";
import type { CharterSegment } from "@/lib/pax-charter-legs";

export type PaxMailLang = Lang;

/** 명단 표의 한 행 (승무원·승객 공용) */
export interface PaxMailPersonRow {
  name: string;
  birthDate?: string;
  /** 양식의 "소속" */
  affiliation?: string;
  /** 양식의 "비고" — 승무원은 역할 코드, 승객은 좌석 */
  note?: string;
}

/** 통합 발송 대상 구간 1개 */
export interface PaxMailLeg {
  departure: string;
  arrival: string;
  etd?: string;
  eta?: string;
  crewRows: PaxMailPersonRow[];
  passengerRows: PaxMailPersonRow[];
  /** 사용자가 체크해 본문 상세·합계에 포함하기로 한 구간인지 */
  included: boolean;
}

export interface PaxMailSummary {
  scheduleNo?: string;
  flightDate?: string;
  aircraftId?: string;
}

export interface BuildPaxMailBodyInput {
  /** 후보 구간 전체 (체크 안 된 구간도 포함 — 여정 요약에 전 구간을 싣는다) */
  legs: PaxMailLeg[];
  summary?: PaxMailSummary;
  lang: PaxMailLang;
  /** true = 구간별 상세 명단 포함 / false = 여정 요약 + 인원 소계만 */
  detail: boolean;
}

// Gmail compose URL 경고 임계. Google 이 공식 한계를 문서화하지 않아 보수적으로 잡았다.
// 초과해도 발송은 막지 않는다 — 잘릴 "수도" 있을 뿐이고, 차단하면 정상 케이스까지 막힌다.
export const GMAIL_URL_WARN_LEN = 4000;

// ASCII 하이픈 고정 — 본문은 Gmail compose URL 쿼리에 실려 나가는데, 한글·기호는
// UTF-8 3바이트가 %XX%XX%XX(9자)로 부푼다. "─"(U+2500) 40자 구분선 한 줄이
// 인코딩 후 360자였다(ASCII 는 40자).
const SEP = "-".repeat(40);

function legRoute(leg: PaxMailLeg): string {
  return `${leg.departure || "?"} → ${leg.arrival || "?"}`;
}

function legTimes(leg: PaxMailLeg): string {
  return leg.etd && leg.eta ? `${leg.etd}-${leg.eta}` : "";
}

/** 구분선 + 헤더 + 승무원/승객 행 + 구분선 을 lines 에 push. 행 수를 반환. */
function pushManifestTable(
  lines: string[],
  lang: PaxMailLang,
  leg: PaxMailLeg,
): number {
  lines.push(SEP);
  lines.push(
    translate(lang, { key: "lib.pax-mail-body.typeNameBirthAffiliation" }),
  );
  lines.push(SEP);

  let rowNo = 0;
  for (const c of leg.crewRows) {
    rowNo += 1;
    lines.push(
      `${rowNo}. ${translate(lang, { key: "lib.pax-mail-body.crew" })} | ${c.name} | ${c.birthDate ?? "-"} | ${c.affiliation ?? "-"} | ${c.note ?? ""}`,
    );
  }
  for (const p of leg.passengerRows) {
    rowNo += 1;
    lines.push(
      `${rowNo}. ${translate(lang, { key: "lib.pax-mail-body.pax" })} | ${p.name || "-"} | ${p.birthDate ?? "-"} | ${p.affiliation || "-"} | ${p.note || "-"}`,
    );
  }
  lines.push(SEP);
  return rowNo;
}

export function buildPaxMailBody({
  legs,
  summary,
  lang,
  detail,
}: BuildPaxMailBodyInput): string {
  const included = legs.filter((l) => l.included);
  const isMulti = legs.length > 1;

  const lines: string[] = [];
  lines.push(translate(lang, { key: "lib.pax-mail-body.hello" }));
  lines.push("");

  // ── 인사 다음 한 줄 요약 ──
  if (isMulti) {
    const parts: string[] = [];
    if (summary?.flightDate) parts.push(summary.flightDate);
    if (summary?.aircraftId) parts.push(summary.aircraftId);
    const head = parts.join(" · ");
    lines.push(
      head
        ? translate(lang, "lib.pax-mail-body.multiLegIntroWithHead", {
            head,
            legCount: included.length,
          })
        : translate(lang, "lib.pax-mail-body.multiLegIntro", {
            legCount: included.length,
          }),
    );
  } else if (summary) {
    const leg = legs[0];
    const parts: string[] = [];
    if (summary.scheduleNo) parts.push(summary.scheduleNo);
    if (summary.flightDate) parts.push(summary.flightDate);
    if (summary.aircraftId) parts.push(summary.aircraftId);
    if (leg && (leg.departure || leg.arrival)) parts.push(legRoute(leg));
    if (leg && legTimes(leg)) parts.push(legTimes(leg));
    lines.push(
      translate(lang, { key: "lib.pax-mail-body.passengerManifestP", params: { p: parts.join(" · ") } }),
    );
  } else {
    lines.push(
      translate(lang, { key: "lib.pax-mail-body.passengerManifest" }),
    );
  }
  lines.push("");

  let totalCrew = 0;
  let totalPax = 0;

  if (isMulti) {
    // ── 여정 요약 — 체크 여부와 무관하게 전 구간 항상 ──
    lines.push(translate(lang, { key: "lib.pax-mail-body.itinerary" }));
    legs.forEach((leg, i) => {
      const times = legTimes(leg);
      const head = `${i + 1}) ${legRoute(leg)}${times ? ` ${times}` : ""}`;
      lines.push(
        `${head} ${translate(lang, { key: "lib.pax-mail-body.paxPassengerrowscount", params: { passengerRowsCount: leg.passengerRows.length } })}`,
      );
    });
    lines.push("");

    // ── 구간별 상세 — detail=true 이고 체크된 구간만 ──
    legs.forEach((leg, i) => {
      if (!leg.included) return;
      totalCrew += leg.crewRows.length;
      totalPax += leg.passengerRows.length;
      if (!detail) return;

      const times = legTimes(leg);
      lines.push(
        `${translate(lang, { key: "lib.pax-mail-body.legP", params: { p: i + 1 } })} ${legRoute(leg)}${times ? ` ${times}` : ""}`,
      );
      const rowNo = pushManifestTable(lines, lang, leg);
      lines.push(
        translate(lang, { key: "lib.pax-mail-body.subtotalRownoCrewCrewrowscount", params: { rowNo, crewRowsCount: leg.crewRows.length, passengerRowsCount: leg.passengerRows.length } }),
      );
      lines.push("");
    });
  } else {
    const leg = included[0];
    if (leg) {
      totalCrew = leg.crewRows.length;
      totalPax = leg.passengerRows.length;
      pushManifestTable(lines, lang, leg);
    }
    lines.push("");
  }

  const total = totalCrew + totalPax;
  lines.push(
    translate(lang, { key: "lib.pax-mail-body.totalTotalCrewTotalcrew", params: { total, totalCrew, totalPax } }),
  );
  lines.push("");
  lines.push(
    isMulti
      ? translate(lang, { key: "lib.pax-mail-body.attachmentPassengerManifestPdf", params: { includedCount: included.length } })
      : translate(lang, { key: "lib.pax-mail-body.attachmentPassengerManifestPdf_2" }),
  );
  lines.push("");
  lines.push(translate(lang, { key: "lib.pax-mail-body.thankYou" }));
  return lines.join("\n");
}

/** 장기전세 양식 본문 — 첨부 PDF 대신 양식 1·2번(비행계획·탑승자 인적사항)을 본문에 싣는다. */
export interface PaxMailCharter {
  flightDate?: string;
  aircraftId?: string;
  /** "수원-구미-수원" */
  routeChain: string;
  /** 체크된 구간 순서대로 */
  segments: CharterSegment[];
}

/**
 * 장기전세 본문. 서약문·개인정보 동의·서명란(양식 3·4번)은 메일 본문으로 대신할 수 없어 싣지 않는다.
 * 첨부가 없으므로 첨부 안내 문구도 넣지 않는다.
 */
export function buildCharterPaxMailBody({
  charter,
  lang,
}: {
  charter: PaxMailCharter;
  lang: PaxMailLang;
}): string {
  const lines: string[] = [];
  lines.push(translate(lang, { key: "lib.pax-mail-body.hello" }));
  lines.push("");

  const head = [charter.flightDate, charter.aircraftId]
    .filter((p): p is string => !!p)
    .join(" · ");
  lines.push(
    head
      ? translate(lang, "lib.pax-mail-body.charterIntroWithHead", { head })
      : translate(lang, "lib.pax-mail-body.charterIntro"),
  );
  lines.push("");

  lines.push(translate(lang, { key: "lib.pax-mail-body.1FlightPlan" }));
  lines.push(
    translate(lang, { key: "lib.pax-mail-body.datePRegistrationP2", params: { p: charter.flightDate || "-", p2: charter.aircraftId || "-" } }),
  );
  lines.push(
    translate(lang, { key: "lib.pax-mail-body.routePPurposePassenger", params: { p: charter.routeChain || "-" } }),
  );
  lines.push("");

  lines.push(
    translate(lang, { key: "lib.pax-mail-body.2PassengerDetails" }),
  );
  let total = 0;
  for (const seg of charter.segments) {
    total += seg.rows.length;
    lines.push(
      `[${seg.label || "-"}] ${translate(lang, { key: "lib.pax-mail-body.rowscountPax", params: { rowsCount: seg.rows.length } })}`,
    );
    if (seg.rows.length === 0) {
      lines.push(translate(lang, { key: "lib.pax-mail-body.noPassengers" }));
    }
    seg.rows.forEach((r, i) => {
      const bag = r.baggageKg !== null ? `${r.baggageKg}kg` : "-";
      lines.push(
        `${i + 1}. ${r.name || "-"} | ${translate(lang, { key: "lib.pax-mail-body.baggage" })} ${bag}`,
      );
    });
    lines.push("");
  }

  lines.push(
    translate(lang, { key: "lib.pax-mail-body.totalTotalPaxSum", params: { total } }),
  );
  lines.push("");
  lines.push(translate(lang, { key: "lib.pax-mail-body.thankYou" }));
  return lines.join("\n");
}

export function buildPaxMailSubject({
  legs,
  summary,
  lang,
}: {
  legs: PaxMailLeg[];
  summary?: PaxMailSummary;
  lang: PaxMailLang;
}): string {
  const label = translate(lang, { key: "lib.pax-mail-body.passengerManifest_2" });
  if (legs.length <= 1) {
    return `${label} ${summary?.scheduleNo ?? ""} ${summary?.flightDate ?? ""}`.trim();
  }
  const includedLegs = legs.filter((l) => l.included);
  const span = includedLegs.length > 0 ? includedLegs : legs;
  const first = span[0];
  const last = span[span.length - 1];
  const parts = [
    summary?.flightDate ?? "",
    summary?.aircraftId ?? "",
    `${first.departure || "?"}→${last.arrival || "?"}`,
    translate(lang, { key: "lib.pax-mail-body.spancountLegs", params: { spanCount: span.length } }),
  ].filter((p) => p.length > 0);
  return `${label} ${parts.join(" ")}`.trim();
}

/** Gmail 웹 compose deeplink — mailto: 는 프로토콜 핸들러 미등록 환경에서 조용히 무시됨. */
export function buildGmailComposeUrl({
  to,
  subject,
  body,
}: {
  to: string;
  subject: string;
  body: string;
}): string {
  return (
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${encodeURIComponent(to)}` +
    `&su=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`
  );
}

export interface AdaptivePaxMail {
  subject: string;
  body: string;
  url: string;
  urlLength: number;
  /** 길이 초과로 상세 명단을 빼고 여정 요약만 담았는지 */
  summarized: boolean;
}

/**
 * 상세 본문으로 만든 URL 이 임계를 넘으면 상세를 빼고 재빌드한다.
 * 상세 명단은 첨부 PDF 에 전부 들어 있으므로 정보 손실은 없다.
 * 단일 구간은 축약해도 남는 게 없어 항상 상세를 유지한다(기존 동작 보존).
 * 장기전세(charter)는 첨부 없이 본문이 명단의 유일한 사본이라 축약하지 않는다.
 */
export function buildAdaptivePaxMail({
  to,
  legs,
  summary,
  lang,
  charter,
  warnLen = GMAIL_URL_WARN_LEN,
}: {
  to: string;
  legs: PaxMailLeg[];
  summary?: PaxMailSummary;
  lang: PaxMailLang;
  charter?: PaxMailCharter;
  warnLen?: number;
}): AdaptivePaxMail {
  const subject = buildPaxMailSubject({ legs, summary, lang });
  if (charter) {
    const body = buildCharterPaxMailBody({ charter, lang });
    const url = buildGmailComposeUrl({ to, subject, body });
    return { subject, body, url, urlLength: url.length, summarized: false };
  }
  const body = buildPaxMailBody({ legs, summary, lang, detail: true });
  const url = buildGmailComposeUrl({ to, subject, body });
  if (url.length <= warnLen || legs.length <= 1) {
    return { subject, body, url, urlLength: url.length, summarized: false };
  }
  const shortBody = buildPaxMailBody({ legs, summary, lang, detail: false });
  const shortUrl = buildGmailComposeUrl({ to, subject, body: shortBody });
  return {
    subject,
    body: shortBody,
    url: shortUrl,
    urlLength: shortUrl.length,
    summarized: true,
  };
}
