import type { Schedule, ScheduleCrew } from "@/services/schedule";
import type { Crew } from "@/services/crew";
import { computeCandidatesByRole, type CandidateInfo } from "@/lib/crew-candidates";
import { collectTripLegs } from "@/lib/trip-legs";

type LangMap = { ko: string; en: string };

/** 이 자동배정이 다루는 좌석(mission) — C(기장)/F(부기장) 고정. */
export const AUTO_ASSIGN_SEATS = ["C", "F"] as const;
export type AutoAssignSeat = (typeof AUTO_ASSIGN_SEATS)[number];

// 테스트에서 사유 종류를 구분해 검증할 수 있도록 export.
export const NO_CANDIDATE_REASON: LangMap = {
  ko: "배정 가능한 후보가 없습니다 (상태·자격·면허/신검 조건 불충족)",
  en: "No eligible candidate (status, qualification, license/medical)",
};
export const HATECREW_EXHAUSTED_REASON: LangMap = {
  ko: "당일 다른 편에 배정된 승무원과의 동승 금지(hatecrew) 충돌로 후보가 소진되었습니다",
  en: "All remaining candidates conflict (hatecrew) with crew already assigned today",
};
// 사용자가 수동으로 지정한 후보가 당일 다른 편(또는 같은 연결편의 다른 좌석)에 이미 확정된
// 인원과 동승 금지(hatecrew) 관계일 때 — 자동배정과 달리 막지 않고 경고만 표시한다(사용자 의도 존중).
export const OVERRIDE_HATECREW_WARNING: LangMap = {
  ko: "수동 지정한 인원이 당일 다른 편에 배정된 승무원과 동승 금지(hatecrew) 관계입니다",
  en: "This manually picked crew member conflicts (hatecrew) with someone already assigned today",
};
// 사용자가 수동으로 지정한 후보가 같은 유닛(트립) 내 다른 좌석에 이미 배정된 인원일 때 —
// 자동 픽 경로는 pickedThisUnit 검사로 원천 차단되지만 override 는 사용자 의도 존중을 위해
// 막지 않고 경고만 표시한다(한 사람이 같은 편의 기장·부기장을 동시에 맡을 수는 없다).
export const OVERRIDE_DUPLICATE_SEAT_WARNING: LangMap = {
  ko: "이미 이 편(트립)의 다른 좌석에 배정된 인원입니다",
  en: "This crew member is already assigned to another seat on this flight (trip)",
};

export interface SeatPlanCell {
  /** existing = 원래부터 배정되어 있어 이번 실행 대상 아님, planned = 이번 실행이 새로 채우는 후보,
   * unassignable = 후보 소진, cleared = 사용자가 수동으로 좌석을 비움(배정 안 함) */
  kind: "existing" | "planned" | "unassignable" | "cleared";
  employeeNo?: string;
  name?: string;
  role?: string;
  reason?: LangMap;
  /** true = 사용자가 후보를 직접 지정(자동 랭킹 1순위가 아닐 수 있음) */
  overridden?: boolean;
  /** 수동 지정이 당일 다른 배정과 동승 금지 충돌을 일으킬 때 노출 */
  warning?: LangMap;
  /** 이 좌석의 정렬된 후보 목록(computeCandidatesByRole 결과 그대로) — 좌석 편집 UI 재사용용.
   * missing 좌석(planned/unassignable/cleared)에만 채워진다. */
  candidates?: CandidateInfo[];
  /** 이 좌석을 결정하는 시점까지 당일 확정된 인원(사번) — 동승 금지 배지 계산(CrewRecommendPanel)용. */
  committedSnapshot?: string[];
}

/** 미리보기 표에서 사용자가 수동으로 지정한 좌석 배정 — 좌석 편집 시 다이얼로그가 생성해
 * planDayAutoAssign 재호출에 그대로 주입한다(순수 재계산, API 호출 없음). */
