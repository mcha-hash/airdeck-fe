import {
  mergePendingEdit,
  effectiveCrewIds,
  type PendingEdit,
  type PendingEditDrop,
} from "../crew-schedule-pending-edit";

// 드롭 입력 팩토리 — 각 테스트가 필요한 필드만 override.
function mkDrop(p: Partial<PendingEditDrop> & { scheduleId: string }): PendingEditDrop {
  return {
    dayDateStr: "2026-08-04",
    origCrewEmpNo: "E1",
    origRole: "C",
    hoverEmpNo: "E1",
    crewChanged: false,
    previewStartMin: 100,
    duration: 60,
    targetOrigStartMin: 100,
    label: p.scheduleId,
    legIds: [p.scheduleId],
    ...p,
  };
}

describe("mergePendingEdit", () => {
  test("단독편 1회 이동 → 편집 1건, legIds 1개", () => {
    const drop = mkDrop({
      scheduleId: "S1",
      previewStartMin: 200,
      targetOrigStartMin: 100,
    });
    const result = mergePendingEdit([], drop);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      scheduleId: "S1",
      legIds: ["S1"],
      origStartMin: 100,
      nextStartMin: 200,
      origCrewEmpNo: "E1",
      nextCrewEmpNo: "E1",
    });
  });

  test("같은 바를 2회 이상 연속 이동 → 편집이 누적되지 않고 1건, orig 는 최초값 유지", () => {
    // 1차: 100 -> 200
    let edits = mergePendingEdit(
      [],
      mkDrop({ scheduleId: "S1", previewStartMin: 200, targetOrigStartMin: 100 }),
    );
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({ origStartMin: 100, nextStartMin: 200 });

    // 2차: 화면엔 200 에 그려진 바를 다시 잡아 400 으로 — targetOrigStartMin 은 서버 원본이라
    // 여전히 100(불변), previewStartMin 만 최종 목적지로 갱신되어야 한다.
    edits = mergePendingEdit(
      edits,
      mkDrop({ scheduleId: "S1", previewStartMin: 400, targetOrigStartMin: 100 }),
    );
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({
      scheduleId: "S1",
      origStartMin: 100,
      nextStartMin: 400,
    });

    // 3차: 다시 이동해도 계속 1건 유지 + orig 는 여전히 최초값
    edits = mergePendingEdit(
      edits,
      mkDrop({ scheduleId: "S1", previewStartMin: 350, targetOrigStartMin: 100 }),
    );
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({ origStartMin: 100, nextStartMin: 350 });
  });

  test("제자리 복귀 → 편집 0건", () => {
    let edits = mergePendingEdit(
      [],
      mkDrop({ scheduleId: "S1", previewStartMin: 200, targetOrigStartMin: 100 }),
    );
    expect(edits).toHaveLength(1);

    // 원래 자리(100)로 되돌리면 편집이 사라져야 한다.
    edits = mergePendingEdit(
      edits,
      mkDrop({ scheduleId: "S1", previewStartMin: 100, targetOrigStartMin: 100 }),
    );
    expect(edits).toEqual([]);
  });

  test("연결편 3레그 중 1개 이동 → legIds 3개, 각 레그 원좌표가 서로 다름", () => {
    const drop = mkDrop({
      scheduleId: "L2",
      previewStartMin: 500,
      targetOrigStartMin: 300,
      legIds: ["L1", "L2", "L3"],
    });
    const edits = mergePendingEdit([], drop);
    expect(edits).toHaveLength(1);
    expect(edits[0].legIds).toEqual(["L1", "L2", "L3"]);
    // 트립 전체가 같은 델타(200)로 밀리므로, 각 레그의 "원래" 좌표는 safeSchedules(서버 원본)에서
    // 별도로 구해야 한다 — mergePendingEdit 자체는 origStartMin 을 드래그한 레그(L2) 기준으로만
    // 갖고, 나머지 레그(L1/L3) 원좌표는 호출부(stagedGhosts)가 legIds 순회로 각각 구한다.
    expect(edits[0].origStartMin).toBe(300);
    expect(edits[0].nextStartMin).toBe(500);
  });

  test("트립의 다른 레그를 다시 끌어도 편집이 중복되지 않고 1건으로 병합된다 (핵심 회귀 케이스)", () => {
    // 1차: 리그 L1 을 드래그 — 트립 전체(L1,L2,L3) 가 legIds 로 스테이징됨.
    let edits = mergePendingEdit(
      [],
      mkDrop({
        scheduleId: "L1",
        origCrewEmpNo: "E1",
        previewStartMin: 500,
        targetOrigStartMin: 300, // L1 서버 원본
        legIds: ["L1", "L2", "L3"],
      }),
    );
    expect(edits).toHaveLength(1);
    expect(edits[0].scheduleId).toBe("L1");

    // 2차: 같은 트립의 "다른" 레그 L2 를 다시 끔 — 화면엔 이미 델타(200)만큼 밀린 L2 가
    // 보이지만, targetOrigStartMin 은 L2 의 서버 원본(600, L1 과 다름)이어야 한다.
    edits = mergePendingEdit(
      edits,
      mkDrop({
        scheduleId: "L2",
        origCrewEmpNo: "E1",
        previewStartMin: 900,
        targetOrigStartMin: 600, // L2 서버 원본 — L1 의 300 과 다르다
        legIds: ["L1", "L2", "L3"],
      }),
    );

    // 병합 후에도 편집은 정확히 1건이어야 한다 — 앵커(ghost/bar) 중복의 근본 원인이던 부분.
    expect(edits).toHaveLength(1);
    expect(edits[0].legIds).toEqual(["L1", "L2", "L3"]);
    // origCrewEmpNo/role 은 트립 불변 값으로 최초 편집에서 승계된다.
    expect(edits[0].origCrewEmpNo).toBe("E1");
    // origStartMin/nextStartMin 은 "이번에 실제로 끈 레그(L2)" 기준으로 갱신된다.
    expect(edits[0].scheduleId).toBe("L2");
    expect(edits[0].origStartMin).toBe(600);
    expect(edits[0].nextStartMin).toBe(900);
  });

  test("서로 다른 스케줄 2건 스테이징 → 편집 2건, 앵커 id 중복 없음", () => {
    let edits: PendingEdit[] = [];
    edits = mergePendingEdit(
      edits,
      mkDrop({ scheduleId: "S1", previewStartMin: 200, targetOrigStartMin: 100 }),
    );
    edits = mergePendingEdit(
      edits,
      mkDrop({ scheduleId: "S2", previewStartMin: 700, targetOrigStartMin: 600 }),
    );
    expect(edits).toHaveLength(2);
    const allLegIds = edits.flatMap((e) => e.legIds);
    expect(new Set(allLegIds).size).toBe(allLegIds.length); // 중복 없음
    expect(edits.map((e) => e.scheduleId).sort()).toEqual(["S1", "S2"]);
  });

  test("크루 변경 + 시각 변경 동시", () => {
    const drop = mkDrop({
      scheduleId: "S1",
      origCrewEmpNo: "E1",
      hoverEmpNo: "E2",
      crewChanged: true,
      previewStartMin: 300,
      targetOrigStartMin: 100,
    });
    const edits = mergePendingEdit([], drop);
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({
      origCrewEmpNo: "E1",
      nextCrewEmpNo: "E2",
      origStartMin: 100,
      nextStartMin: 300,
    });
  });

  test("크루만 원위치로 복귀 + 시각은 그대로 유지되면 편집이 남는다", () => {
    let edits = mergePendingEdit(
      [],
      mkDrop({
        scheduleId: "S1",
        origCrewEmpNo: "E1",
        hoverEmpNo: "E2",
        crewChanged: true,
        previewStartMin: 300,
        targetOrigStartMin: 100,
      }),
    );
    expect(edits).toHaveLength(1);

    // 크루는 E1 으로 되돌리지만 시각은 여전히 300(원래 100과 다름) — no-op 아님.
    edits = mergePendingEdit(
      edits,
      mkDrop({
        scheduleId: "S1",
        origCrewEmpNo: "E2", // 화면엔 이미 E2 로 보임(스테이징된 행에서 다시 끎)
        hoverEmpNo: "E1",
        crewChanged: true,
        previewStartMin: 300,
        targetOrigStartMin: 100,
      }),
    );
    expect(edits).toHaveLength(1);
    expect(edits[0]).toMatchObject({
      origCrewEmpNo: "E1",
      nextCrewEmpNo: "E1",
      nextStartMin: 300,
    });
  });
});

