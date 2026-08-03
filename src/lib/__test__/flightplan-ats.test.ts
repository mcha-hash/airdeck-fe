import {
  eetFromEtdEta,
  minutesToHHmm,
  kstTimeToUtc,
  buildIcaoFplMessage,
  buildAtsFplTelegram,
  type AtsFplInput,
} from "../flightplan-icao";
import { FLIGHTPLAN_DEFAULTS } from "../flightplan-defaults";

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

describe("kstTimeToUtc — KST → UTC EOBT 변환 (Item 13b)", () => {
  test("09:00 KST → 0000Z, 날짜 이동 없음", () => {
    expect(kstTimeToUtc("09:00")).toEqual({ hhmm: "0000", dayOffset: 0 });
  });
  test("09:00 이전 출발은 UTC 로 전날 자정을 넘겨 dayOffset=-1", () => {
    expect(kstTimeToUtc("00:20")).toEqual({ hhmm: "1520", dayOffset: -1 });
    expect(kstTimeToUtc("08:59")).toEqual({ hhmm: "2359", dayOffset: -1 });
  });
  test("09:00 이후 출발은 당일 UTC, dayOffset=0", () => {
    expect(kstTimeToUtc("23:30")).toEqual({ hhmm: "1430", dayOffset: 0 });
  });
  test("값 없음/파싱 불가 → 빈 값", () => {
    expect(kstTimeToUtc(undefined)).toEqual({ hhmm: "", dayOffset: 0 });
    expect(kstTimeToUtc(null)).toEqual({ hhmm: "", dayOffset: 0 });
  });
});

describe("buildIcaoFplMessage — EOBT UTC 변환 + DOF 하루 당김", () => {
  test("09:00 이전 KST 출발 → EOBT 는 전날 UTC, DOF/ 도 하루 당김", () => {
    const msg = buildIcaoFplMessage({
      callsign: "HL9610",
      departureAerodrome: "ZZZZ",
      departureTime: "08:00", // KST
      destinationAerodrome: "ZZZZ",
      dof: "2026-08-03",
    });
    expect(msg).toContain("-ZZZZ2300"); // 08:00 KST - 9h = 23:00Z(전날)
    expect(msg).toContain("DOF/260802"); // 2026-08-03 → 하루 당겨 08-02
  });

  test("09:00 이후 KST 출발 → DOF 날짜 그대로", () => {
    const msg = buildIcaoFplMessage({
      callsign: "HL9610",
      departureAerodrome: "ZZZZ",
      departureTime: "10:00", // KST
      destinationAerodrome: "ZZZZ",
      dof: "2026-08-03",
    });
    expect(msg).toContain("-ZZZZ0100"); // 10:00 KST - 9h = 01:00Z(당일)
    expect(msg).toContain("DOF/260803");
  });
});

