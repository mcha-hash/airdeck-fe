// flight-career-certificate-pdf.ts 신규 커버리지. buildCareerRows 중심 —
// CrewExperienceResponse[] → CareerExperienceRow[] 매핑(비행경력증명서 표 데이터) 검증.
//
// 매핑 정책은 소스 상단 JSDoc(src/lib/flight-career-certificate-pdf.ts:32-44)에 명시:
// - 일자: endDate 우선, 없으면 startDate, "-" → "." 치환
// - 비행시간: 전체를 PIC/주간 시계/PIC 컬럼 한 곳에 우선 배정, 그 외 0
// - 정렬: 일자 DESC
import { buildCareerRows } from "../flight-career-certificate-pdf";
import type { components } from "@/types/api";

type CrewExperience = components["schemas"]["CrewExperienceResponse"];

const exp = (e: Partial<CrewExperience>): CrewExperience =>
  e as CrewExperience;

describe("buildCareerRows — 일자 매핑", () => {
  test("endDate 있으면 endDate, dash → dot 치환", () => {
    const rows = buildCareerRows([
      exp({ id: "1", endDate: "2026-06-01", startDate: "2026-05-01" }),
    ]);
    expect(rows[0].date).toBe("2026.06.01");
  });

  test("endDate 없으면 startDate 로 대체", () => {
    const rows = buildCareerRows([exp({ id: "1", startDate: "2026-05-01" })]);
    expect(rows[0].date).toBe("2026.05.01");
  });

  test("둘 다 없으면 빈 문자열 (NaN/undefined 문자열로 인쇄되지 않음)", () => {
    const rows = buildCareerRows([exp({ id: "1" })]);
    expect(rows[0].date).toBe("");
  });
});

describe("buildCareerRows — 비행시간 → 분 환산", () => {
  test("2.5시간 → 150분, PIC/주간시계PIC 컬럼에만 배정", () => {
    const rows = buildCareerRows([exp({ id: "1", flightHours: 2.5 })]);
    expect(rows[0].pic).toBe(150);
    expect(rows[0].dayVfrPic).toBe(150);
    // 그 외 시간 컬럼은 모두 0
    expect(rows[0].picSupervised).toBe(0);
    expect(rows[0].sicNonPic).toBe(0);
    expect(rows[0].instructor).toBe(0);
    expect(rows[0].student).toBe(0);
    expect(rows[0].fe).toBe(0);
    expect(rows[0].dayVfrSic).toBe(0);
    expect(rows[0].nightVfrPic).toBe(0);
    expect(rows[0].ifrActual).toBe(0);
    expect(rows[0].ifrSimulated).toBe(0);
  });

  test("반올림 — 1시간 0.5분(60.5분)은 61분으로 올림", () => {
    const rows = buildCareerRows([
      exp({ id: "1", flightHours: 60.5 / 60 }),
    ]);
    expect(rows[0].pic).toBe(61);
  });

  // 결함 후보(확신도: 높음) — 조회 실패의 그럴듯한 폴백 패턴.
  // flightHours 가 BE 미기재(undefined)인 레코드와 "실제로 0시간 비행"인 레코드가
  // 증명서 상에서 완전히 동일하게 "0" 으로 인쇄되어 구분 불가능하다.
  // 법정 증명서에 결측 데이터가 정상값(0)처럼 보이는 것은 위험할 수 있다.
  // 근거: src/lib/flight-career-certificate-pdf.ts:49
  // `const hours = e.flightHours ?? 0;` — flightHours 는 optional(BE CrewExperienceResponse
  // 스키마상 nullable) 이므로 결측과 실측 0시간이 동일 출력으로 합쳐진다.
  test("flightHours 결측(undefined)이면 실제 0시간과 동일하게 0으로 폴백된다", () => {
    const missing = buildCareerRows([exp({ id: "1" })]);
    const actualZero = buildCareerRows([exp({ id: "2", flightHours: 0 })]);
    expect(missing[0].pic).toBe(0);
    expect(actualZero[0].pic).toBe(0);
    // 두 케이스가 구분 불가능함을 증명 — 결측 여부를 rows 어디에서도 알 수 없다.
    expect(missing[0].pic).toBe(actualZero[0].pic);
  });
});

describe("buildCareerRows — 나머지 필드 매핑", () => {
  test("aircraftType/landingCount/organization(remarks) 직접 매핑, 결측 시 안전 기본값", () => {
    const rows = buildCareerRows([
      exp({
        id: "1",
        aircraftType: "ACH160",
        landingCount: 3,
        organization: "K-Aviation",
      }),
    ]);
    expect(rows[0].aircraftType).toBe("ACH160");
    expect(rows[0].landings).toBe(3);
    expect(rows[0].remarks).toBe("K-Aviation");
  });

  test("aircraftType/landingCount/organization 결측 시 빈 값(undefined 문자열 인쇄 금지)", () => {
    const rows = buildCareerRows([exp({ id: "1" })]);
    expect(rows[0].aircraftType).toBe("");
    expect(rows[0].landings).toBe(0);
    expect(rows[0].remarks).toBe("");
  });

  test("id 결측(undefined)이면 exp-{idx} placeholder", () => {
    const rows = buildCareerRows([exp({}), exp({})]);
    expect(rows[0].id).toBe("exp-0");
    expect(rows[1].id).toBe("exp-1");
  });
});

describe("buildCareerRows — 정렬 및 빈 입력", () => {
  test("일자 내림차순(DESC) 정렬", () => {
    const rows = buildCareerRows([
      exp({ id: "1", endDate: "2026-01-01" }),
      exp({ id: "2", endDate: "2026-06-01" }),
      exp({ id: "3", endDate: "2026-03-15" }),
    ]);
    expect(rows.map((r) => r.date)).toEqual([
      "2026.06.01",
      "2026.03.15",
      "2026.01.01",
    ]);
  });

  test("빈 배열이면 빈 배열 반환(크래시 없음)", () => {
    expect(buildCareerRows([])).toEqual([]);
  });
});
