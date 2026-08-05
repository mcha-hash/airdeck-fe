// flightplan-icao.ts 신규 커버리지. buildIcaoFplMessage / buildAtsFplParts 중심.
//
// 아래 항목은 이미 다른 테스트 파일에 있어 여기서 중복 작성하지 않는다:
// - kstTimeToUtc / eetFromEtdEta / minutesToHHmm, buildAtsFplTelegram(다중레그·헤더·
//   재이륙시각·Item19 zero-pad 등) → src/lib/__test__/flightplan-ats.test.ts
// - decodeIcaoSpeed / decodeIcaoLevel / fplUnitHint → src/lib/__test__/units.test.ts
import { buildIcaoFplMessage, buildAtsFplParts, type AtsFplInput } from "../flightplan-icao";

describe("buildIcaoFplMessage — Item 7 항공기 식별", () => {
  test("콜사인 있으면 콜사인, 없으면 등록기호로 대체", () => {
    expect(
      buildIcaoFplMessage({ callsign: "HL9610", regMark: "HL1234" }),
    ).toContain("(FPL-HL9610-VG");
    expect(buildIcaoFplMessage({ regMark: "HL1234" })).toContain(
      "(FPL-HL1234-VG",
    );
  });

  test("콜사인·등록기호 모두 없으면 ZZZZ placeholder", () => {
    expect(buildIcaoFplMessage({})).toContain("(FPL-ZZZZ-VG");
  });
});

describe("buildIcaoFplMessage — Item 8 비행 규칙/유형", () => {
  test("둘 다 있으면 그대로 결합, 둘 다 없으면 VG 기본값", () => {
    expect(
      buildIcaoFplMessage({ flightRules: "I", flightType: "S" }),
    ).toContain("(FPL-ZZZZ-IS");
    expect(buildIcaoFplMessage({})).toContain("(FPL-ZZZZ-VG");
  });

  test("한쪽만 있으면 검증 없이 1글자만 나가 Item 8 규격(2문자)이 깨진다", () => {
    const msg = buildIcaoFplMessage({ flightRules: "I" });
    expect(msg).toContain("(FPL-ZZZZ-I\n");
  });
});

describe("buildIcaoFplMessage — Item 9/10 기종·WTC·장비", () => {
  test("WTC 있으면 기종/WTC, 없으면 기종만, 둘 다 없으면 ZZZZ", () => {
    expect(
      buildIcaoFplMessage({ aircraftModel: "H160", wakeTurbulence: "M" }),
    ).toContain("-H160/M\n");
    expect(buildIcaoFplMessage({ aircraftModel: "H160" })).toContain(
      "-H160\n",
    );
    expect(buildIcaoFplMessage({})).toContain("-ZZZZ\n");
  });

  test("equipment 있으면 Item9-Item10 하이픈 결합", () => {
    const msg = buildIcaoFplMessage({
      aircraftModel: "H160",
      wakeTurbulence: "M",
      equipment: "SBDGM1RY/LB1U2V2",
    });
    expect(msg).toContain("-H160/M-SBDGM1RY/LB1U2V2\n");
  });
});

describe("buildIcaoFplMessage — Item 16 도착·EET·교체비행장", () => {
  test("교체비행장 0/1/2개 조합", () => {
    expect(
      buildIcaoFplMessage({ destinationAerodrome: "RKPC", totalEet: "0100" }),
    ).toContain("-RKPC0100\n");
    expect(
      buildIcaoFplMessage({
        destinationAerodrome: "RKPC",
        totalEet: "0100",
        alternateAerodrome: "RKPK",
      }),
    ).toContain("-RKPC0100 RKPK\n");
    expect(
      buildIcaoFplMessage({
        destinationAerodrome: "RKPC",
        totalEet: "0100",
        alternateAerodrome: "RKPK",
        secondAlternate: "RKTU",
      }),
    ).toContain("-RKPC0100 RKPK RKTU\n");
  });
});

describe("buildIcaoFplMessage — Item 18 departureAlternate 지시자", () => {
  // docs/12-fpl-icao-doc4444.md §3.2: "departureAlternate | Item 18 TALT/ | ... ICAO 지시자는
  // TALT/ (구 문서 DEP/ 오기 정정). DEP/ 는 ZZZZ 출발지 평문 전용".
  // 같은 모듈의 buildAtsFplTelegram 도 커밋 dfd1328 에서 TALT/ 로 교정되어(§3.2 참조),
  // 두 함수가 동일하게 TALT/ 를 출력한다.
  test("departureAlternate 는 TALT/ 로 출력된다", () => {
    const msg = buildIcaoFplMessage({
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
      departureAlternate: "RKSI",
    });
    expect(msg).toContain("TALT/RKSI");
    expect(msg).not.toContain("DEP/RKSI");
  });
});

describe("buildIcaoFplMessage — Item 19 보충정보 부재 시 완전 생략", () => {
  test("E/P/emergency/C/supplementary 모두 없으면 Item19 줄 자체가 없다(빈 줄이 아니라 부재)", () => {
    const msg = buildIcaoFplMessage({
      departureAerodrome: "RKSS",
      destinationAerodrome: "RKPC",
    });
    const lines = msg.split("\n");
    // Item7+8 결합줄 1 + Item9/13/15/16/18 = 6줄, Item19 없음.
    expect(lines).toHaveLength(6);
    expect(lines[lines.length - 1].trim().endsWith(")")).toBe(true);
    expect(msg).not.toMatch(/E\/|P\/\d/);
  });
});

