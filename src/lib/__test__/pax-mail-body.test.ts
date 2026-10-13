import {
  buildPaxMailBody,
  buildPaxMailSubject,
  buildGmailComposeUrl,
  buildAdaptivePaxMail,
  buildCharterPaxMailBody,
  GMAIL_URL_WARN_LEN,
  type PaxMailCharter,
  type PaxMailLeg,
  type PaxMailSummary,
} from "@/lib/pax-mail-body";

const SUMMARY: PaxMailSummary = {
  scheduleNo: "SCH-0001",
  flightDate: "2026-07-29",
  aircraftId: "HL9999",
};

function pax(name: string, seat?: string) {
  return { name, birthDate: "1990-01-01", affiliation: "케이에비에이션", note: seat };
}

function crew(name: string, role: string) {
  return { name, birthDate: "1980-01-01", note: role };
}

function leg(
  departure: string,
  arrival: string,
  paxCount: number,
  opts?: { included?: boolean; crewCount?: number; etd?: string; eta?: string },
): PaxMailLeg {
  const crewCount = opts?.crewCount ?? 2;
  return {
    departure,
    arrival,
    etd: opts?.etd ?? "09:00",
    eta: opts?.eta ?? "09:40",
    crewRows: Array.from({ length: crewCount }, (_, i) =>
      crew(`승무원${i + 1}`, i === 0 ? "C" : "F"),
    ),
    passengerRows: Array.from({ length: paxCount }, (_, i) =>
      pax(`승객${i + 1}`, `${i + 1}A`),
    ),
    included: opts?.included ?? true,
  };
}

