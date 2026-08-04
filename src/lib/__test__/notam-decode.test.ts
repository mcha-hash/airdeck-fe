import { decodeNotam } from "../notam-decode";

// 실제 RKSI NOTAM 원문 (BE /api/v1/aip/notam).
const A1069 =
  "GG RKZZNAXX 280821 RKRRYNYX (A1069/26 NOTAMN " +
  "Q)RKRR/QFMAU/IV/BO/A/000/999/3728N12626E005 A)RKSI B)2607290100 C)2607300900 " +
  "D)29 0100-0900, 30 0000-0900 " +
  "E)TDWR(TERMINAL DOPPLER WEATHER RADAR) NOT AVBL DUE TO WIP)";

describe("decodeNotam — Q라인 항목표 해석", () => {
  // qcodeMean 은 BE 실제 응답 형식 그대로 (ICAO 공식 문구 + " / " 구분자).
  const d = decodeNotam(
    A1069,
    "Meteorological service (specify type) / Not available (specify reason if appropriate)",
  );

  test("헤더 — 번호와 유형", () => {
    expect(d.notamNo).toBe("A1069/26");
    expect(d.kind).toEqual({ ko: "신규", en: "New" });
    expect(d.supersedes).toBeNull();
  });

  test("비행정보구역", () => {
    expect(d.fir).toEqual({ ko: "인천비행정보구역", en: "Incheon FIR" });
  });

  test("QCODE — 원문 코드는 유지하고 qcodeMean 은 매핑되는 조각만 한글을 병기한다", () => {
    expect(d.qcode).toBe("QFMAU");
    expect(d.qcodeMean).toEqual({
      ko: "기상업무(종류 명시) / 사용 불가(사유 명시)",
      en: "Meteorological service (specify type) / Not available (specify reason if appropriate)",
    });
  });

  // 최다 등장 주제. 예전 사전은 축약 키("runway")를 추정으로 넣어 이 값이 매칭되지 않았다.
  test("QCODE — 실측 최빈 조합도 한글로 풀린다", () => {
    const x = decodeNotam(A1069, "Runway (specify runway) / Closed");
    expect(x.qcodeMean?.ko).toBe("활주로(활주로 명시) / 폐쇄");
  });

  // 구분자는 " / " (공백 포함). 맨 "/" 로 자르면 주제 안의 슬래시에 걸려 3조각이 된다.
  test("QCODE — 주제에 슬래시가 들어 있어도 올바로 쪼갠다", () => {
    const x = decodeNotam(A1069, "VOR/DME / Unserviceable");
    expect(x.qcodeMean?.ko).toBe(
      "전방향표지·거리측정시설(VOR/DME) / 사용 불가(고장)",
    );
  });

  test("QCODE — 사전에 없는 조각은 영문 원문을 그대로 남긴다", () => {
    const x = decodeNotam(A1069, "Some Unmapped Topic / Something Else");
    expect(x.qcodeMean).toEqual({
      ko: "Some Unmapped Topic / Something Else",
      en: "Some Unmapped Topic / Something Else",
    });
  });

  test("QCODE — ' / ' 로 정확히 2조각이 아니면 원문을 그대로 양쪽에 둔다", () => {
    const x = decodeNotam(A1069, "형식이 깨진 문구");
    expect(x.qcodeMean).toEqual({
      ko: "형식이 깨진 문구",
      en: "형식이 깨진 문구",
    });
  });

  test("QCODE — qcodeMean 이 없으면 null", () => {
    const x = decodeNotam(A1069);
    expect(x.qcodeMean).toBeNull();
  });

  test("비행방식 — IV 는 조합 표기", () => {
    expect(d.traffic).toEqual({
      ko: "계기비행(IFR) 및 시계비행(VFR)",
      en: "IFR and VFR",
    });
  });

  test("목적 — BO 는 글자별로 풀어 이어 붙인다", () => {
    expect(d.purpose).toEqual({
      ko: "PIB 포함, 항공기 운항",
      en: "PIB entry, Flight operations",
    });
  });

  test("적용범위 · 고도", () => {
    expect(d.scope).toEqual({ ko: "비행장", en: "Aerodrome" });
    expect(d.altitude).toEqual({
      ko: "GND–UNL (지표~무제한)",
      en: "GND–UNL",
    });
  });

  test("고도 — FL 범위는 '비행고도 nnn' 으로 병기한다", () => {
    const r = decodeNotam(
      "(A0001/26 NOTAMN Q)RKRR/QOBCE/IV/M/AE/050/120/3729N12631E005 A)RKSI E)T)",
    );
    expect(r.altitude).toEqual({
      ko: "FL050–FL120 (비행고도 050~비행고도 120)",
      en: "FL050–FL120",
    });
  });

  test("고도 — Q라인에 고도 필드가 없으면 null(파싱 불가 시 안전 동작)", () => {
    const r = decodeNotam("(A0002/26 NOTAMN A)RKSI E)T)");
    expect(r.altitude).toBeNull();
  });

  test("A~E 필드 — 본문에 다음 마커가 섞이지 않는다", () => {
    expect(d.location).toBe("RKSI");
    expect(d.from).toBe("2026-07-29 01:00Z (07-29 10:00 KST)");
    expect(d.to).toBe("2026-07-30 09:00Z (07-30 18:00 KST)");
    expect(d.schedule).toBe("29 0100-0900, 30 0000-0900");
    expect(d.body).toBe(
      "TDWR(TERMINAL DOPPLER WEATHER RADAR) NOT AVBL DUE TO WIP",
    );
  });

  test("교체 NOTAM 은 원본 번호를 집어낸다", () => {
    const r = decodeNotam(
      "(A0959/26 NOTAMR A0924/26 Q)RKRR/QOBCE/IV/M/AE/000/005/3729N12631E005 " +
        "A)RKSI B)2607060024 C)2607221600 E)TEMP OBST)",
    );
    expect(r.notamNo).toBe("A0959/26");
    expect(r.kind).toEqual({ ko: "교체", en: "Replace" });
    expect(r.supersedes).toBe("A0924/26");
    expect(r.scope).toEqual({
      ko: "비행장, 항로",
      en: "Aerodrome, En-route",
    });
  });

  test("사전에 없는 글자는 원문자를 남긴다", () => {
    const x = decodeNotam("(X0001/26 NOTAMN Q)RKRR/QXXXX/Z/BZ/A/000/999/0000N00000E001 E)T)");
    expect(x.traffic?.ko).toBe("Z");
    expect(x.purpose?.ko).toBe("PIB 포함, Z");
  });

  test("Q라인·헤더가 없어도 죽지 않는다", () => {
    const empty = decodeNotam("");
    expect(empty.notamNo).toBe("");
    expect(empty.fir).toBeNull();
    expect(empty.traffic).toBeNull();
  });
});
