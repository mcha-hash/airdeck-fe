import {
  dutyItemTone,
  dutyOnlyItems,
  findDutyLimitAttention,
  bucketDutyLimit,
  DUTY_LIMIT_WARN_REMAINING_RATIO,
} from "../crew-duty-limit";
import type { DutyLimit } from "@/services/crew";

describe("dutyItemTone — 한도 바 색상 톤 판정", () => {
  test("exceeded=true 면 잔여율과 무관하게 무조건 exceeded", () => {
    expect(dutyItemTone(0, 100, true)).toBe("exceeded");
    expect(dutyItemTone(50, 100, true)).toBe("exceeded");
  });

  test("경계: 잔여율 10% 초과(11%)면 normal", () => {
    expect(dutyItemTone(89, 100, false)).toBe("normal"); // (100-89)/100=0.11
  });

  test("경계: 잔여율 정확히 10%면 warning", () => {
    expect(dutyItemTone(90, 100, false)).toBe("warning"); // 0.10 <= 임계
  });

  test("경계: 잔여율 10% 미만(9%)이면 warning", () => {
    expect(dutyItemTone(91, 100, false)).toBe("warning"); // 0.09
  });

  test("limit이 0이면(데이터 없음) div-by-zero 대신 normal로 방어", () => {
    expect(dutyItemTone(0, 0, false)).toBe("normal");
  });

  test("사용량이 한도를 넘었지만 exceeded 플래그가 false면 warning에 그친다 (플래그 단독 신뢰)", () => {
    // used > limit → ratio는 음수(<=0.1) → isNearLimit 조건은 만족하지만
    // exceeded 판정은 오직 exceeded 인자에만 의존한다.
    expect(dutyItemTone(120, 100, false)).toBe("warning");
  });

  test("임계 상수는 10%", () => {
    expect(DUTY_LIMIT_WARN_REMAINING_RATIO).toBe(0.1);
  });
});

describe("dutyOnlyItems — 근무시간 카테고리만 추출", () => {
  test("근무시간 카테고리가 있으면 그것만 남긴다", () => {
    const items = [
      { category: "승무시간" },
      { category: "근무시간" },
      { category: "연속근무시간" },
    ];
    expect(dutyOnlyItems(items)).toEqual([
      { category: "근무시간" },
      { category: "연속근무시간" },
    ]);
  });

  test("근무시간 카테고리가 하나도 없으면 전체 목록을 그대로 반환(fallback)", () => {
    const items = [{ category: "승무시간" }, { category: "비행시간" }];
    expect(dutyOnlyItems(items)).toEqual(items);
  });

  test("빈 배열이면 빈 배열 반환", () => {
    expect(dutyOnlyItems([])).toEqual([]);
  });

  test("category 누락 항목은 근무 매치에서 제외되지만, 매치가 없으면 fallback으로 함께 반환된다", () => {
    const items = [{ category: undefined }, { category: "승무시간" }];
    expect(dutyOnlyItems(items)).toEqual(items);
  });
});

