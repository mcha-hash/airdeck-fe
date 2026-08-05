// flight-experience-certificate-pdf.ts 신규 커버리지. buildExperienceRows 중심 —
// Schedule[] → ExperienceRow[] 매핑(비행경험증명서 표 데이터) 검증.
//
// 매핑 정책은 소스 상단 JSDoc(src/lib/flight-experience-certificate-pdf.ts:75-81)에 명시:
// - FINISHED 스케줄만, flightDate DESC 정렬
// - asOf - rangeDays ~ asOf 범위(inclusive) 필터
// - block time = ATD→ATA 우선, fallback ETD→ETA
// - role 은 schedule.crew[] 에서 employeeNo 매칭, 실패 시 fallbackRole
//
// performedCount() 자체의 귀속 규칙(본인/타인/미기재)은 src/lib/__test__/crew-currency.test.ts
// 에서 이미 전수 검증되어 있으므로 여기서는 buildExperienceRows 를 통한 배선만 확인한다.
import { buildExperienceRows } from "../flight-experience-certificate-pdf";
import type { Schedule } from "@/services/schedule";

const ME = "P001";
const OTHER = "P002";

const sched = (s: Partial<Schedule>): Schedule => s as Schedule;

// 기준일 2026-06-23 자정 고정
const ASOF = new Date("2026-06-23T00:00:00");

describe("buildExperienceRows — 상태/기간 필터", () => {
  test("FINISHED 가 아닌 스케줄은 제외된다", () => {
    const rows = buildExperienceRows(
      [
        sched({ id: "1", status: "FINISHED", flightDate: "2026-06-01" }),
        sched({ id: "2", status: "PLANNED", flightDate: "2026-06-02" }),
        sched({ id: "3", status: "CANCELED", flightDate: "2026-06-03" }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows.map((r) => r.id)).toEqual(["1"]);
  });

  test("status 대소문자 무관 매칭", () => {
    const rows = buildExperienceRows(
      [sched({ id: "1", status: "finished", flightDate: "2026-06-01" })],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows).toHaveLength(1);
  });

  test("범위 밖 날짜는 제외되고, 경계값(asOf, asOf-rangeDays)은 포함(inclusive)", () => {
    // asOf=2026-06-23, rangeDays=90 → from=2026-03-25
    const rows = buildExperienceRows(
      [
        sched({ id: "in-range", status: "FINISHED", flightDate: "2026-06-01" }),
        sched({ id: "on-asof", status: "FINISHED", flightDate: "2026-06-23" }),
        sched({ id: "on-from", status: "FINISHED", flightDate: "2026-03-25" }),
        sched({ id: "before-from", status: "FINISHED", flightDate: "2026-03-24" }),
        sched({ id: "after-asof", status: "FINISHED", flightDate: "2026-06-24" }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(new Set(rows.map((r) => r.id))).toEqual(
      new Set(["in-range", "on-asof", "on-from"]),
    );
  });

  test("flightDate 결측/파싱 불가 스케줄은 제외(크래시 없음)", () => {
    const rows = buildExperienceRows(
      [
        sched({ id: "1", status: "FINISHED", flightDate: undefined }),
        sched({ id: "2", status: "FINISHED", flightDate: "not-a-date" }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows).toEqual([]);
  });
});

describe("buildExperienceRows — 비행시간(block time) 계산", () => {
  test("ATD/ATA 가 있으면 우선 사용", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          etd: "09:00",
          eta: "10:00",
          atd: "09:15",
          ata: "10:05",
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    // ATD 09:15 → ATA 10:05 = 50분 = "0+50" (ETD/ETA 였다면 60분="1+00" 이 됐을 것)
    expect(rows[0].flightTime).toBe("0+50");
  });

  test("ATD/ATA 중 하나라도 없으면 ETD/ETA 로 폴백", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          etd: "09:00",
          eta: "10:15",
          atd: "09:15",
          ata: undefined,
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].flightTime).toBe("1+15");
  });

  test("자정을 넘기는 구간(도착시각 < 출발시각)은 24시간을 더해 양수로 처리", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          etd: "23:50",
          eta: "00:10",
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].flightTime).toBe("0+20");
  });

  test("시각이 전혀 없으면 0분 → '-' 로 표시 (NaN 문자열 인쇄 안 됨)", () => {
    const rows = buildExperienceRows(
      [sched({ id: "1", status: "FINISHED", flightDate: "2026-06-01" })],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].flightTime).toBe("-");
  });

  test("75분은 '1+15' 로 포맷(H+MM, 분은 2자리 zero-pad)", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          etd: "09:00",
          eta: "10:15",
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].flightTime).toBe("1+15");
  });
});

describe("buildExperienceRows — role 매핑", () => {
  test("crew[] 에서 employeeNo 매칭 성공 시 C/F/DISP → 한글 직무명", () => {
    const base = { status: "FINISHED", flightDate: "2026-06-01" } as const;
    const [c, f, disp] = buildExperienceRows(
      [
        sched({ id: "1", ...base, crew: [{ crewId: ME, role: "C" }] }),
        sched({ id: "2", ...base, crew: [{ crewId: ME, role: "F" }] }),
        sched({ id: "3", ...base, crew: [{ crewId: ME, role: "DISP" }] }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(c.role).toBe("기장");
    expect(f.role).toBe("부기장");
    expect(disp.role).toBe("운항관리사");
  });

  test("crew[] 매칭 실패 시 fallbackRole 사용", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          crew: [{ crewId: OTHER, role: "C" }],
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF, fallbackRole: "F" },
    );
    expect(rows[0].role).toBe("부기장");
  });

  test("매칭도 실패, fallbackRole 도 없으면 '-'", () => {
    const rows = buildExperienceRows(
      [sched({ id: "1", status: "FINISHED", flightDate: "2026-06-01" })],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].role).toBe("-");
  });
});