describe("buildAtsFplTelegram — 단일레그", () => {
  const single: AtsFplInput = {
    callsign: "HL9609",
    flightRules: "V",
    flightType: "G",
    aircraftModel: "AW139",
    departureAerodrome: "ZZZZ",
    departureTime: "00:20", // KST — 09:00 이전이라 UTC 는 전날로 넘어감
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

  test("(FPL 본문 조립 + EOBT UTC 변환 + P/ 3자리 zero-pad + 닫는 괄호", () => {
    const t = buildAtsFplTelegram(single);
    expect(t).toContain("(FPL-HL9609-VG");
    expect(t).toContain("-AW139");
    expect(t).toContain("-ZZZZ1520"); // 00:20 KST → 15:20Z(전날)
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

  // 단일레그도 legs 를 1건 넘기는 실제 호출부(schedule-fpl-tab.tsx) 구조와 동일하게 지점
  // 평문설명·PAX/ 는 leg 수와 무관하게 동일 규칙 적용(승객 있는 구간만 표기).
  test("legs 1건 — 지점 평문설명 + PAX/ 도 다중레그와 동일 규칙 적용", () => {
    const t = buildAtsFplTelegram({
      ...single,
      departureName: "GIMPO KOREANAIR OC CAMP",
      legs: [
        {
          toCode: "RKBE",
          segmentEet: "0015",
          toName: "SAMSUNG ELECTRONICS SUWON HELIPAD",
          passengerCount: 3,
        },
      ],
    });
    expect(t).toContain("ZZZZ/GIMPO KOREANAIR OC CAMP");
    expect(t).toContain("RKBE/SAMSUNG ELECTRONICS SUWON HELIPAD");
    expect(t).toContain("PAX/ZZZZ-RKBE 3");
  });
});

describe("buildAtsFplTelegram — 다중레그 (기준 전문 재현)", () => {
  // 운항관리사 확인 완료 기준 전문 재현: 09:00 KST(=0000Z) 출발, 김포(ZZZZ)→수원(RKBE)→
  // 구미(RKTV)→수원(RKBE)→김포(ZZZZ). 구간줄 두 번째 숫자는 해당 지점 재이륙 EOBT(UTC).
  // toName 은 실제 서비스에서 지점 코드 기반 lookup 이라 같은 코드는 항상 같은 이름 — 왕복
  // 구간(RKBE 두 번)도 동일 이름을 넣어 재현.
  const multi: AtsFplInput = {
    callsign: "HL9609",
    flightRules: "V",
    flightType: "G",
    aircraftModel: "AW139",
    departureAerodrome: "ZZZZ",
    departureTime: "09:00", // KST → 0000Z
    cruisingSpeed: "N0130",
    cruisingLevel: "VFR",
    regMark: "HL9609",
    operator: "K-AVIATION",
    totalEet: "0220",
    legs: [
      {
        toCode: "RKBE",
        segmentEet: "0015",
        restartTimeUtc: "0020",
        toName: "SAMSUNG ELECTRONICS SUWON HELIPAD",
      },
      {
        toCode: "RKTV",
        segmentEet: "0045",
        restartTimeUtc: "0110",
        toName: "SAMSUNG ELECTRONICS GUMI 2ND CLASS D HELIPAD",
        passengerCount: 6,
      },
      {
        toCode: "RKBE",
        segmentEet: "0045",
        restartTimeUtc: "0200",
        toName: "SAMSUNG ELECTRONICS SUWON HELIPAD",
        passengerCount: 4,
      },
      { toCode: "ZZZZ", segmentEet: "0000" },
    ],
    departureName: "GIMPO KOREANAIR OC CAMP",
    destinationName: "GIMPO KOREANAIR OC CAMP",
    endurance: "0300",
    personsOnBoard: 2,
  };

  test("Item 13 EOBT — KST 09:00 → UTC 0000", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("-ZZZZ0000");
  });

  test("Field 15 구간줄 — 두 번째 숫자는 재이륙 UTC 시각(트립 누적시간 아님)", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("-N0130VFR DCT RKBE0015/0020");
    expect(t).toContain("     DCT RKTV0045/0110");
    expect(t).toContain("     DCT RKBE0045/0200");
    expect(t).toContain("     DCT");
  });

  test("다음 레그 ETD 없으면(데이터 누락) 재이륙 숫자 생략 — 구간 EET 만 표기", () => {
    const t = buildAtsFplTelegram({
      ...multi,
      legs: [
        { toCode: "RKBE", segmentEet: "0015" }, // restartTimeUtc 없음
        { toCode: "ZZZZ", segmentEet: "0000" },
      ],
    });
    expect(t).toContain("-N0130VFR DCT RKBE0015");
    expect(t).not.toContain("RKBE0015/");
  });

  test("Field 16 목적지 + 총 EET — input.totalEet 명시값 사용", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("-ZZZZ0220");
  });

  test("Field 18 경로상 지점 평문설명(CODE/평문) — 지점 코드가 지시자, 중복 지점은 1회만", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("ZZZZ/GIMPO KOREANAIR OC CAMP");
    expect(t).toContain("RKBE/SAMSUNG ELECTRONICS SUWON HELIPAD");
    expect(t).toContain("RKTV/SAMSUNG ELECTRONICS GUMI 2ND CLASS D HELIPAD");
    // RKBE 는 왕복으로 두 번 경유하지만 설명 줄은 한 번만 출력.
    expect(
      t.split("\n").filter((l) => l.includes("RKBE/SAMSUNG")).length,
    ).toBe(1);
  });

  test("Field 18 구간별 PAX/ — 승객 있는 구간만, 두 칸 공백으로 연결", () => {
    const t = buildAtsFplTelegram(multi);
    expect(t).toContain("PAX/RKBE-RKTV 6  RKTV-RKBE 4");
    // 승객 0(첫/마지막 ZZZZ↔RKBE 구간)은 PAX/ 줄에 포함되지 않음.
    expect(t).not.toContain("ZZZZ-RKBE");
    expect(t).not.toContain("RKBE-ZZZZ");
  });
});