describe("findDutyLimitAttention — 대시보드 주의 대상 추출", () => {
  test("빈 배열이면 빈 결과", () => {
    expect(findDutyLimitAttention([])).toEqual([]);
  });

  test("응답이 null이면 건너뛴다(크래시 없음)", () => {
    const responses = [null, undefined] as unknown as DutyLimit[];
    expect(findDutyLimitAttention(responses)).toEqual([]);
  });

  test("items가 null/undefined면 주의 대상 없음(정상 취급) — 데이터 부재가 초과로 오판되지는 않음", () => {
    const responses: DutyLimit[] = [
      { crewMemberId: "P001", crewName: "홍길동", items: null } as unknown as DutyLimit,
      { crewMemberId: "P002", crewName: "김철수" } as unknown as DutyLimit,
    ];
    expect(findDutyLimitAttention(responses)).toEqual([]);
  });

  test("초과 항목이 있으면 EXCEEDED, reason은 category·window 라벨", () => {
    const responses: DutyLimit[] = [
      {
        crewMemberId: "P001",
        crewName: "홍길동",
        items: [
          { category: "승무시간", window: "연속 28일", usedHours: 95, limitHours: 100, exceeded: false },
          { category: "근무시간", window: "연속 7일", usedHours: 60, limitHours: 60, exceeded: true },
        ],
      } as DutyLimit,
    ];
    const out = findDutyLimitAttention(responses);
    expect(out).toEqual([
      {
        employeeNo: "P001",
        crewName: "홍길동",
        status: "EXCEEDED",
        reason: "근무시간 · 연속 7일",
      },
    ]);
  });

  test("초과 항목이 여러 개면 배열상 가장 먼저 발견된 항목을 reason으로 채택(잔여율 기준 아님)", () => {
    const responses: DutyLimit[] = [
      {
        crewMemberId: "P001",
        crewName: "홍길동",
        items: [
          { category: "승무시간", window: "연속 365일", usedHours: 500, limitHours: 500, exceeded: true },
          { category: "근무시간", window: "연속 7일", usedHours: 60, limitHours: 60, exceeded: true },
        ],
      } as DutyLimit,
    ];
    expect(findDutyLimitAttention(responses)[0].reason).toBe("승무시간 · 연속 365일");
  });

  test("초과는 없고 임박(잔여율<=10%) 항목만 있으면 WARNING, 가장 빠듯한 항목을 reason으로 채택", () => {
    const responses: DutyLimit[] = [
      {
        crewMemberId: "P001",
        crewName: "홍길동",
        items: [
          { category: "승무시간", window: "연속 28일", usedHours: 90, limitHours: 100, exceeded: false }, // ratio 0.10
          { category: "근무시간", window: "연속 7일", usedHours: 58, limitHours: 60, exceeded: false }, // ratio 0.0333
        ],
      } as DutyLimit,
    ];
    const out = findDutyLimitAttention(responses);
    expect(out).toEqual([
      {
        employeeNo: "P001",
        crewName: "홍길동",
        status: "WARNING",
        reason: "근무시간 · 연속 7일",
      },
    ]);
  });

  test("초과·임박 항목이 모두 없으면 해당 승무원은 결과에서 빠진다", () => {
    const responses: DutyLimit[] = [
      {
        crewMemberId: "P001",
        crewName: "홍길동",
        items: [
          { category: "승무시간", window: "연속 28일", usedHours: 10, limitHours: 100, exceeded: false },
        ],
      } as DutyLimit,
    ];
    expect(findDutyLimitAttention(responses)).toEqual([]);
  });

  test("usedHours/limitHours가 모두 누락된 항목은 임박 판정에서 조용히 제외된다 (exceeded 플래그가 없으면 주의 대상에서 빠짐)", () => {
    const responses: DutyLimit[] = [
      {
        crewMemberId: "P001",
        crewName: "홍길동",
        items: [{ category: "근무시간", window: "연속 7일" }],
      } as DutyLimit,
    ];
    // limitHours ?? 0 → 0 → isNearLimit 가드(limit>0)에 걸려 near-limit 후보에서 제외됨.
    expect(findDutyLimitAttention(responses)).toEqual([]);
  });

  test("crewMemberId/crewName 누락 시 employeeNo는 빈 문자열, crewName은 employeeNo로 폴백", () => {
    const responses: DutyLimit[] = [
      {
        items: [{ category: "근무시간", window: "연속 7일", usedHours: 60, limitHours: 60, exceeded: true }],
      } as DutyLimit,
    ];
    expect(findDutyLimitAttention(responses)[0]).toMatchObject({
      employeeNo: "",
      crewName: "",
    });
  });

  test("정렬: EXCEEDED가 WARNING보다 먼저, 동일 상태 내에서는 이름순", () => {
    const mk = (
      employeeNo: string,
      crewName: string,
      exceeded: boolean,
      usedHours = 90,
      limitHours = 100,
    ): DutyLimit =>
      ({
        crewMemberId: employeeNo,
        crewName,
        items: [
          { category: "근무시간", window: "연속 7일", usedHours, limitHours, exceeded },
        ],
      }) as DutyLimit;

    const responses: DutyLimit[] = [
      mk("P004", "다임박", false), // WARNING
      mk("P005", "가초과", true), // EXCEEDED
      mk("P006", "나임박", false), // WARNING
      mk("P007", "라초과", true), // EXCEEDED
    ];
    const out = findDutyLimitAttention(responses);
    expect(out.map((i) => i.employeeNo)).toEqual(["P005", "P007", "P006", "P004"]);
  });
});

describe("bucketDutyLimit — 초과/임박 집계", () => {
  test("빈 목록이면 전부 0", () => {
    expect(bucketDutyLimit([])).toEqual({ total: 0, exceeded: 0, warning: 0 });
  });

  test("상태별 카운트 집계", () => {
    const items = [
      { employeeNo: "P001", crewName: "a", status: "EXCEEDED" as const, reason: "" },
      { employeeNo: "P002", crewName: "b", status: "EXCEEDED" as const, reason: "" },
      { employeeNo: "P003", crewName: "c", status: "WARNING" as const, reason: "" },
    ];
    expect(bucketDutyLimit(items)).toEqual({ total: 3, exceeded: 2, warning: 1 });
  });
});