describe("buildIcaoFplMessage — 전체 필드 조립 (Item 7~19 순서·포맷)", () => {
  test("모든 필드를 채운 입력이 ICAO Item 순서대로 줄바꿈 조립된다", () => {
    const msg = buildIcaoFplMessage({
      callsign: "HL1234",
      flightRules: "V",
      flightType: "G",
      aircraftModel: "H160",
      wakeTurbulence: "M",
      equipment: "SBDGM1RY/LB1U2V2",
      departureAerodrome: "RKSS",
      departureTime: "09:00", // KST → 0000Z, dayOffset 0 (DOF 안 밀림)
      cruisingSpeed: "N0165",
      cruisingLevel: "A025",
      route: "DCT",
      destinationAerodrome: "RKPC",
      totalEet: "0130",
      alternateAerodrome: "RKPK",
      secondAlternate: "RKTU",
      dof: "2026-05-12",
      operator: "AIRDECK",
      regMark: "HL1234",
      selcalCode: "ABCD",
      otherInfo: "STS/MEDEVAC",
      endurance: "0300",
      personsOnBoard: 5,
      emergencyEquipment: "R/VE S/J",
      pilotInCommand: "HONG GILDONG",
    });
    expect(msg).toBe(
      [
        "(FPL-HL1234-VG",
        "-H160/M-SBDGM1RY/LB1U2V2",
        "-RKSS0000",
        "-N0165A025 DCT",
        "-RKPC0130 RKPK RKTU",
        "-DOF/260512 OPR/AIRDECK REG/HL1234 SEL/ABCD STS/MEDEVAC",
        "-E/0300 P/5 R/VE S/J C/HONG GILDONG )",
      ].join("\n"),
    );
  });
});

describe("buildIcaoFplMessage — 완전히 빈 입력 (필수 필드 누락 처리)", () => {
  test("모든 필드가 없어도 placeholder(ZZZZ/VG/DCT/0)로 형식만 완결된 전문이 나온다", () => {
    // docs/12-fpl-icao-doc4444.md §5: "scheduleId 는 필수, 나머지 모두 optional — FPL 은
    // 단계적으로 채워지는 문서" 라는 설계 의도상 의도된 동작이나, 규제 제출물 관점에서는 실 데이터가
    // 전혀 없어도 겉보기엔 유효한 ICAO 전문(ZZZZ/VG/DCT/0)이 나온다는 점에 유의해야 한다.
    // 이 함수 자체는 완결성(필수 필드 채움 여부)을 검증하지 않으므로, 호출측이 전문 생성 이전에
    // 별도로 필수 필드 검증을 해야 한다.
    const msg = buildIcaoFplMessage({});
    expect(msg).toBe(
      ["(FPL-ZZZZ-VG", "-ZZZZ", "-ZZZZ", "-DCT", "-ZZZZ", "-0 )"].join("\n"),
    );
  });
});

describe("buildAtsFplParts — 폰트 분리 렌더용 파트 분해", () => {
  const base: AtsFplInput = {
    callsign: "HL9609",
    flightRules: "V",
    flightType: "G",
    departureAerodrome: "RKSS",
    departureTime: "09:00",
    destinationAerodrome: "RKPC",
  };

  test("title — header.title 없으면 기본값, 있으면 해당 값", () => {
    expect(buildAtsFplParts(base).title).toBe("ATS 비행계획서");
    expect(
      buildAtsFplParts({ ...base, header: { title: "커스텀 제목" } }).title,
    ).toBe("커스텀 제목");
  });

  test("mono — FPL 본문만 포함, 제목/빈 줄 없이 '(FPL-'로 시작해 ')'로 끝난다", () => {
    // buildAtsFplTelegram 은 FPL 첫 줄 앞에 공백 1칸을 붙여 출력한다(`" (FPL-..."`) — 소스 원본
    // 포맷을 그대로 검증하기 위해 trimStart 없이 확인.
    const { mono } = buildAtsFplParts(base);
    expect(mono.startsWith(" (FPL-HL9609-VG")).toBe(true);
    expect(mono.trimEnd().endsWith(")")).toBe(true);
    expect(mono).not.toContain("ATS 비행계획서");
  });

  test("note — 현재 어떤 입력으로도 생성되지 않아 항상 undefined", () => {
    // buildAtsFplTelegram 은 커밋 dfd1328 에서 eetUncertain/ATS_EET_NOTE(옛 "* " 접두 주석줄)를
    // 완전히 제거했다. buildAtsFplParts 의 "* " 접두 줄 탐색 로직은 남아있지만 현재 어떤 입력으로도
    // 그런 줄이 생성되지 않으므로 note 는 항상 undefined 로 귀결된다(죽은 코드 경로 — 소스 미수정).
    expect(buildAtsFplParts(base).note).toBeUndefined();
    expect(
      buildAtsFplParts({
        ...base,
        header: { inputTime: "2026-01-01 00:00:00" },
      }).note,
    ).toBeUndefined();
  });
});
