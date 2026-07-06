import {
  eetFromEtdEta,
  minutesToHHmm,
  buildAtsFplTelegram,
  type AtsFplInput,
} from "../flightplan-icao";

describe("eetFromEtdEta — ETD→ETA 구간 EET", () => {
  test("정상 구간 (HH:mm)", () => {
    expect(eetFromEtdEta("07:00", "07:30")).toBe("0030");
    expect(eetFromEtdEta("09:20", "10:35")).toBe("0115");
  });
  test("초 포함/콜론 무관", () => {
    expect(eetFromEtdEta("07:00:00", "08:00:00")).toBe("0100");
  });
  test("자정 넘김 보정", () => {
    expect(eetFromEtdEta("23:30", "00:15")).toBe("0045");
  });
  test("파싱 불가 → 빈 문자열", () => {
    expect(eetFromEtdEta(null, "07:00")).toBe("");
    expect(eetFromEtdEta("07:00", undefined)).toBe("");
  });
});

describe("minutesToHHmm", () => {
  test("자리수 패딩", () => {
    expect(minutesToHHmm(5)).toBe("0005");
    expect(minutesToHHmm(140)).toBe("0220");
    expect(minutesToHHmm(0)).toBe("0000");
  });
});

describe("buildAtsFplTelegram — 단일레그", () => {
  const single: AtsFplInput = {
    callsign: "HL9609",
    flightRules: "V",
    flightType: "G",
    aircraftModel: "AW139",
    departureAerodrome: "ZZZZ",
    departureTime: "00:20",
    cruisingSpeed: "N0130",
    cruisingLevel: "VFR",
    route: "DCT",
    destinationAerodrome: "ZZZZ",
    totalEet: "0220",
    regMark: "HL9609",
    operator: "K-AVIATION",
    endurance: "0300",
    personsOnBoard: 2,
    pilotInCommand: "HYEON KYEONG CHUL",
  };

  test("(FPL 본문 조립 + P/ 3자리 zero-pad + 닫는 괄호", () => {
    const t = buildAtsFplTelegram(single);
    expect(t).toContain("(FPL-HL9609-VG");
    expect(t).toContain("-AW139");
    expect(t).toContain("-ZZZZ0020");
    expect(t).toContain("-N0130VFR DCT");
    expect(t).toContain("-ZZZZ0220");
    expect(t).toContain("REG/HL9609 OPR/K-AVIATION");
    expect(t).toContain("P/002"); // zero-pad
    expect(t).toContain("C/HYEON KYEONG CHUL");
    expect(t.trimEnd().endsWith(")")).toBe(true);
  });

  test("헤더 — 값 있는 줄만 출력", () => {
    const t = buildAtsFplTelegram({
      ...single,
      header: {
        inputTime: "2026-06-19 07:34:06",
        channelId: "CVA5391",
        aftnPriority: "FF",
        aftnAddresses: ["RKRRZQZX", "RKSSZPZX"],
        filingDtg: "182234",
        originator: "RKSSKAAO",
      },
    });
    expect(t).toContain("ATS 비행계획서");
    expect(t).toContain("Input Time : 2026-06-19 07:34:06");
    expect(t).toContain("CVA5391");
    expect(t).toContain("FF RKRRZQZX RKSSZPZX");
    expect(t).toContain("182234 RKSSKAAO");
  });

  test("AFTN 주소 없으면 우선순위 줄 생략", () => {
    const t = buildAtsFplTelegram({ ...single, header: { aftnPriority: "FF" } });
    expect(t).not.toContain("FF ");
  });
});

describe("buildAtsFplTelegram — 다중레그 (샘플 재현)", () => {
  // 김포(ZZZZ)→수원(RKBE)→구미(RKTV)→수원(RKBE)→김포(ZZZZ) 4구간
  const multi: AtsFplInput = {
    callsign: "HL9609",
    flightRules: "V",
    flightType: "G",
    aircraftModel: "AW139",
    departureAerodrome: "ZZZZ",
    departureTime: "00:20",
    cruisingSpeed: "N0130",
    cruisingLevel: "VFR",
    regMark: "HL9609",
    operator: "K-AVIATION",
    legs: [
      { fromCode: "ZZZZ", toCode: "RKBE", segmentEet: "0015", cumulativeEet: "0040", paxCount: undefined },
      { fromCode: "RKBE", toCode: "RKTV", segmentEet: "0045", cumulativeEet: "0130", paxCount: 7 },
      { fromCode: "RKTV", toCode: "RKBE", segmentEet: "0045", cumulativeEet: "0220", paxCount: 1 },
      { fromCode: "RKBE", toCode: "ZZZZ", segmentEet: "0000", cumulativeEet: "0220", paxCount: undefined },
    ],
    pointDescriptions: [
      { code: "ZZZZ", text: "GIMPO KOREANAIR OC RAMP" },
      { code: "RKBE", text: "SAMSUNG SUWON ELECTRONICS HELIPAD" },
      { code: "RKTV", text: "SAMSUNG ELECTRONICS GUMI 2ND CLASS D HELIPAD" },
    ],
    endurance: "0300",
    personsOnBoard: 2,
    eetUncertain: true,
  };

  test("Field 15 구간줄 + 들여쓰기 + 종단 DCT", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("-N0130VFR DCT RKBE0015/0040");
    expect(t).toContain("     DCT RKTV0045/0130");
    expect(t).toContain("     DCT RKBE0045/0220");
    expect(t).toContain("     DCT");
  });

  test("Field 16 목적지 + 총 EET (마지막 leg 도착지/누적)", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("-ZZZZ0220");
  });

  test("Field 18 지점설명 다중줄 + 구간 PAX", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("ZZZZ/GIMPO KOREANAIR OC RAMP");
    expect(t).toContain("RKBE/SAMSUNG SUWON ELECTRONICS HELIPAD");
    expect(t).toContain("PAX/RKBE-RKTV 7RKTV-RKBE 1");
  });

  test("구간 EET 파생 주석(확인필요)", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("SOP 확인 필요");
  });
});