export interface SeatOverride {
  /** 연결편이면 tripId, 단일편이면 scheduleId — planDayAutoAssign 의 유닛 처리 단위와 동일 키. */
  unitKey: string;
  seat: AutoAssignSeat;
  /** 지정 승무원 사번, null = 좌석 비우기(배정 안 함). */
  employeeNo: string | null;
}

export interface LegAssignPlan {
  scheduleId: string;
  label: string;
  route: string;
  flightDate?: string;
  tripId?: string | null;
  /** 연결편 레일(TripRail) 인접 정렬·표시용 — BE 채번 leg 순번. */
  legSequence?: number;
  /** true = 같은 연결편의 다른 레그가 결손이라 표에 동반 노출된 행. 이 레그 자체는 결손 없음 —
   * 편집 불가(둘 다 "existing" 셀), 결손 카운트·적용 대상에서 제외. TripRail 인접성 확보 목적. */
  readOnly: boolean;
  c: SeatPlanCell;
  f: SeatPlanCell;
}

export interface AutoAssignAction {
  scheduleId: string;
  crewId: string;
  role: string;
  mission: AutoAssignSeat;
}

export interface DayAutoAssignPlan {
  legs: LegAssignPlan[];
  actions: AutoAssignAction[];
}

/** 그날 C/F 좌석이 결손인 편 수 — 날짜 헤더 버튼 라벨용 가벼운 카운트(후보 랭킹 계산 없음). */
export function countMissingCrewSeats(daySchedules: Schedule[]): number {
  let count = 0;
  for (const s of daySchedules) {
    if (!s.id) continue;
    if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
    const crew = s.crew ?? [];
    const hasC = crew.some((c) => (c.mission ?? "").toUpperCase() === "C");
    const hasF = crew.some((c) => (c.mission ?? "").toUpperCase() === "F");
    if (!hasC || !hasF) count += 1;
  }
  return count;
}

function crewNameOf(crewMaster: Crew[], employeeNo: string | undefined): string | undefined {
  if (!employeeNo) return undefined;
  return crewMaster.find((c) => c.employeeNo === employeeNo)?.crewName ?? employeeNo;
}

/** 양방향 hatecrew 충돌 판정 — employeeNo 가 committed(사번 집합) 중 누군가와 동승 금지 관계인지.
 * schedule-crew-tab.tsx:461-483 의 양방향 판정과 동일 규칙(Crew.hatecrew 는 단방향 저장). */
function conflictsWithCommitted(
  employeeNo: string,
  committed: Set<string>,
  crewMaster: Crew[],
): boolean {
  const master = crewMaster.find((c) => c.employeeNo === employeeNo);
  if ((master?.hatecrew ?? []).some((hc) => committed.has(hc))) return true;
  for (const committedNo of committed) {
    if (committedNo === employeeNo) continue;
    const committedMaster = crewMaster.find((c) => c.employeeNo === committedNo);
    if ((committedMaster?.hatecrew ?? []).includes(employeeNo)) return true;
  }
  return false;
}

interface AssignUnit {
  legs: Schedule[];
}

/** 그날 편들을 연결편(trip) 단위로 묶는다 — trip 안 모든 레그는 동일 인원을 배정받아야 하므로
 * 하나의 결정 단위로 처리한다(crew-assign-mini-dialog 의 전 구간 전파 관례와 동일 기준: tripId). */
function buildAssignUnits(daySchedules: Schedule[]): AssignUnit[] {
  const seen = new Set<string>();
  const units: AssignUnit[] = [];
  const sorted = [...daySchedules].sort((a, b) =>
    (a.etd ?? "").localeCompare(b.etd ?? ""),
  );
  for (const s of sorted) {
    if (!s.id || seen.has(s.id)) continue;
    const chain = collectTripLegs(daySchedules, s);
    if (chain.length > 1) {
      for (const leg of chain) if (leg.id) seen.add(leg.id);
      units.push({ legs: chain });
    } else {
      seen.add(s.id);
      units.push({ legs: [s] });
    }
  }
  return units;
}

