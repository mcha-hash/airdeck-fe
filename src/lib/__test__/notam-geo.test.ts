import {
  buildNotamFeatures,
  isNotamActive,
  notamActiveWindow,
  notamAirspaceKey,
  parseAirspaceKey,
} from "../notam-geo";

// 픽스처는 실제 RKSI AIP NOTAM 원문(BE /api/v1/aip/notam) 에서 발췌.
const FLIGHT_DATE = "2026-07-29";

// UTC 구간 헬퍼 — D) 는 UTC 기준이라 테스트도 UTC 로 지정한다.
const utc = (from: string, to: string) => ({
  fromMs: Date.parse(`2026-07-${from}Z`),
  toMs: Date.parse(`2026-07-${to}Z`),
});

describe("notamActiveWindow — 운항일·시각 → UTC 판정 구간", () => {
  test('BE 직렬화 "HH:mm:ss" 를 받아도 구간이 산출된다', () => {
    const w = notamActiveWindow(FLIGHT_DATE, "09:00:00", "11:00:00");
    expect(w).not.toBeNull();
    expect(w!.fromMs).toBe(Date.parse("2026-07-29T00:00:00Z")); // 09:00 KST
    expect(w!.toMs).toBe(Date.parse("2026-07-29T02:00:00Z"));
  });

  test('폼 입력 "HH:mm" 도 동일한 구간을 낸다', () => {
    expect(notamActiveWindow(FLIGHT_DATE, "09:00", "11:00")).toEqual(
      notamActiveWindow(FLIGHT_DATE, "09:00:00", "11:00:00"),
    );
  });

  test("etd/eta 누락 시 운항일 종일로 폴백", () => {
    const w = notamActiveWindow(FLIGHT_DATE);
    expect(w!.fromMs).toBe(Date.parse("2026-07-28T15:00:00Z")); // 당일 00:00 KST
  });

  test("eta < etd 면 익일 도착으로 본다", () => {
    const w = notamActiveWindow(FLIGHT_DATE, "23:00", "01:30")!;
    expect(w.toMs - w.fromMs).toBe(2.5 * 60 * 60_000);
  });

  test("flightDate 없거나 시각이 깨졌으면 null (필터 없음)", () => {
    expect(notamActiveWindow(null, "09:00")).toBeNull();
    expect(notamActiveWindow(FLIGHT_DATE, "abc", "11:00")).toBeNull();
  });
});

describe("isNotamActive — B)~C) 유효구간", () => {
  // A0956/26 — TXL R23·R24 제한. D) 없음.
  const noD = "A0956/26 NOTAMN Q)... A)RKSI B)2607060100 C)2607311500 E)TXL";

  test("D) 없으면 유효구간만으로 판정", () => {
    const w = utc("29T00:00", "29T23:59");
    expect(isNotamActive(noD, w.fromMs, w.toMs)).toBe(true);
    expect(
      isNotamActive(noD, Date.parse("2026-08-01T00:00Z"), Date.parse("2026-08-01T23:59Z")),
    ).toBe(false);
  });

  test("C)PERM 은 영구 유효", () => {
    const perm = "X0001/26 NOTAMN B)2601010000 C)PERM E)TEST";
    expect(isNotamActive(perm, Date.parse("2030-01-01T00:00Z"), Date.parse("2030-01-01T01:00Z"))).toBe(true);
  });
});

