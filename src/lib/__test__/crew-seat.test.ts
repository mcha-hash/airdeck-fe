import { fillsSecondSeat, findCrewBySeat } from "../crew-seat";

type CrewEntry = { role?: string | null; mission?: string | null; name?: string };

describe("findCrewBySeat — 좌석(mission 기준, role fallback)", () => {
  test("crew 가 undefined/null 이면 undefined", () => {
    expect(findCrewBySeat(undefined, "C")).toBeUndefined();
    expect(findCrewBySeat(null, "C")).toBeUndefined();
  });

  test("빈 배열이면 undefined", () => {
    expect(findCrewBySeat([], "C")).toBeUndefined();
  });

  test("mission 이 명시적으로 일치하면 그 승무원을 반환", () => {
    const crew: CrewEntry[] = [
      { role: "F", mission: "C", name: "김기장" },
      { role: "C", mission: "F", name: "이부기장" },
    ];
    // mission="C" 인 entry 가 실제 기장석 점유자 (role 은 무시)
    expect(findCrewBySeat(crew, "C")?.name).toBe("김기장");
    expect(findCrewBySeat(crew, "F")?.name).toBe("이부기장");
  });

  test("mission 매칭은 대소문자 무관", () => {
    const crew: CrewEntry[] = [{ role: "C", mission: "c", name: "김기장" }];
    expect(findCrewBySeat(crew, "C")?.name).toBe("김기장");
  });

  test("mission 미입력(레거시)이면 role 로 fallback", () => {
    const crew: CrewEntry[] = [{ role: "C", mission: null, name: "레거시기장" }];
    expect(findCrewBySeat(crew, "C")?.name).toBe("레거시기장");
  });

  test("mission 이 다른 값으로 채워진 entry 는 role 이 일치해도 fallback 매칭에서 제외", () => {
    // mission="F" 로 이미 부기장석에 배정된 사람은, role="C" 라도 기장석 fallback 후보가 아니다.
    const crew: CrewEntry[] = [{ role: "C", mission: "F", name: "부기장석배정" }];
    expect(findCrewBySeat(crew, "C")).toBeUndefined();
  });

  test("mission 매칭이 있으면 role fallback 후보보다 항상 우선 (배열 순서 무관)", () => {
    const crewFallbackFirst: CrewEntry[] = [
      { role: "C", mission: null, name: "레거시기장" },
      { role: "F", mission: "C", name: "명시적기장" },
    ];
    expect(findCrewBySeat(crewFallbackFirst, "C")?.name).toBe("명시적기장");

    const crewMissionFirst: CrewEntry[] = [
      { role: "F", mission: "C", name: "명시적기장" },
      { role: "C", mission: null, name: "레거시기장" },
    ];
    expect(findCrewBySeat(crewMissionFirst, "C")?.name).toBe("명시적기장");
  });

  test("아무도 해당 좌석에 매칭되지 않으면 undefined", () => {
    const crew: CrewEntry[] = [{ role: "DISP", mission: "O", name: "운항관리사" }];
    expect(findCrewBySeat(crew, "C")).toBeUndefined();
    expect(findCrewBySeat(crew, "F")).toBeUndefined();
  });

  test("role 도 대소문자 무관 매칭", () => {
    const crew: CrewEntry[] = [{ role: "c", mission: undefined, name: "소문자role" }];
    expect(findCrewBySeat(crew, "C")?.name).toBe("소문자role");
  });
});

describe("fillsSecondSeat — 부기장 좌석 점유 판정", () => {
  test("부기장·교관·심사관·학생은 부기장 좌석을 채운다 (대소문자 무관)", () => {
    for (const m of ["F", "T", "H", "S", "t"]) expect(fillsSecondSeat(m)).toBe(true);
  });

  test("기장·관찰자·운항관리사·빈 값은 부기장 좌석이 아니다", () => {
    for (const m of ["C", "O", "DISP", "", null, undefined])
      expect(fillsSecondSeat(m)).toBe(false);
  });
});