describe("effectiveCrewIds", () => {
  test("해당 스케줄에 pendingEdit 이 없으면 원본 크루 목록을 그대로 반환한다", () => {
    expect(effectiveCrewIds("S1", ["E1"], [])).toEqual(["E1"]);
  });

  test("크루 변경 pendingEdit 이 있으면 origCrewEmpNo 가 nextCrewEmpNo 로 치환된다", () => {
    const edit: PendingEdit = {
      scheduleId: "S1",
      dateStr: "2026-08-04",
      origCrewEmpNo: "E1",
      nextCrewEmpNo: "E2",
      role: "C",
      origStartMin: 100,
      nextStartMin: 100,
      duration: 60,
      label: "S1",
      legIds: ["S1"],
    };
    expect(effectiveCrewIds("S1", ["E1"], [edit])).toEqual(["E2"]);
  });

  test(
    "회귀 케이스: A→B 로 크루를 옮긴(미확정) 뒤 원래 크루 A 로 되돌리는 재배정을 시도하면, " +
      "서버 원본에는 A 가 남아있어도 A 는 더 이상 '이미 배정됨' 으로 판정되면 안 된다",
    () => {
      // 서버 원본(safeSchedules) 은 아직 갱신되지 않아 crew=[A] 그대로.
      const origCrewIds = ["E1"]; // E1 = A
      const pendingEdits: PendingEdit[] = [
        {
          scheduleId: "S1",
          dateStr: "2026-08-04",
          origCrewEmpNo: "E1", // A
          nextCrewEmpNo: "E2", // B
          role: "C",
          origStartMin: 100,
          nextStartMin: 100,
          duration: 60,
          label: "S1",
          legIds: ["S1"],
        },
      ];

      // 버그였던 방식(수정 전 컴포넌트 코드): pendingEdits 를 무시하고 서버 원본만 보면
      // A(E1) 가 여전히 배정된 것으로 잘못 판정된다 — 이게 바로 재현하려는 버그.
      const naiveAlreadyAssigned = origCrewIds.includes("E1");
      expect(naiveAlreadyAssigned).toBe(true);

      // 수정된 방식: pendingEdits 를 얹은 유효 크루 목록을 보면 A(E1) 는 더 이상 배정돼 있지
      // 않으므로(B 로 대체됨) "되돌리기" 재배정이 차단되지 않아야 한다.
      const effective = effectiveCrewIds("S1", origCrewIds, pendingEdits);
      expect(effective).toEqual(["E2"]);
      expect(effective.includes("E1")).toBe(false);
    },
  );

  test("시각만 바뀐 pendingEdit(크루 불변)은 크루 목록에 영향을 주지 않는다", () => {
    const edit: PendingEdit = {
      scheduleId: "S1",
      dateStr: "2026-08-04",
      origCrewEmpNo: "E1",
      nextCrewEmpNo: "E1",
      role: "C",
      origStartMin: 100,
      nextStartMin: 200,
      duration: 60,
      label: "S1",
      legIds: ["S1"],
    };
    expect(effectiveCrewIds("S1", ["E1"], [edit])).toEqual(["E1"]);
  });

  test("다른 스케줄(legIds 미포함)의 pendingEdit 은 영향을 주지 않는다", () => {
    const edit: PendingEdit = {
      scheduleId: "S2",
      dateStr: "2026-08-04",
      origCrewEmpNo: "E1",
      nextCrewEmpNo: "E2",
      role: "C",
      origStartMin: 100,
      nextStartMin: 100,
      duration: 60,
      label: "S2",
      legIds: ["S2"],
    };
    expect(effectiveCrewIds("S1", ["E1"], [edit])).toEqual(["E1"]);
  });
});