/**
 * 날짜 그룹 전체를 대상으로 결손 좌석(C/F)을 순차적으로 채우는 미리보기 계획을 만든다 — 순수 함수, API 호출 없음.
 *
 * 핵심(누적 상태 이월): 편(또는 연결편 단위)을 하나 처리할 때마다 그 결과를 로컬 스케줄 사본(workingById)에
 * 반영해 다음 편의 busy·최근 30일 비행시간·hatecrew 랭킹(computeCandidatesByRole)에 그대로 먹인다.
 * 그렇지 않으면 React Query 캐시(고정 스냅샷)만 보고 매번 동일한 최상위 후보를 뽑아
 * 하루 안에 한 사람에게 배정이 몰리게 된다. computeCandidatesByRole/computeBusyEmployeeNos 자체는
 * 손대지 않고, 매 호출에 주입하는 allSchedules 사본만 갱신해 기존 계약을 그대로 재사용한다.
 *
 * cross-flight 동승 금지(hatecrew)는 BE 가 같은 편 안에서만 걸러주므로(SCH_032) 여기서
 * 당일 이미 확정된 인원 전체(committedToday)와 양방향 대조해 별도로 배제한다.
 *
 * 수동 override(`params.overrides`): 다이얼로그에서 사용자가 좌석을 직접 지정/비운 결과를
 * unitKey+seat 키로 주입하면, 그 좌석은 자동 랭킹 대신 override 값을 그대로 채택한다(비우기는
 * null). override 도 committedToday/workingById 에 똑같이 반영되므로 이후 유닛의 누적 계산에
 * 그대로 이어진다 — 호출부는 이 함수를 순수하게 재호출하는 것만으로 재계산을 얻는다(API 0콜).
 */
