import { decodeNotam } from "../notam-decode";

// 실제 RKSI NOTAM 원문 (BE /api/v1/aip/notam).
const A1069 =
  "GG RKZZNAXX 280821 RKRRYNYX (A1069/26 NOTAMN " +
  "Q)RKRR/QFMAU/IV/BO/A/000/999/3728N12626E005 A)RKSI B)2607290100 C)2607300900 " +
  "D)29 0100-0900, 30 0000-0900 " +
  "E)TDWR(TERMINAL DOPPLER WEATHER RADAR) NOT AVBL DUE TO WIP)";

describe("decodeNotam — Q라인 항목표 해석", () => {
  const d = decodeNotam(A1069, "Meteorological service / Not available");

  test("헤더 — 번호와 유형", () => {
    expect(d.notamNo).toBe("A1069/26");
    expect(d.kind).toEqual({ ko: "신규", en: "New" });
    expect(d.supersedes).toBeNull();
  });

  test("비행정보구역", () => {
    expect(d.fir).toEqual({ ko: "인천비행정보구역", en: "Incheon FIR" });
  });

  test("QCODE 는 한글화하지 않고 BE 영문 의미를 그대로 쓴다", () => {
    expect(d.qcode).toBe("QFMAU");
    expect(d.qcodeMean).toBe("Meteorological service / Not available");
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
    expect(d.altitude).toBe("GND–UNL");
  });

  test("A~E 필드 — 본문에 다음 마커가 섞이지 않는다", () => {
    expect(d.location).toBe("RKSI");
    expect(d.from).toBe("2026-07-29 01:00Z");
    expect(d.to).toBe("2026-07-30 09:00Z");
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