describe("isNotamActive — D) 일별 활동시간", () => {
  // G4035/26 — GPS RAIM. 하루에 슬롯 2개(공백 구분), 29일은 0840-0846 6분만 유효.
  const g4035 =
    "G4035/26 NOTAMN Q)RKRR/QGAXX/I/NBO/A/000/999/3728N12626E005 A)RKSI " +
    "B)2607270848 C)2607290846 D)27 0848-0853 0907-0934, 28 0844-0849 0903-0930, 29 0840-0846 " +
    "E)GPS RAIM OUTAGES PREDICTED FOR NPA";

  test("유효구간 안이어도 D) 슬롯 밖이면 제외", () => {
    // 7/29 09:00~12:00 KST = 00:00~03:00Z — 29일 슬롯(0840-0846)과 무교집합
    const w = notamActiveWindow(FLIGHT_DATE, "09:00:00", "12:00:00")!;
    expect(isNotamActive(g4035, w.fromMs, w.toMs)).toBe(false);
  });

  test("D) 슬롯과 겹치면 표시", () => {
    // 7/29 17:30~18:00 KST = 08:30~09:00Z — 0840-0846 포함
    const w = notamActiveWindow(FLIGHT_DATE, "17:30:00", "18:00:00")!;
    expect(isNotamActive(g4035, w.fromMs, w.toMs)).toBe(true);
  });

  test("한 일자의 두 번째 슬롯도 검사한다", () => {
    // 27일 두 번째 슬롯 0907-0934 만 겹치는 구간
    expect(
      isNotamActive(g4035, Date.parse("2026-07-27T09:10:00Z"), Date.parse("2026-07-27T09:20:00Z")),
    ).toBe(true);
    // 두 슬롯 사이 공백(0853-0907)
    expect(
      isNotamActive(g4035, Date.parse("2026-07-27T08:55:00Z"), Date.parse("2026-07-27T09:00:00Z")),
    ).toBe(false);
  });

  // G3224/26 — 월 경계 교차. 원문이 월명을 직접 명시한다.
  const g3224 =
    "G3224/26 NOTAMN A)RKSI B)2606301100 C)2607011120 " +
    "D)JUN 30 1100-1124, JUL 01 1055-1120 E)GPS RAIM OUTAGES PREDICTED FOR NPA";

  test("월명 접두 + 월 경계 교차를 올바른 달로 해석", () => {
    expect(
      isNotamActive(g3224, Date.parse("2026-06-30T11:10:00Z"), Date.parse("2026-06-30T11:15:00Z")),
    ).toBe(true);
    expect(
      isNotamActive(g3224, Date.parse("2026-07-01T11:00:00Z"), Date.parse("2026-07-01T11:10:00Z")),
    ).toBe(true);
    // 6/30 의 슬롯 시각을 7/1 에 적용하면 안 된다 (7/1 슬롯은 1055-1120 이므로 1121~ 은 밖)
    expect(
      isNotamActive(g3224, Date.parse("2026-07-01T11:21:00Z"), Date.parse("2026-07-01T11:23:00Z")),
    ).toBe(false);
  });

  test("미지원 D) 문법은 폴백 — 유효구간만으로 표시 유지", () => {
    const weekday = "X0002/26 NOTAMN B)2607010000 C)2607311500 D)MON-FRI 0900-1700 E)TEST";
    const sunrise = "X0003/26 NOTAMN B)2607010000 C)2607311500 D)SR-SS E)TEST";
    const w = notamActiveWindow(FLIGHT_DATE, "03:00:00", "04:00:00")!;
    expect(isNotamActive(weekday, w.fromMs, w.toMs)).toBe(true);
    expect(isNotamActive(sunrise, w.fromMs, w.toMs)).toBe(true);
  });

  test("자정 넘김·역전 슬롯도 폴백 — 조용히 false 가 되지 않는다", () => {
    const overnight = "X0004/26 NOTAMN B)2607010000 C)2607311500 D)29 2200-0200 E)TEST";
    const w = notamActiveWindow(FLIGHT_DATE, "09:00:00", "12:00:00")!;
    expect(isNotamActive(overnight, w.fromMs, w.toMs)).toBe(true);
  });

  test("D) 가 있어도 유효구간 밖이면 제외 (D) 가 구간을 넓히지 않는다)", () => {
    expect(
      isNotamActive(g4035, Date.parse("2026-08-15T08:40:00Z"), Date.parse("2026-08-15T08:46:00Z")),
    ).toBe(false);
  });
});

describe("buildNotamFeatures — 공역 key", () => {
  // 지도 클릭 시 이 key 로 하이라이트 대상 원을 지정하므로, 같은 공역이면 같아야 하고
  // 다른 공역이면 달라야 한다.
  const notam = (notamNo: string, coords: string) => ({
    notamNo,
    location: "RKSI",
    // Q) 파싱은 줄 단위라 실제 원문처럼 필드를 줄바꿈으로 나눈다.
    fullText:
      `${notamNo} NOTAMN\nQ)RKRR/QCMAS/IV/M/A/000/999/${coords}\n` +
      "A)RKSI B)2607010000 C)2607311500\nE)TEST",
  });

  test("좌표·반경이 같은 NOTAM 은 원 1개로 묶이고 key 도 1개", () => {
    const feats = buildNotamFeatures(
      [notam("A0001/26", "3733N12648E005"), notam("A0002/26", "3733N12648E005")],
      null,
    );
    expect(feats).toHaveLength(1);
    expect(feats[0].properties.count).toBe("2");
    expect(feats[0].properties.key).toBeTruthy();
  });

  test("목록에서 계산한 key 가 지도 feature 의 key 와 일치한다", () => {
    // 이 둘이 어긋나면 목록→지도 강조가 조용히 아무것도 안 하게 된다.
    const n = notam("A0001/26", "3733N12648E005");
    const feats = buildNotamFeatures([n], null);
    expect(notamAirspaceKey(n)).toBe(feats[0].properties.key);
  });

  test("key 를 되돌리면 중심·반경이 나온다 (지도 카메라 이동용)", () => {
    const key = notamAirspaceKey(notam("A0001/26", "3733N12648E005"))!;
    const g = parseAirspaceKey(key)!;
    expect(g.lat).toBeCloseTo(37 + 33 / 60, 3);
    expect(g.lon).toBeCloseTo(126 + 48 / 60, 3);
    expect(g.radiusM).toBe(5 * 1852);
  });

  test("Q라인 좌표가 없으면 key 가 null — 지도에 원이 없는 NOTAM", () => {
    expect(
      notamAirspaceKey({ notamNo: "X1/26", fullText: "X1/26 NOTAMN\nE)NO Q LINE" }),
    ).toBeNull();
  });

  test("좌표나 반경이 다르면 key 가 서로 다르다", () => {
    const feats = buildNotamFeatures(
      [
        notam("A0001/26", "3733N12648E005"),
        notam("A0002/26", "3540N12820E010"), // 다른 좌표
        notam("A0003/26", "3733N12648E010"), // 같은 좌표·다른 반경
      ],
      null,
    );
    const keys = feats.map((f) => f.properties.key);
    expect(new Set(keys).size).toBe(3);
  });
});