export function planDayAutoAssign(params: {
  daySchedules: Schedule[];
  crewMaster: Crew[];
  overrides?: SeatOverride[];
}): DayAutoAssignPlan {
  const { crewMaster } = params;
  const overrideByKey = new Map<string, string | null>();
  for (const o of params.overrides ?? []) {
    overrideByKey.set(`${o.unitKey}|${o.seat}`, o.employeeNo);
  }
  const daySchedules = params.daySchedules.filter(
    (s): s is Schedule & { id: string } =>
      !!s.id && (s.status ?? "").toUpperCase() !== "CANCELED",
  );

  const workingById = new Map<string, Schedule>();
  for (const s of daySchedules) workingById.set(s.id, s);

  const units = buildAssignUnits(daySchedules);
  const committedToday = new Set<string>();
  const legPlanById = new Map<string, LegAssignPlan>();
  const actions: AutoAssignAction[] = [];
  // 정렬 키 — 트립 레그는 트립 시작(첫 레그) ETD 로 묶고 legSequence 로 그 안에서 정렬해
  // 서로 인접하게 만든다(TripRail 이 배열 인접 판정이라 흩어지면 레일이 끊긴다). 단독편은
  // 자기 자신의 etd 가 곧 그룹 키라 기존 ETD 오름차순 정렬과 동일하게 동작한다.
  const sortKeyById = new Map<string, string>();

  for (const unit of units) {
    const liveLegs = unit.legs
      .map((l) => (l.id ? workingById.get(l.id) : undefined))
      .filter((l): l is Schedule => !!l);
    if (liveLegs.length === 0) continue;

    // 유닛(트립) 전체 관점 — 레그 "전부"가 그 좌석을 채우고 있어야 결손 없음. 트립 일부 레그만
    // 비어 있어도(전파 대상) missing 으로 잡아야 한다(단일 편이면 legs 배열이 1개라 동일하게 동작).
    const allLegsHaveMission = (mission: AutoAssignSeat) =>
      liveLegs.every((l) =>
        (l.crew ?? []).some((c) => (c.mission ?? "").toUpperCase() === mission),
      );
    const missingMissions = AUTO_ASSIGN_SEATS.filter((m) => !allLegsHaveMission(m));
    if (missingMissions.length === 0) continue;

    const lead = liveLegs[0];
    const isChain = liveLegs.length > 1;
    const unitKey = lead.tripId ?? lead.id ?? "";

    const candidatesByRole = computeCandidatesByRole({
      crewMaster,
      crews: lead.crew,
      allSchedules: Array.from(workingById.values()),
      schedule: lead,
      targetRoles: [...missingMissions],
      tripLegs: isChain ? liveLegs : undefined,
    });

    const pickedThisUnit = new Set<string>(); // employeeNo — 같은 유닛(같은 트립) 내 중복/hatecrew 판정용
    const pickedBySeat: Partial<Record<AutoAssignSeat, CandidateInfo>> = {};
    const reasonBySeat: Partial<Record<AutoAssignSeat, LangMap>> = {};
    const overriddenSeats = new Set<AutoAssignSeat>();
    const warningBySeat: Partial<Record<AutoAssignSeat, LangMap>> = {};
    const clearedSeats = new Set<AutoAssignSeat>();
    // 이 좌석을 결정하는 시점까지 당일 확정된 인원 — 좌석 편집 UI 의 동승 금지 배지 계산용 스냅샷.
    const snapshotBySeat: Partial<Record<AutoAssignSeat, string[]>> = {};

    for (const seat of missingMissions) {
      snapshotBySeat[seat] = [...committedToday, ...pickedThisUnit];

      const overrideKey = `${unitKey}|${seat}`;
      if (overrideByKey.has(overrideKey)) {
        const overrideValue = overrideByKey.get(overrideKey) ?? null;
        if (overrideValue === null) {
          clearedSeats.add(seat);
          continue;
        }
        const pool = candidatesByRole[seat] ?? [];
        const fromPool = pool.find((c) => c.employeeNo === overrideValue);
        const master = crewMaster.find((c) => c.employeeNo === overrideValue);
        const picked: CandidateInfo = fromPool ?? {
          employeeNo: overrideValue,
          name: master?.crewName ?? overrideValue,
          recentHours: 0,
          busy: false,
          role: (master?.crewRole ?? seat).toUpperCase(),
        };
        // 우선순위: 같은 유닛 내 중복 배정(물리적으로 불가능)이 hatecrew 충돌(선호 문제)보다
        // 심각하므로 둘 다 성립해도 중복 경고만 표시한다(좌석당 warning 필드는 하나뿐).
        if (pickedThisUnit.has(overrideValue)) {
          warningBySeat[seat] = OVERRIDE_DUPLICATE_SEAT_WARNING;
        } else if (
          conflictsWithCommitted(overrideValue, pickedThisUnit, crewMaster) ||
          conflictsWithCommitted(overrideValue, committedToday, crewMaster)
        ) {
          warningBySeat[seat] = OVERRIDE_HATECREW_WARNING;
        }
        pickedBySeat[seat] = picked;
        overriddenSeats.add(seat);
        pickedThisUnit.add(overrideValue);
        continue;
      }

      const pool = candidatesByRole[seat] ?? [];
      const eligible = pool.filter((c) => {
        if (pickedThisUnit.has(c.employeeNo)) return false;
        if (conflictsWithCommitted(c.employeeNo, pickedThisUnit, crewMaster)) return false;
        if (conflictsWithCommitted(c.employeeNo, committedToday, crewMaster)) return false;
        return true;
      });
      const picked = eligible[0];
      if (!picked) {
        reasonBySeat[seat] =
          pool.length === 0 ? NO_CANDIDATE_REASON : HATECREW_EXHAUSTED_REASON;
        continue;
      }
      pickedBySeat[seat] = picked;
      pickedThisUnit.add(picked.employeeNo);
    }

    // 커밋 반영 — workingById 갱신(다음 유닛의 랭킹에 먹임) + 실제 적용 액션 산출
    for (const seat of missingMissions) {
      const picked = pickedBySeat[seat];
      if (!picked) continue;
      committedToday.add(picked.employeeNo);
      const role = picked.role || seat;
      for (const leg of liveLegs) {
        if (!leg.id) continue;
        const alreadyHasSeat = (leg.crew ?? []).some(
          (c) => (c.mission ?? "").toUpperCase() === seat,
        );
        if (alreadyHasSeat) continue;
        actions.push({ scheduleId: leg.id, crewId: picked.employeeNo, role, mission: seat });
        const updated: Schedule = {
          ...leg,
          crew: [
            ...(leg.crew ?? []),
            { crewId: picked.employeeNo, role, mission: seat } as ScheduleCrew,
          ],
        };
        workingById.set(leg.id, updated);
        const idx = liveLegs.findIndex((l) => l.id === leg.id);
        if (idx >= 0) liveLegs[idx] = updated;
      }
    }

    // 표시용 행 — 결손 유닛(트립)의 레그는 전부 노출한다. 트립 중 한 레그라도 결손이면
    // 나머지(이미 다 찬) 레그도 읽기 전용으로 동반 노출해 TripRail 인접 렌더를 보장한다
    // (레그가 흩어지면 배열 인접 판정 레일이 끊긴다 — schedule-list-panel 과 동일 전제).
    const groupEtd = unit.legs[0]?.etd ?? "";
    for (const origLeg of unit.legs) {
      if (!origLeg.id) continue;
      const wasMissing = (seat: AutoAssignSeat) =>
        missingMissions.includes(seat) &&
        !(origLeg.crew ?? []).some((c) => (c.mission ?? "").toUpperCase() === seat);
      const missingC = wasMissing("C");
      const missingF = wasMissing("F");
      const readOnly = !missingC && !missingF;
      sortKeyById.set(
        origLeg.id,
        `${groupEtd} ${String(origLeg.legSequence ?? 0).padStart(6, "0")}`,
      );

      const buildCell = (seat: AutoAssignSeat, missing: boolean): SeatPlanCell => {
        if (!missing) {
          const existing = (origLeg.crew ?? []).find(
            (c) => (c.mission ?? "").toUpperCase() === seat,
          );
          return {
            kind: "existing",
            employeeNo: existing?.crewId,
            name: crewNameOf(crewMaster, existing?.crewId) ?? existing?.crewId,
            role: existing?.role,
          };
        }
        const candidates = candidatesByRole[seat] ?? [];
        const committedSnapshot = snapshotBySeat[seat];
        if (clearedSeats.has(seat)) {
          return { kind: "cleared", candidates, committedSnapshot };
        }
        const picked = pickedBySeat[seat];
        if (picked) {
          return {
            kind: "planned",
            employeeNo: picked.employeeNo,
            name: picked.name,
            role: picked.role || seat,
            overridden: overriddenSeats.has(seat) || undefined,
            warning: warningBySeat[seat],
            candidates,
            committedSnapshot,
          };
        }
        return {
          kind: "unassignable",
          reason: reasonBySeat[seat],
          candidates,
          committedSnapshot,
        };
      };

      legPlanById.set(origLeg.id, {
        scheduleId: origLeg.id,
        label: origLeg.callsign ?? origLeg.scheduleNo ?? origLeg.id,
        route: `${origLeg.departureHeliportId ?? "?"} → ${origLeg.arrivalHeliportId ?? "?"}`,
        flightDate: origLeg.flightDate,
        tripId: origLeg.tripId,
        legSequence: origLeg.legSequence,
        readOnly,
        c: buildCell("C", missingC),
        f: buildCell("F", missingF),
      });
    }
  }

  const legs = daySchedules
    .filter((s) => legPlanById.has(s.id))
    .sort((a, b) =>
      (sortKeyById.get(a.id) ?? "").localeCompare(sortKeyById.get(b.id) ?? ""),
    )
    .map((s) => legPlanById.get(s.id) as LegAssignPlan);

  return { legs, actions };
}
