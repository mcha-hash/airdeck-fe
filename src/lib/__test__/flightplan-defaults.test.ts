import { FLIGHTPLAN_DEFAULTS } from "../flightplan-defaults";
import { FLIGHT_RULES_OPTIONS, FLIGHT_TYPE_OPTIONS } from "../flightplan-options";

// 기대값 근거: docs/12-fpl-icao-doc4444.md §4 "자동 채우기" 표
// "운영자 기본값(FLIGHTPLAN_DEFAULTS) | flightType='G' / cruisingLevel='A025' / route='DCT' /
//  emergencyEquipment='RV' / operator='AIRDECK' / otherInfo='NWCBP' / sarTime='0030'"
// 및 §3.1/3.6 Item 8·19 매핑 표.
describe("FLIGHTPLAN_DEFAULTS — ICAO Doc 4444 자동 채우기 기본값 (docs/12 §4 근거)", () => {
  test("flightRules 기본값은 V(VFR) — 헬기 일반 운항 표준", () => {
    expect(FLIGHTPLAN_DEFAULTS.flightRules).toBe("V");
  });

  test("flightType 기본값은 G(General aviation)", () => {
    expect(FLIGHTPLAN_DEFAULTS.flightType).toBe("G");
  });

  test("cruisingLevel 기본값은 A025(2,500ft) — 헬기 표준 순항고도", () => {
    expect(FLIGHTPLAN_DEFAULTS.cruisingLevel).toBe("A025");
  });

  test("route 기본값은 DCT(직항)", () => {
    expect(FLIGHTPLAN_DEFAULTS.route).toBe("DCT");
  });

  test("operator 기본값은 AIRDECK", () => {
    expect(FLIGHTPLAN_DEFAULTS.operator).toBe("AIRDECK");
  });

  test("otherInfo 기본값은 NWCBP(NOTAM & Weather Checked by Pilot 고정 문구)", () => {
    expect(FLIGHTPLAN_DEFAULTS.otherInfo).toBe("NWCBP");
  });

  test("sarTime 기본값은 0030(30분 SAR 발동 대기) — HHmm 4자리 패턴 준수", () => {
    expect(FLIGHTPLAN_DEFAULTS.sarTime).toBe("0030");
    expect(FLIGHTPLAN_DEFAULTS.sarTime).toMatch(/^\d{4}$/);
  });

  test("cruisingLevel 은 문서 §3.3 패턴(F###|A###|S####|M####|VFR)을 만족한다", () => {
    expect(FLIGHTPLAN_DEFAULTS.cruisingLevel).toMatch(/^(F\d{3}|A\d{3}|S\d{4}|M\d{4}|VFR)$/);
  });

  // Item 19 비상장비는 flightplan-icao.ts 가 접두를 붙이지 않고 값을 전문에 그대로 넣으므로
  // (buildIcaoFplMessage/buildAtsFplTelegram 의 item19Parts.push(trimOrEmpty(...))), ICAO 지시자
  // 'R/'·'S/' 가 값 안에 포함돼야 한다. dfd1328 이 운항관리사 확인을 거쳐 'RV' → 'R/VE S/J' 로
  // 교정한 값이다. docs/12 §3.6·§4 는 아직 구 값 'RV' 로 남아 있어 문서 쪽이 stale 하다.
  test("emergencyEquipment 기본값은 ICAO 지시자(R/·S/)를 포함한 전문 형식이다", () => {
    expect(FLIGHTPLAN_DEFAULTS.emergencyEquipment).toBe("R/VE S/J");
  });

  test("flightRules 기본값은 FLIGHT_RULES_OPTIONS 옵션 목록에 실존하는 코드다", () => {
    const values = FLIGHT_RULES_OPTIONS.map((o) => o.value);
    expect(values).toContain(FLIGHTPLAN_DEFAULTS.flightRules);
  });

  test("flightType 기본값은 FLIGHT_TYPE_OPTIONS 옵션 목록에 실존하는 코드다", () => {
    const values = FLIGHT_TYPE_OPTIONS.map((o) => o.value);
    expect(values).toContain(FLIGHTPLAN_DEFAULTS.flightType);
  });
});
