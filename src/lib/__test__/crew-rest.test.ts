import { REST_MINUTES, restWindowMinutes, restHoursLabel } from "../crew-rest";

describe("restWindowMinutes", () => {
  test("BE 휴식창(restStartAt/restEndAt)이 있으면 그 값을 그대로 쓰고 fromBe=true", () => {
    // ETA 09:00(540분), BE 휴식창 09:00~21:00(540~1260분, 자정 안 넘김)
    const win = restWindowMinutes(540, 540, 1260);
    expect(win).toEqual({
      startMin: 540,
      endMin: 1260,
      durationMin: 720,
      fromBe: true,
    });
  });

  test("BE 값이 없으면 REST_MINUTES 고정 폴백 + fromBe=false", () => {
    const win = restWindowMinutes(540); // ETA 09:00, restStart/End 미지정
    expect(win).toEqual({
      startMin: 540,
      endMin: 540 + REST_MINUTES,
      durationMin: REST_MINUTES,
      fromBe: false,
    });
  });

  test("BE 값이 null 이면 REST_MINUTES 고정 폴백 + fromBe=false", () => {
    const win = restWindowMinutes(540, null, null);
    expect(win).toEqual({
      startMin: 540,
      endMin: 540 + REST_MINUTES,
      durationMin: REST_MINUTES,
      fromBe: false,
    });
  });

  test("restStartAt/restEndAt 중 하나만 있으면 폴백(둘 다 있어야 BE 값 채택)", () => {
    const win = restWindowMinutes(540, 540, null);
    expect(win.fromBe).toBe(false);
    expect(win.startMin).toBe(540);
    expect(win.endMin).toBe(540 + REST_MINUTES);
  });

  test("자정을 넘기는 BE 휴식창은 endMin 이 1440 을 초과한 값을 그대로 반환한다 (호출부 셀 분할용)", () => {
    // 23:00(1380분) 도착, 휴식 종료가 다음날 05:00(300분) — end <= start 이므로 자정 넘김 판정.
    const win = restWindowMinutes(1380, 1380, 300);
    expect(win.fromBe).toBe(true);
    expect(win.startMin).toBe(1380);
    expect(win.endMin).toBe(300 + 1440); // 1740
    expect(win.durationMin).toBe(360); // 6시간
  });

  test("REST_MINUTES 폴백도 자정을 넘기면 1440 을 초과한 endMin 을 그대로 반환한다", () => {
    // ETA 23:00(1380분) + 720분(12h) = 2100분(자정 다음날 11:00) — 폴백 경로는 별도 랩핑 없이 그대로 더한다.
    const win = restWindowMinutes(1380);
    expect(win.endMin).toBe(1380 + REST_MINUTES);
    expect(win.endMin).toBeGreaterThan(1440);
  });

  test("경계값 — 휴식 종료가 정확히 자정(0분, 익일 자정 기준 24:00)이면 자정 넘김으로 처리되어 endMin=1440", () => {
    // restEndAt 이 "00:00"으로 파싱되면 0분 — restStartMin(예: 1380) 보다 작거나 같으므로 +1440.
    const win = restWindowMinutes(1380, 1380, 0);
    expect(win.endMin).toBe(1440);
    expect(win.durationMin).toBe(60);
  });

  test("경계값 — restStartMin 과 restEndMin 이 동일하면(휴식 0분처럼 보이는 입력) 자정 넘김으로 판정되어 24h 휴식으로 계산된다", () => {
    const win = restWindowMinutes(540, 600, 600);
    expect(win.endMin).toBe(600 + 1440);
    expect(win.durationMin).toBe(1440);
  });

  test("restEndMin 이 restStartMin 보다 크면(같은 날 안에서 끝남) 자정 넘김 처리 없이 그대로 차감된다", () => {
    const win = restWindowMinutes(540, 600, 700);
    expect(win.endMin).toBe(700);
    expect(win.durationMin).toBe(100);
  });

  // NOTE: restWindowMinutes 자체는 문자열을 파싱하지 않는다(분 단위 number 만 받음).
  // "파싱 불가 시각 문자열" 방어는 호출부(timeToMinutes)가 NaN 대신 0을 반환해 담당하지만,
  // restWindowMinutes 는 `!= null` 로만 판별하므로 NaN 이 그대로 들어오면 유효한 BE 값으로
  // 오판하고 통과시킨다 — 아래는 그 경계 동작을 문서화한다(버그로 보고, 소스 미수정).
  test("etaMin 이 NaN 이면 폴백 경로에서도 NaN 이 그대로 전파된다(throw 하지 않음)", () => {
    const win = restWindowMinutes(NaN);
    expect(win.fromBe).toBe(false);
    expect(Number.isNaN(win.startMin)).toBe(true);
    expect(Number.isNaN(win.endMin)).toBe(true);
  });

  test("restStartMin/restEndMin 이 NaN 이면 `!= null` 체크를 통과해 fromBe=true 로 오판정된다", () => {
    const win = restWindowMinutes(540, NaN, NaN);
    expect(win.fromBe).toBe(true); // NaN != null 은 true 이므로 BE 값으로 잘못 인정됨
    expect(Number.isNaN(win.endMin)).toBe(true);
    expect(Number.isNaN(win.durationMin)).toBe(true);
  });
});

describe("restHoursLabel", () => {
  test("정수 시간이면 소수점 없이 문자열로 반환한다", () => {
    expect(restHoursLabel(720)).toBe("12");
  });

  test("정수가 아닌 시간이면 소수점 1자리로 반환한다", () => {
    expect(restHoursLabel(810)).toBe("13.5"); // 13.5h
  });

  test("0분이면 0을 반환한다", () => {
    expect(restHoursLabel(0)).toBe("0");
  });
});
