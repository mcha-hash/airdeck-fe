import { TZ, todayInTz, formatDateTimeByLang, localTimeToMinutes } from "../tz";

// 이 파일의 시각 테스트는 모두 명시적 UTC 인스턴트(new Date("...Z"))를 입력으로 쓰고,
// 대상 함수들은 Intl API 에 timeZone: "Asia/Seoul" 을 항상 명시하므로 실행 머신의
// 로컬 타임존(TZ 환경변수)과 무관하게 결과가 고정된다. todayInTz() 만 내부에서
// `new Date()`(현재 시각)를 읽으므로, jest.useFakeTimers().setSystemTime() 으로
// 시스템 시각 자체를 특정 UTC 인스턴트로 고정해 재현성을 확보한다.

describe("TZ — 기준 시간대", () => {
  test("Asia/Seoul 로 고정되어 있다", () => {
    expect(TZ).toBe("Asia/Seoul");
  });
});

describe("todayInTz — 현재 시각의 Asia/Seoul 날짜(YYYY-MM-DD)", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("KST 23:59 는 아직 당일, 1분 뒤 KST 00:00 은 익일로 넘어간다 (자정 경계)", () => {
    jest.useFakeTimers({ advanceTimers: false });
    jest.setSystemTime(new Date("2026-08-05T14:59:00Z")); // = KST 2026-08-05 23:59
    expect(todayInTz()).toBe("2026-08-05");
    jest.setSystemTime(new Date("2026-08-05T15:00:00Z")); // = KST 2026-08-06 00:00
    expect(todayInTz()).toBe("2026-08-06");
  });

  test("UTC 날짜와 KST 날짜가 갈리는 구간(UTC 15:00~23:59)은 UTC 기준이 아니라 KST 기준으로 반환한다", () => {
    jest.useFakeTimers({ advanceTimers: false });
    jest.setSystemTime(new Date("2026-08-05T15:30:00Z")); // UTC 로는 8/5 이지만 KST 로는 8/6
    expect(todayInTz()).toBe("2026-08-06");
  });

  test("연말 자정 롤오버(월·연 동시 변경)도 정확히 처리한다", () => {
    jest.useFakeTimers({ advanceTimers: false });
    jest.setSystemTime(new Date("2026-12-31T15:00:00Z")); // = KST 2027-01-01 00:00
    expect(todayInTz()).toBe("2027-01-01");
  });
});

describe("formatDateTimeByLang — ISO → Asia/Seoul 로케일 문자열", () => {
  test("iso 가 undefined 면 '-' 를 반환한다", () => {
    expect(formatDateTimeByLang(undefined, "ko")).toBe("-");
  });

  test("UTC→KST 변환으로 날짜가 넘어가는 시각도 KST 기준 날짜·시각으로 표기한다", () => {
    // 2026-08-05T15:00:00Z = KST 2026-08-06 00:00:00 — UTC 날짜(8/5)와 KST 날짜(8/6)가 다르다.
    const en = formatDateTimeByLang("2026-08-05T15:00:00Z", "en");
    expect(en).toBe("8/6/2026, 12:00:00 AM");
  });

  test("KST 23:59 시각(UTC 전날 14:59)은 아직 같은 날로 남는다", () => {
    const en = formatDateTimeByLang("2026-08-05T14:59:00Z", "en");
    expect(en).toBe("8/5/2026, 11:59:00 PM");
  });

  test("lang 파라미터가 실제로 로케일을 바꾼다", () => {
    const ko = formatDateTimeByLang("2026-08-05T15:00:00Z", "ko");
    const en = formatDateTimeByLang("2026-08-05T15:00:00Z", "en");
    // ko 로케일 날짜 표기("2026. 8. 6.")까지만 단언한다. 오전/오후 표기는 런타임의
    // ICU 데이터 버전에 따라 "오전" 또는 "AM" 으로 갈려(실측: 로컬은 "오전",
    // ubuntu CI 러너는 "AM"), 전체 문자열을 고정하면 환경별로 깨진다.
    expect(ko).toMatch(/^2026\. 8\. 6\./);
    // 이 테스트의 본질 — lang 이 실제로 출력 로케일을 바꾸는가.
    expect(ko).not.toBe(en);
  });

  test("형식이 깨진 iso 문자열은 예외를 던지지 않고 'Invalid Date' 문자열로 처리된다", () => {
    // 주의(의심 동작): 소스는 실패 시 원본 iso 를 반환하도록 try/catch 를 두었지만,
    // `new Date(bad).toLocaleString()` 은 Invalid Date 에도 던지지 않고 문자열을 내므로
    // 이 입력 경로로는 catch 블록(return iso)에 도달하지 않는다.
    expect(formatDateTimeByLang("not-a-date", "ko")).toBe("Invalid Date");
  });
});

describe("localTimeToMinutes — 'HH:mm[:ss]' → 분", () => {
  test("정상 시각을 분으로 환산한다", () => {
    expect(localTimeToMinutes("09:05")).toBe(545);
    expect(localTimeToMinutes("09:05:30")).toBe(545); // 초는 무시
  });

  test("자정 경계: 00:00 과 23:59 가 각각 0, 1439 분", () => {
    expect(localTimeToMinutes("00:00")).toBe(0);
    expect(localTimeToMinutes("23:59")).toBe(1439);
  });

  test("빈 문자열·undefined·null 은 undefined", () => {
    expect(localTimeToMinutes("")).toBeUndefined();
    expect(localTimeToMinutes(undefined)).toBeUndefined();
    expect(localTimeToMinutes(null as unknown as string)).toBeUndefined();
  });

  test("형식이 깨진 입력(콜론 없음·숫자 아님·분 누락)은 undefined", () => {
    expect(localTimeToMinutes("abc")).toBeUndefined();
    expect(localTimeToMinutes("0900")).toBeUndefined(); // 콜론 없음
    expect(localTimeToMinutes("09")).toBeUndefined(); // 분 누락
  });
});