describe("buildExperienceRows — route 포맷", () => {
  test("출발/도착 모두 있으면 'DEP/ARR'", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          departureHeliportId: "RKSS",
          arrivalHeliportId: "RKPC",
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].route).toBe("RKSS/RKPC");
  });

  test("한쪽만 있으면 해당 값만, 둘 다 없으면 '-'", () => {
    const [depOnly, arrOnly, none] = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          departureHeliportId: "RKSS",
        }),
        sched({
          id: "2",
          status: "FINISHED",
          flightDate: "2026-06-01",
          arrivalHeliportId: "RKPC",
        }),
        sched({ id: "3", status: "FINISHED", flightDate: "2026-06-01" }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(depOnly.route).toBe("RKSS");
    expect(arrOnly.route).toBe("RKPC");
    expect(none.route).toBe("-");
  });
});

describe("buildExperienceRows — landings(이착륙 횟수) 산입", () => {
  test("본인이 착륙 수행자면 landingCount, 타인이면 0, 미기재면 1(레거시)", () => {
    const [mine, others, legacy] = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          landingBy: ME,
          landingCount: 2,
        }),
        sched({
          id: "2",
          status: "FINISHED",
          flightDate: "2026-06-01",
          landingBy: OTHER,
          landingCount: 2,
        }),
        sched({
          id: "3",
          status: "FINISHED",
          flightDate: "2026-06-01",
          landingBy: null,
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(mine.landings).toBe(2);
    expect(others.landings).toBe(0);
    expect(legacy.landings).toBe(1);
  });

  // 결함 후보(확신도: 중간) — 필드 오매핑/누락 가능성.
  // ExperienceRow.landings 의 소스 주석(flight-experience-certificate-pdf-document.tsx:42)은
  // "이착륙 횟수" (이륙+착륙을 함께 지칭)라고 적혀 있으나, 실제 구현은 landingBy/landingCount 만
  // 반영하고 ScheduleResponse 의 takeoffBy/takeoffCount(별도 필드, docs/crew-currency-be-fields.md
  // §1.1·types/api.ts ScheduleResponse.takeoffBy/takeoffCount)는 전혀 사용하지 않는다.
  // 같은 프로젝트의 승무원 자격유지 위젯(project_crew_currency 메모)은 "표시카운트=min(이륙,착륙)"
  // 로 이착륙을 별도 집계하는데, 이 증명서는 착륙만 집계해 이륙 횟수가 반영되지 않는다.
  // 근거: src/lib/flight-experience-certificate-pdf.ts:124(performedCount(s.landingBy, ...) 만 호출),
  //       src/components/crew-schedule/flight-experience-certificate-pdf-document.tsx:42~43
  test("takeoffBy/takeoffCount 가 달라도 landings 는 landingCount 로만 결정된다(이륙 횟수 미반영)", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          takeoffBy: ME,
          takeoffCount: 9,
          landingBy: ME,
          landingCount: 2,
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    // takeoffCount=9 는 어디에도 반영되지 않고 landingCount=2 만 landings 에 실린다.
    expect(rows[0].landings).toBe(2);
  });
});

describe("buildExperienceRows — id 폴백 체인 및 정렬", () => {
  test("id 결측이면 scheduleNo, 둘 다 없으면 flightDate-etd 조합", () => {
    // 정렬(date DESC) 영향을 배제하기 위해 두 항목 모두 같은 flightDate 사용.
    const rows = buildExperienceRows(
      [
        sched({
          id: undefined,
          scheduleNo: "SCH-001",
          status: "FINISHED",
          flightDate: "2026-06-01",
        }),
        sched({
          id: undefined,
          scheduleNo: undefined,
          status: "FINISHED",
          flightDate: "2026-06-01",
          etd: "09:00",
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows.map((r) => r.id)).toEqual(
      expect.arrayContaining(["SCH-001", "2026-06-01-09:00"]),
    );
  });

  test("flightDate DESC 정렬", () => {
    const rows = buildExperienceRows(
      [
        sched({ id: "1", status: "FINISHED", flightDate: "2026-06-01" }),
        sched({ id: "2", status: "FINISHED", flightDate: "2026-06-20" }),
        sched({ id: "3", status: "FINISHED", flightDate: "2026-06-10" }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows.map((r) => r.id)).toEqual(["2", "3", "1"]);
  });

  test("빈 배열이면 빈 배열 반환(크래시 없음)", () => {
    expect(
      buildExperienceRows([], { employeeNo: ME, rangeDays: 90, asOf: ASOF }),
    ).toEqual([]);
  });
});

describe("buildExperienceRows — flightRule 은 항상 VFR 고정", () => {
  // JSDoc: "flightRule 은 BE 미지원 → 'VFR' 디폴트" — IFR 스케줄이어도 증명서에는 VFR 로만 찍힌다.
  test("스케줄 실제 flightRule 과 무관하게 항상 VFR", () => {
    const rows = buildExperienceRows(
      [
        sched({
          id: "1",
          status: "FINISHED",
          flightDate: "2026-06-01",
          flightRule: "IFR",
        }),
      ],
      { employeeNo: ME, rangeDays: 90, asOf: ASOF },
    );
    expect(rows[0].flightRule).toBe("VFR");
  });
});