describe("buildAtsFplTelegram — Item 18 PAX/ 승객 없음", () => {
  test("모든 구간 승객 0/미제공 → PAX/ 줄 자체 생략", () => {
    const t = buildAtsFplTelegram({
      callsign: "HL9609",
      flightRules: "V",
      flightType: "G",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      legs: [{ toCode: "RKPC", segmentEet: "0030" }],
    });
    expect(t).not.toContain("PAX/");
  });
});

describe("buildAtsFplTelegram — Item 15b VFR 강제 치환", () => {
  test('flightRules="V" 는 저장된 cruisingLevel 대신 리터럴 VFR', () => {
    const t = buildAtsFplTelegram({
      callsign: "HL9609",
      flightRules: "V",
      flightType: "G",
      cruisingSpeed: "N0130",
      cruisingLevel: "A025",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
    });
    expect(t).toContain("N0130VFR");
    expect(t).not.toContain("A025");
  });

  test('flightRules="I" 는 저장된 cruisingLevel 유지', () => {
    const t = buildAtsFplTelegram({
      callsign: "HL9609",
      flightRules: "I",
      flightType: "S",
      cruisingSpeed: "N0130",
      cruisingLevel: "A025",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
    });
    expect(t).toContain("N0130A025");
    expect(t).not.toContain("VFR");
  });
});

describe("buildAtsFplTelegram — Item 18 TALT (이륙 교체비행장)", () => {
  test("departureAlternate → TALT/, DEP/ 로는 출력되지 않음", () => {
    const t = buildAtsFplTelegram({
      callsign: "HL9609",
      flightRules: "V",
      flightType: "G",
      cruisingSpeed: "N0130",
      cruisingLevel: "VFR",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      departureAlternate: "RKSI",
    });
    expect(t).toContain("TALT/RKSI");
    expect(t).not.toContain("DEP/RKSI");
  });
});

describe("buildAtsFplTelegram — Item 19 비상장비 ICAO 지시자", () => {
  test("emergencyEquipment 는 R/·S/ 지시자를 포함한 verbatim 값으로 출력", () => {
    const t = buildAtsFplTelegram({
      callsign: "HL9610",
      flightRules: "V",
      flightType: "G",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      endurance: "0300",
      personsOnBoard: 2,
      emergencyEquipment: "R/VE S/J",
      pilotInCommand: "PARK KYUNG MIN",
    });
    expect(t).toContain("E/0300 P/002 R/VE S/J C/PARK KYUNG MIN");
  });

  test("기본값(FLIGHTPLAN_DEFAULTS.emergencyEquipment) 은 R/·S/ 지시자 포함", () => {
    expect(FLIGHTPLAN_DEFAULTS.emergencyEquipment).toBe("R/VE S/J");
  });

  test("기본값(FLIGHTPLAN_DEFAULTS.otherInfo) 은 NWCBP 고정 문구", () => {
    expect(FLIGHTPLAN_DEFAULTS.otherInfo).toBe("NWCBP");
  });

  test("지시자 없이 저장된 구 값도 verbatim 으로 그대로 출력(전문 안 깨짐)", () => {
    const t = buildAtsFplTelegram({
      callsign: "HL9610",
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      emergencyEquipment: "RV",
    });
    expect(t).toContain("RV");
  });
});