describe("buildPaxMailBody — 단일 구간", () => {
  const legs = [leg("RKSS", "RKSW", 3)];

  it("기존 본문 형식을 유지한다 (인사 → 요약 → 표 → 총계 → 첨부 안내)", () => {
    const body = buildPaxMailBody({
      legs,
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    const lines = body.split("\n");

    expect(lines[0]).toBe("안녕하세요,");
    expect(lines[1]).toBe("");
    expect(lines[2]).toBe(
      "SCH-0001 · 2026-07-29 · HL9999 · RKSS → RKSW · 09:00-09:40 운항 탑승객 명단입니다.",
    );
    expect(lines[3]).toBe("");
    expect(lines[4]).toBe("-".repeat(40));
    expect(lines[5]).toBe("구분 | 성명 | 생년월일 | 소속 | 비고");
    expect(body).toContain("1. 승무원 | 승무원1 | 1980-01-01 | - | C");
    expect(body).toContain(
      "3. 승객 | 승객1 | 1990-01-01 | 케이에비에이션 | 1A",
    );
    expect(body).toContain("총 5명 (승무원 2, 승객 3)");
    expect(body).toContain(
      "※ 첨부: 양식 PDF (경항공기 탑승객 명단) — 별도 다운로드 후 본 메일에 첨부 부탁드립니다.",
    );
    expect(lines[lines.length - 1]).toBe("감사합니다.");
  });

  it("여정 요약 섹션을 넣지 않는다", () => {
    const body = buildPaxMailBody({
      legs,
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    expect(body).not.toContain("[운항 일정]");
    expect(body).not.toContain("소계");
  });

  it("detail=false 여도 단일 구간 본문은 동일하지 않고 표만 유지된다", () => {
    // 단일 구간은 축약 대상이 아니라 buildAdaptivePaxMail 이 detail=false 를 호출하지 않는다.
    const detailOn = buildPaxMailBody({
      legs,
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    const detailOff = buildPaxMailBody({
      legs,
      summary: SUMMARY,
      lang: "ko",
      detail: false,
    });
    expect(detailOff).toBe(detailOn);
  });

  it("summary 가 없으면 기본 문구로 대체한다", () => {
    const body = buildPaxMailBody({ legs, lang: "ko", detail: true });
    expect(body.split("\n")[2]).toBe("탑승객 명단입니다.");
  });

  it("en 본문", () => {
    const body = buildPaxMailBody({
      legs,
      summary: SUMMARY,
      lang: "en",
      detail: true,
    });
    expect(body.split("\n")[0]).toBe("Hello,");
    expect(body).toContain("Type | Name | Birth | Affiliation | Note");
    expect(body).toContain("Total 5 (crew 2, pax 3)");
  });
});

describe("buildPaxMailBody — 다구간", () => {
  const legs = [leg("RKSS", "RKSW", 5), leg("RKSW", "RKTU", 0)];

  it("2구간 — 여정 요약은 전 구간, 상세는 체크된 구간만", () => {
    const body = buildPaxMailBody({
      legs: [legs[0], { ...legs[1], included: false }],
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    expect(body).toContain("[운항 일정]");
    expect(body).toContain("1) RKSS → RKSW 09:00-09:40 (승객 5)");
    expect(body).toContain("2) RKSW → RKTU 09:00-09:40 (승객 0)");
    expect(body).toContain("[1구간] RKSS → RKSW 09:00-09:40");
    expect(body).not.toContain("[2구간]");
    // 합계는 체크된 구간만
    expect(body).toContain("소계 7명 (승무원 2, 승객 5)");
    expect(body).toContain("총 7명 (승무원 2, 승객 5)");
  });

  it("합계는 체크된 구간의 단순 합", () => {
    const body = buildPaxMailBody({
      legs,
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    expect(body).toContain("총 9명 (승무원 4, 승객 5)");
  });

  it("4구간 — 구간별 상세 블록이 4개", () => {
    const four = [
      leg("RKSS", "RKSW", 4),
      leg("RKSW", "RKTU", 3),
      leg("RKTU", "RKJB", 2),
      leg("RKJB", "RKSS", 1),
    ];
    const body = buildPaxMailBody({
      legs: four,
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    for (const n of [1, 2, 3, 4]) {
      expect(body).toContain(`[${n}구간]`);
    }
    expect(body.match(/소계 /g)).toHaveLength(4);
    expect(body).toContain("총 18명 (승무원 8, 승객 10)");
    expect(body).toContain("4개 구간 통합");
  });

  it("detail=false — 여정 요약과 총계만 남고 구간별 표는 사라진다", () => {
    const four = [
      leg("RKSS", "RKSW", 4),
      leg("RKSW", "RKTU", 3),
      leg("RKTU", "RKJB", 2),
      leg("RKJB", "RKSS", 1),
    ];
    const on = buildPaxMailBody({
      legs: four,
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    const off = buildPaxMailBody({
      legs: four,
      summary: SUMMARY,
      lang: "ko",
      detail: false,
    });
    expect(off.length).toBeLessThan(on.length);
    expect(off).toContain("[운항 일정]");
    expect(off).toContain("4) RKJB → RKSS 09:00-09:40 (승객 1)");
    expect(off).not.toContain("[1구간]");
    expect(off).not.toContain("소계");
    expect(off).not.toContain("구분 | 성명");
    // 총계는 detail 여부와 무관하게 동일
    expect(off).toContain("총 18명 (승무원 8, 승객 10)");
  });

  it("헤더 줄은 체크된 구간 수를 표기한다", () => {
    const body = buildPaxMailBody({
      legs: [legs[0], { ...legs[1], included: false }],
      summary: SUMMARY,
      lang: "ko",
      detail: true,
    });
    expect(body.split("\n")[2]).toBe(
      "2026-07-29 · HL9999 · 1구간 탑승객 명단입니다.",
    );
  });
});

describe("buildPaxMailSubject", () => {
  it("단일 구간 — 기존 형식 유지", () => {
    expect(
      buildPaxMailSubject({
        legs: [leg("RKSS", "RKSW", 1)],
        summary: SUMMARY,
        lang: "ko",
      }),
    ).toBe("[탑승객 명단] SCH-0001 2026-07-29");
  });

  it("다구간 — 최초 출발 → 최종 도착 + 구간 수", () => {
    expect(
      buildPaxMailSubject({
        legs: [
          leg("RKSS", "RKSW", 2),
          leg("RKSW", "RKTU", 1),
          leg("RKTU", "RKSS", 0),
        ],
        summary: SUMMARY,
        lang: "ko",
      }),
    ).toBe("[탑승객 명단] 2026-07-29 HL9999 RKSS→RKSS 3구간");
  });

  it("다구간 — 체크 해제된 구간은 span 에서 빠진다", () => {
    expect(
      buildPaxMailSubject({
        legs: [
          leg("RKSS", "RKSW", 2),
          leg("RKSW", "RKTU", 1),
          leg("RKTU", "RKSS", 0, { included: false }),
        ],
        summary: SUMMARY,
        lang: "ko",
      }),
    ).toBe("[탑승객 명단] 2026-07-29 HL9999 RKSS→RKTU 2구간");
  });

  it("en 다구간", () => {
    expect(
      buildPaxMailSubject({
        legs: [leg("RKSS", "RKSW", 2), leg("RKSW", "RKTU", 1)],
        summary: SUMMARY,
        lang: "en",
      }),
    ).toBe("[Passenger Manifest] 2026-07-29 HL9999 RKSS→RKTU 2 legs");
  });
});

describe("buildAdaptivePaxMail — URL 길이 경계", () => {
  const to = "pic@example.com,sic@example.com";

  it("단일 구간은 임계를 넘어도 축약하지 않는다", () => {
    const result = buildAdaptivePaxMail({
      to,
      legs: [leg("RKSS", "RKSW", 30)],
      summary: SUMMARY,
      lang: "ko",
    });
    expect(result.summarized).toBe(false);
    expect(result.urlLength).toBeGreaterThan(GMAIL_URL_WARN_LEN);
    expect(result.body).toContain("구분 | 성명");
  });

  it("임계 이하면 상세 유지", () => {
    const result = buildAdaptivePaxMail({
      to,
      legs: [leg("RKSS", "RKSW", 1), leg("RKSW", "RKTU", 0)],
      summary: SUMMARY,
      lang: "ko",
      warnLen: 100000,
    });
    expect(result.summarized).toBe(false);
    expect(result.body).toContain("[1구간]");
  });

  it("임계 초과 시 detail=false 로 재빌드", () => {
    const four = [
      leg("RKSS", "RKSW", 6),
      leg("RKSW", "RKTU", 6),
      leg("RKTU", "RKJB", 6),
      leg("RKJB", "RKSS", 6),
    ];
    const detailed = buildGmailComposeUrl({
      to,
      subject: buildPaxMailSubject({ legs: four, summary: SUMMARY, lang: "ko" }),
      body: buildPaxMailBody({
        legs: four,
        summary: SUMMARY,
        lang: "ko",
        detail: true,
      }),
    });
    expect(detailed.length).toBeGreaterThan(GMAIL_URL_WARN_LEN);

    const result = buildAdaptivePaxMail({
      to,
      legs: four,
      summary: SUMMARY,
      lang: "ko",
    });
    expect(result.summarized).toBe(true);
    expect(result.urlLength).toBeLessThan(detailed.length);
    expect(result.body).not.toContain("[1구간]");
    expect(result.body).toContain("[운항 일정]");
    expect(result.url).toBe(
      buildGmailComposeUrl({
        to,
        subject: result.subject,
        body: result.body,
      }),
    );
  });

  it("경계값 — warnLen 을 URL 길이와 같게 주면 축약하지 않는다", () => {
    const legs = [leg("RKSS", "RKSW", 2), leg("RKSW", "RKTU", 2)];
    const exact = buildAdaptivePaxMail({
      to,
      legs,
      summary: SUMMARY,
      lang: "ko",
      warnLen: 1_000_000,
    });
    const atBoundary = buildAdaptivePaxMail({
      to,
      legs,
      summary: SUMMARY,
      lang: "ko",
      warnLen: exact.urlLength,
    });
    expect(atBoundary.summarized).toBe(false);

    const overBoundary = buildAdaptivePaxMail({
      to,
      legs,
      summary: SUMMARY,
      lang: "ko",
      warnLen: exact.urlLength - 1,
    });
    expect(overBoundary.summarized).toBe(true);
  });
});

describe("장기전세 본문 — 첨부 대신 양식 내용", () => {
  const CHARTER: PaxMailCharter = {
    flightDate: "2026-10-13",
    aircraftId: "HL9609",
    routeChain: "수원-구미-수원",
    segments: [
      {
        label: "수원-구미",
        rows: [
          { name: "홍길동", baggageKg: 12 },
          { name: "김철수", baggageKg: null },
        ],
      },
      { label: "구미-수원", rows: [] },
    ],
  };

  it("비행계획·구간별 성명·수화물을 싣고 서약문·첨부 안내는 넣지 않는다", () => {
    const body = buildCharterPaxMailBody({ charter: CHARTER, lang: "ko" });
    expect(body).toContain("2026-10-13 · HL9609 장기전세 운항 탑승객 명단입니다.");
    expect(body).toContain("일자: 2026-10-13 / 등록기호: HL9609");
    expect(body).toContain("경로: 수원-구미-수원 / 비행목적: 인원수송(장기전세)");
    expect(body).toContain("[수원-구미] 승객 2명");
    expect(body).toContain("1. 홍길동 | 수화물 12kg");
    expect(body).toContain("2. 김철수 | 수화물 -");
    expect(body).toContain("[구미-수원] 승객 0명\n- 승객 없음");
    expect(body).toContain("총 승객 2명 (구간별 합계)");
    expect(body).not.toContain("첨부");
    expect(body).not.toContain("서약");
    expect(body).not.toContain("생년월일");
  });

  it("buildAdaptivePaxMail — charter 가 있으면 장기전세 본문을 쓰고 길어도 축약하지 않는다", () => {
    const legs = [leg("RKSS", "RKPC", 30), leg("RKPC", "RKSS", 30)];
    const mail = buildAdaptivePaxMail({
      to: "a@x.com",
      legs,
      summary: SUMMARY,
      lang: "ko",
      charter: CHARTER,
      warnLen: 10,
    });
    expect(mail.summarized).toBe(false);
    expect(mail.body).toBe(
      buildCharterPaxMailBody({ charter: CHARTER, lang: "ko" }),
    );
  });
});
