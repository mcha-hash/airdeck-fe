import {
  buildNotamFeatures,
  conflictingOnly,
  dedupeNotamBody,
  fmtAltitude,
  fmtAltitudeKo,
  isNotamActive,
  parseBoundedPolygons,
  polygonBounds,
  notamActiveWindow,
  notamAirspaceKey,
  notamBodyText,
  parseAirspaceKey,
  summarizeAipNotam,
} from "../notam-geo";

// 픽스처는 실제 RKSI AIP NOTAM 원문(BE /api/v1/aip/notam) 에서 발췌.
const FLIGHT_DATE = "2026-07-29";

// UTC 구간 헬퍼 — D) 는 UTC 기준이라 테스트도 UTC 로 지정한다.
const utc = (from: string, to: string) => ({
  fromMs: Date.parse(`2026-07-${from}Z`),
  toMs: Date.parse(`2026-07-${to}Z`),
});

describe("fmtAltitudeKo — 고도대 한글 병기", () => {
  test("GND–UNL", () => {
    expect(fmtAltitudeKo(0, 999)).toBe("GND–UNL (지표~무제한)");
  });

  test("FL 범위", () => {
    expect(fmtAltitudeKo(50, 120)).toBe("FL050–FL120 (비행고도 050~비행고도 120)");
  });

  test("fmtAltitude 원문(영문) 은 그대로 유지된다", () => {
    expect(fmtAltitude(0, 999)).toBe("GND–UNL");
  });

  test("파싱 불가(NaN) 입력은 빈 문자열로 안전하게 처리한다", () => {
    expect(fmtAltitudeKo(Number.NaN, Number.NaN)).toBe("");
  });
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
  // 본문은 notamNo 로 서로 다르게 둔다 — 같은 공역·같은 본문은 재발행분으로 접히므로
  // (dedupeNotamBody) 여기서 검증하려는 "공역 그룹핑"과 섞이지 않게 한다.
  const notam = (notamNo: string, coords: string) => ({
    notamNo,
    location: "RKSI",
    // Q) 파싱은 줄 단위라 실제 원문처럼 필드를 줄바꿈으로 나눈다.
    fullText:
      `${notamNo} NOTAMN\nQ)RKRR/QCMAS/IV/M/A/000/999/${coords}\n` +
      `A)RKSI B)2607010000 C)2607311500\nE)TEST ${notamNo}`,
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

// BE 안내(2026-07-30): 본문은 ecode 를 우선 쓰고 비어 있으면 qcodeMean 으로 대체한다.
// 폴백이 없으면 ecode 가 빈 NOTAM 이 목록·지도·브리핑 PDF 에서 본문 없이 렌더된다.
describe("notamBodyText / summarizeAipNotam — 본문 폴백", () => {
  test("ecode 가 있으면 그대로 쓴다", () => {
    expect(notamBodyText({ ecode: "RWY 15L/33R CLSD", qcodeMean: "활주로 폐쇄" })).toBe(
      "RWY 15L/33R CLSD",
    );
  });

  test("ecode 가 비면 qcodeMean 으로 대체한다", () => {
    expect(notamBodyText({ ecode: "", qcodeMean: "활주로 폐쇄" })).toBe("활주로 폐쇄");
    expect(notamBodyText({ qcodeMean: "활주로 폐쇄" })).toBe("활주로 폐쇄");
    expect(notamBodyText({ ecode: "   ", qcodeMean: "활주로 폐쇄" })).toBe("활주로 폐쇄");
  });

  test("둘 다 없으면 빈 문자열", () => {
    expect(notamBodyText({})).toBe("");
  });

  test("요약 — ecode 가 있으면 분류(category)와 본문이 각각 채워진다", () => {
    const s = summarizeAipNotam({
      notamNo: "A1069/26",
      location: "RKSI",
      ecode: "TDWR NOT AVBL",
      qcodeMean: "기상 장비 사용 불가",
    });
    expect(s.text).toBe("TDWR NOT AVBL");
    expect(s.category).toBe("기상 장비 사용 불가");
  });

  test("요약 — qcodeMean 으로 폴백되면 category 를 비워 중복 표시를 막는다", () => {
    const s = summarizeAipNotam({
      notamNo: "A1069/26",
      location: "RKSI",
      qcodeMean: "기상 장비 사용 불가",
    });
    expect(s.text).toBe("기상 장비 사용 불가");
    // 같은 문자열이 분류 줄과 본문 줄에 두 번 찍히면 안 된다.
    expect(s.category).toBe("");
  });
});

// BE 경로 저촉 조회는 거리로만 목록을 만들고 시각·항목종류는 conflict 플래그로만 알린다.
// 실측(RKSS→RKPC, corridorNm=30): 204건 중 참고 114건, 저촉 90건 중 64건이 같은 GPS RAIM 문구.
describe("conflictingOnly / dedupeNotamBody — 경로 저촉 응답 정리", () => {
  const raim = (notamNo: string, start: string, conflict = true) => ({
    notamNo,
    location: "RKSS",
    effectiveStart: start,
    conflict,
    // 본문 비교는 ecode 기준(notamBodyText) — fullText 가 아니다.
    ecode: "GPS RAIM OUTAGES NEW NOTAM TO FLW",
    fullText:
      `${notamNo} NOTAMN\nQ)RKRR/QGAXX/IV/M/A/000/999/3733N12648E005\n` +
      "A)RKSS B)2608010000 C)2608312359\nE)GPS RAIM OUTAGES NEW NOTAM TO FLW",
  });

  test("참고(conflict=false)는 걷어내고 판정 없는 건(undefined)은 남긴다", () => {
    const kept = conflictingOnly([
      raim("A1/26", "2608010000", true),
      raim("A2/26", "2608020000", false),
      { notamNo: "A3/26", fullText: "A3/26 NOTAMN\nE)FIR 조회분" },
    ]);
    expect(kept.map((n) => n.notamNo)).toEqual(["A1/26", "A3/26"]);
  });

  test("같은 공항·본문·공역의 재발행분은 1건으로 접히고 총 건수를 알려준다", () => {
    const r = dedupeNotamBody([
      raim("A1/26", "2608010000"),
      raim("A2/26", "2608020000"),
      raim("A3/26", "2608030000"),
    ]);
    expect(r.items).toHaveLength(1);
    // 유효개시가 가장 늦은 건이 대표로 남는다.
    expect(r.items[0].notamNo).toBe("A3/26");
    expect(r.counts.get("A3/26")).toBe(3);
  });

  test("본문이 같아도 공역이 다르면 접히지 않는다 — 지도 원이 사라지면 안 된다", () => {
    const a = raim("A1/26", "2608010000");
    const b = {
      ...raim("A2/26", "2608020000"),
      fullText: a.fullText.replace("3733N12648E005", "3540N12820E010"),
    };
    expect(dedupeNotamBody([a, b]).items).toHaveLength(2);
  });

  test("중복이 없으면 dupCount 는 1", () => {
    const r = dedupeNotamBody([raim("A1/26", "2608010000")]);
    expect(r.counts.get("A1/26")).toBe(1);
  });

  test("본문을 알 수 없으면(ecode·qcodeMean 둘 다 빔) 접지 않는다", () => {
    // "모름"을 "같음"으로 취급하면 서로 다른 NOTAM 이 조용히 사라진다.
    const bare = (notamNo: string) => ({
      notamNo,
      location: "RKSS",
      fullText: `${notamNo} NOTAMN\nQ)RKRR/QGAXX/IV/M/A/000/999/3733N12648E005\nE)X`,
    });
    expect(dedupeNotamBody([bare("A1/26"), bare("A2/26")]).items).toHaveLength(2);
  });
});

// Q라인은 "중심+반경" 근사치(실측 92.8%가 5NM 고정값)라, E) 본문에 실제 구역이 적힌
// 건은 그 형상으로 그린다. 픽스처는 라이브 RKRR 데이터의 실제 원문에서 발췌.
describe("parseBoundedPolygons — E) 본문 다각형", () => {
  test("BOUNDED BY 좌표열을 링으로 읽고 첫 점으로 닫는다", () => {
    // A1026/26 실제 원문 (RKJB 활주로 공사)
    const rings = parseBoundedPolygons(
      "RWY 19 WIP IN AREA BOUNDED BY 350011.20N1262256.34E-350014.89N1262256.31E" +
        "-350014.90N1262259.23E-350011.22N1262259.26E-350011.20N1262256.34E",
    );
    expect(rings).toHaveLength(1);
    // 원문이 첫 점을 반복하므로 5점 그대로.
    expect(rings[0]).toHaveLength(5);
    expect(rings[0][0]).toEqual(rings[0][rings[0].length - 1]);
    const b = polygonBounds(rings[0]);
    expect(b.lat).toBeCloseTo(35.0035, 3);
    expect(b.lon).toBeCloseTo(126.3826, 3);
    // Q라인 5NM(9260m) 이 아니라 실제 수십 m 규모여야 한다.
    expect(b.radiusM).toBeLessThan(200);
  });

  test("줄바꿈이 좌표 토큰을 쪼개도 읽는다", () => {
    // 실데이터는 68자 근처에서 줄바꿈되며 "345 843.76N" 처럼 토큰 한가운데가 갈린다.
    const rings = parseBoundedPolygons(
      "RWY 01 WIP IN AREA BOUNDED BY 345843.74N1262257.06E-345847.43N1262257.03E" +
        "-345847.44N1262259.90E-345 843.76N1262259.87E-345843.74N1262257.06E",
    );
    expect(rings).toHaveLength(1);
    expect(rings[0]).toHaveLength(5);
  });

  test("번호 목록·공백 구분자도 읽는다", () => {
    // A0905/26 형태 — "1. <좌표> 2. <좌표>" 에 위경도 사이 공백까지 섞인다.
    const rings = parseBoundedPolygons(
      "WIP IN AREA BOUNDED BY 1. 345839.64N 1262251.89E 2. 345839.64N 1262300.25E " +
        "3. 345835.00N 1262300.25E",
    );
    expect(rings[0]).toHaveLength(4); // 3점 + 닫는 점
  });

  test("한국 FIR 밖 좌표가 섞이면 그 구간을 통째로 버린다 → 원 폴백", () => {
    // 고도·주파수 숫자열을 좌표로 오인하면 엉뚱한 위치에 그려진다. 경계 검증이 방어선.
    expect(
      parseBoundedPolygons(
        "AREA BOUNDED BY 350011.20N1262256.34E-500011.20N1262256.34E-350014.90N1262259.23E",
      ),
    ).toEqual([]);
  });

  test("좌표가 3개 미만이면 다각형으로 보지 않는다", () => {
    expect(
      parseBoundedPolygons("AREA BOUNDED BY 350011.20N1262256.34E-350014.89N1262256.31E"),
    ).toEqual([]);
  });

  test("BOUNDED BY 가 없으면 빈 배열 — 대다수 NOTAM 은 Q라인 원만 쓴다", () => {
    expect(parseBoundedPolygons("GPS RAIM OUTAGES NEW NOTAM TO FLW")).toEqual([]);
    expect(parseBoundedPolygons(undefined)).toEqual([]);
  });

  test("buildNotamFeatures 가 다각형 건은 실제 형상으로, 나머지는 원으로 낸다", () => {
    const poly = {
      notamNo: "A1026/26",
      location: "RKJB",
      ecode:
        "RWY 19 WIP IN AREA BOUNDED BY 350011.20N1262256.34E-350014.89N1262256.31E" +
        "-350014.90N1262259.23E-350011.22N1262259.26E-350011.20N1262256.34E",
      fullText:
        "A1026/26 NOTAMN\nQ)RKRR/QMAHW/IV/M/A/000/999/3500N12622E005\nA)RKJB\nE)X",
    };
    const circle = {
      notamNo: "A9999/26",
      location: "RKJB",
      ecode: "TWY CLSD",
      fullText:
        "A9999/26 NOTAMN\nQ)RKRR/QMXLC/IV/M/A/000/999/3500N12622E005\nA)RKJB\nE)Y",
    };
    const feats = buildNotamFeatures([poly, circle], null);
    const shapes = feats.map((f) => f.properties.shape).sort();
    expect(shapes).toEqual(["circle", "polygon"]);
    // 다각형 건이 원 그룹에 흡수되지 않고 자기 형상을 갖는다.
    const p = feats.find((f) => f.properties.shape === "polygon")!;
    expect(p.geometry.coordinates[0]).toHaveLength(5);
    // 좌표 없는 건은 원으로 남아 누락되지 않는다.
    expect(feats.find((f) => f.properties.shape === "circle")).toBeTruthy();
  });
});

// 지도 fill-opacity 가 반경 기반 interpolate 를 쓰므로(대반경 원이 배경 틴트처럼 읽히는 것 방지),
// 모든 feature 에 radiusM 이 채워져 있어야 한다. 빠지면 to-number 폴백 0 → 최솟값 stop 으로 굳는다.
describe("NotamFeatureProps.radiusM — 반경 기반 fill 근거", () => {
  const at = (notamNo: string, coords: string, ecode: string) => ({
    notamNo,
    location: "RKSI",
    ecode,
    fullText:
      `${notamNo} NOTAMN\nQ)RKRR/QCMAS/IV/M/A/000/999/${coords}\n` +
      `A)RKSI B)2607010000 C)2607311500\nE)${ecode}`,
  });

  test("원 feature 의 radiusM 은 Q라인 반경(m)", () => {
    const feats = buildNotamFeatures([at("A0001/26", "3733N12648E005", "X")], null);
    expect(feats[0].properties.radiusM).toBe(String(5 * 1852));
    expect(feats[0].properties.shape).toBe("circle");
  });

  test("60NM 대반경도 그대로 실린다", () => {
    const feats = buildNotamFeatures([at("A0002/26", "3733N12648E060", "Y")], null);
    expect(feats[0].properties.radiusM).toBe(String(60 * 1852));
  });

  test("다각형 feature 에도 radiusM(외접반경)이 채워진다", () => {
    const feats = buildNotamFeatures(
      [
        at(
          "A0003/26",
          "3500N12622E005",
          "AREA BOUNDED BY 350011.20N1262256.34E-350014.89N1262256.31E" +
            "-350014.90N1262259.23E-350011.20N1262256.34E",
        ),
      ],
      null,
    );
    expect(feats[0].properties.shape).toBe("polygon");
    const r = Number(feats[0].properties.radiusM);
    expect(Number.isFinite(r)).toBe(true);
    // Q라인 5NM(9260m) 이 아니라 실제 수십 m 규모여야 한다.
    expect(r).toBeGreaterThan(0);
    expect(r).toBeLessThan(500);
  });

  test("모든 feature 가 radiusM 을 갖는다 (누락 시 fill 이 최솟값으로 굳음)", () => {
    const feats = buildNotamFeatures(
      [
        at("A0004/26", "3733N12648E005", "P"),
        at("A0005/26", "3540N12820E025", "Q"),
      ],
      null,
    );
    expect(feats).toHaveLength(2);
    for (const f of feats) expect(f.properties.radiusM).toMatch(/^\d+$/);
  });
});
