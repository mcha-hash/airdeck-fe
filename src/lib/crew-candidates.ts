import { formatLocalTime, type Schedule } from "@/services/schedule";
import type { Crew } from "@/services/crew";

// C/F 는 한 스케줄당 최대 1명만 배정. DISP 등은 복수 허용.
export const SINGLETON_MISSIONS = new Set(["C", "F"]);

// HH:mm 두 시각의 분 차이 — invalid 면 null.
function toMinutes(hhmm: string | undefined | null): number | null {
  if (!hhmm) return null;
  const m = hhmm.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
}

/** 두 [s,e) 구간이 겹치는지 (반-개구간) — 자정 wrap 미고려 (운항 시간이 24h 미만 가정). */
function overlaps(s1: number, e1: number, s2: number, e2: number): boolean {
  return !(e1 <= s2 || s1 >= e2);
}

/** "YYYY-MM-DD" + "HH:mm[:ss]" → 그 날짜의 로컬 자정 기준 절대 분. 자정 wrap 걱정 없이 여러 날에 걸친 구간을 비교하기 위함. */
function toAbsoluteMinutes(
  dateStr: string | undefined | null,
  hhmm: string | undefined | null,
): number | null {
  if (!dateStr) return null;
  const mins = toMinutes(hhmm);
  if (mins == null) return null;
  const dayStart = new Date(`${dateStr}T00:00:00`).getTime();
  if (Number.isNaN(dayStart)) return null;
  return dayStart / 60_000 + mins;
}

/**
 * 이 스케줄(또는 연결편 trip 전체)과 비행시간이 겹치는 다른 운항에 이미 배정된 승무원 사번 집합.
 * 좌석 무관 — 겹치는 시간대에 배정된 사람은 모두 busy 로 본다.
 *
 * @param tripLegs 연결편(trip)의 전체 레그(collectTripLegs 결과). 2개 이상이면 trip 전체
 *   구간(첫 레그 ETD ~ 마지막 레그 ETA)을 기준으로 가용성을 본다 — trip 자체에 속한 레그끼리는
 *   겹침으로 보지 않는다. 미지정/1개 이하면 기존 단일 레그(당일 겹침) 로직을 그대로 쓴다.
 */
export function computeBusyEmployeeNos(
  allSchedules: Schedule[],
  schedule: Schedule | null | undefined,
  tripLegs?: Schedule[],
): Set<string> {
  const busy = new Set<string>();
  if (!schedule) return busy;

  if (tripLegs && tripLegs.length > 1) {
    const tripLegIds = new Set(
      tripLegs.map((l) => l.id).filter((id): id is string => !!id),
    );
    const starts = tripLegs
      .map((l) => toAbsoluteMinutes(l.flightDate, formatLocalTime(l.etd)))
      .filter((v): v is number => v != null);
    const ends = tripLegs
      .map((l) => toAbsoluteMinutes(l.flightDate, formatLocalTime(l.eta)))
      .filter((v): v is number => v != null);
    if (starts.length === 0 || ends.length === 0) return busy;
    const tripStart = Math.min(...starts);
    const tripEnd = Math.max(...ends);

    for (const other of allSchedules) {
      if (!other.id || tripLegIds.has(other.id)) continue;
      if ((other.status ?? "").toUpperCase() === "CANCELED") continue;
      const oStart = toAbsoluteMinutes(other.flightDate, formatLocalTime(other.etd));
      const oEnd = toAbsoluteMinutes(other.flightDate, formatLocalTime(other.eta));
      if (oStart == null || oEnd == null) continue;
      if (!overlaps(tripStart, tripEnd, oStart, oEnd)) continue;
      for (const c of other.crew ?? []) {
        if (c.crewId) busy.add(c.crewId);
      }
    }
    return busy;
  }

  const flightDate = schedule.flightDate;
  const myEtd = toMinutes(formatLocalTime(schedule.etd));
  const myEta = toMinutes(formatLocalTime(schedule.eta));
  if (!flightDate || myEtd == null || myEta == null) return busy;

  for (const other of allSchedules) {
    if (!other.id || other.id === schedule.id) continue;
    if (other.flightDate !== flightDate) continue;
    if ((other.status ?? "").toUpperCase() === "CANCELED") continue;
    const oEtd = toMinutes(formatLocalTime(other.etd));
    const oEta = toMinutes(formatLocalTime(other.eta));
    if (oEtd == null || oEta == null) continue;
    if (!overlaps(myEtd, myEta, oEtd, oEta)) continue;
    for (const c of other.crew ?? []) {
      if (c.crewId) busy.add(c.crewId);
    }
  }
  return busy;
}

// ─── 공유 랭킹 헬퍼 ────────────────────────────────────────────────────────────
// auto-assign 과 추천 패널이 동일한 후보 순서를 사용하도록 순수 함수로 분리.
export interface CandidateInfo {
  employeeNo: string;
  name: string;
  recentHours: number;
  busy: boolean;
  /** 해당 승무원의 crewRole — 배정 요청 시 role 필드로 전송 */
  role: string;
}

export interface PickedCrew {
  crewId: string;
  /** 승무원 자격(crewRole) — 배정 요청의 role 필드 */
  role: string;
  /** 배정된 좌석(mission) */
  seat: string;
  name: string;
  recentHours: number;
}

/**
 * 결손 좌석을 후보 순위대로 채운다 — BE 가 거부하면(같은 날 중복 배정 등) 조용히 다음 후보로 넘어간다.
 * 배정 호출은 caller 가 주입한다(스케줄 상세 탭과 타임라인 미니 다이얼로그가 같은 규칙을 쓰도록 분리).
 *
 * @returns picked = 실제로 배정된 목록, rejectedMissions = 후보를 다 소진하고도 못 채운 좌석
 */
export async function autoAssignSeats(params: {
  candidatesByMission: Record<string, CandidateInfo[]>;
  crewMaster: Crew[];
  targetMissions: string[];
  assign: (body: {
    crewId: string;
    role: string;
    mission: string;
  }) => Promise<unknown>;
  maxTryPerSeat?: number;
}): Promise<{ picked: PickedCrew[]; rejectedMissions: string[] }> {
  const {
    candidatesByMission,
    crewMaster,
    targetMissions,
    assign,
    maxTryPerSeat = 10,
  } = params;
  const picked: PickedCrew[] = [];
  const rejectedMissions: string[] = [];
  const usedThisRun = new Set<string>();

  for (const seat of targetMissions) {
    const sorted = (candidatesByMission[seat] ?? []).filter(
      (c) => !usedThisRun.has(c.employeeNo),
    );
    let assigned = false;
    for (const candidate of sorted.slice(0, maxTryPerSeat)) {
      const empNo = candidate.employeeNo;

      // in-loop hatecrew 가드 — 이번 run 에서 이미 pick 된 crew 와의 충돌은 후보 계산 시점에
      // 알 수 없으므로(그때는 아직 배정 전) 여기서 다시 본다.
      const pickedHatecrewUnion = new Set<string>();
      for (const p of picked) {
        const pMaster = crewMaster.find((cm) => cm.employeeNo === p.crewId);
        for (const hc of pMaster?.hatecrew ?? []) pickedHatecrewUnion.add(hc);
      }
      const candidateMaster = crewMaster.find((cm) => cm.employeeNo === empNo);
      const candidateHatesPicked = (candidateMaster?.hatecrew ?? []).some((hc) =>
        picked.some((p) => p.crewId === hc),
      );
      if (candidateHatesPicked || pickedHatecrewUnion.has(empNo)) {
        console.warn(`[auto-assign] hatecrew conflict skip ${seat}=${empNo}`);
        continue;
      }

      try {
        // mission=좌석, role=해당 승무원의 crewRole
        await assign({
          crewId: empNo,
          role: candidate.role || seat,
          mission: seat,
        });
        picked.push({
          crewId: empNo,
          role: candidate.role || seat,
          seat,
          name: candidate.name,
          recentHours: candidate.recentHours,
        });
        usedThisRun.add(empNo);
        assigned = true;
        break;
      } catch (err) {
        // BE 거부 (같은 날짜 1배정 등). silent 로그 + 다음 후보 시도.
        console.warn(
          `[auto-assign] BE rejected ${seat}=${empNo}, trying next`,
          err,
        );
        continue;
      }
    }
    if (!assigned) rejectedMissions.push(seat);
  }

  return { picked, rejectedMissions };
}

/** 반환: 좌석(mission) 별 CandidateInfo 배열 (정렬 완료, busy/recentHours 포함). */
export function computeCandidatesByRole(params: {
  crewMaster: Crew[];
  crews: Schedule["crew"];
  allSchedules: Schedule[];
  schedule: Schedule;
  targetRoles: string[];
  /** 연결편(trip) 전체 레그 — 지정 시 가용성 판정을 trip 전체 구간 기준으로 확장(computeBusyEmployeeNos 참조). */
  tripLegs?: Schedule[];
}): Record<string, CandidateInfo[]> {
  const { crewMaster, crews, allSchedules, schedule, targetRoles, tripLegs } = params;
  const flightDate = schedule.flightDate;

  const busyEmployeeNos = computeBusyEmployeeNos(allSchedules, schedule, tripLegs);

  // 이 schedule 에 이미 배정된 사람 제외
  const selfAssigned = new Set(
    (crews ?? []).map((c) => c.crewId).filter((k): k is string => !!k),
  );

  // 이미 배정된 crew 들의 hatecrew 합집합 — 양방향 배제용
  const crewMasterByEmpNo = new Map<string, Crew>();
  for (const c of crewMaster) {
    if (c.employeeNo) crewMasterByEmpNo.set(c.employeeNo, c);
  }
  const assignedHatecrewUnion = new Set<string>();
  for (const empNo of selfAssigned) {
    const master = crewMasterByEmpNo.get(empNo);
    for (const hc of master?.hatecrew ?? []) {
      assignedHatecrewUnion.add(hc);
    }
  }

  // 만료일 가드
  const expiryOk = (expiry: string | undefined | null): boolean => {
    if (!expiry || !flightDate) return true;
    return expiry >= flightDate;
  };

  // 최근 30일 비행시간 계산 (호출 중복 방지용 내부 캐시)
  const hoursCache = new Map<string, number>();
  const calcRecent30dHours = (employeeNo: string): number => {
    const cached = hoursCache.get(employeeNo);
    if (cached != null) return cached;
    if (!flightDate) {
      hoursCache.set(employeeNo, 0);
      return 0;
    }
    const ref = new Date(flightDate);
    if (Number.isNaN(ref.getTime())) {
      hoursCache.set(employeeNo, 0);
      return 0;
    }
    const cutoff = new Date(ref);
    cutoff.setDate(ref.getDate() - 30);
    let mins = 0;
    for (const s of allSchedules) {
      if (!s.flightDate) continue;
      if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
      const d = new Date(s.flightDate);
      if (Number.isNaN(d.getTime())) continue;
      if (d < cutoff || d > ref) continue;
      if (!(s.crew ?? []).some((c) => c.crewId === employeeNo)) continue;
      const etdM = toMinutes(formatLocalTime(s.etd));
      const etaM = toMinutes(formatLocalTime(s.eta));
      if (etdM == null || etaM == null) continue;
      let diff = etaM - etdM;
      if (diff < 0) diff += 24 * 60;
      mins += diff;
    }
    const h = mins / 60;
    hoursCache.set(employeeNo, h);
    return h;
  };

  const result: Record<string, CandidateInfo[]> = {};
  for (const role of targetRoles) {
    result[role] = [];
  }

  for (const role of targetRoles) {
    // role 은 좌석 코드(C/F)로 취급 — availableMission 으로 자격 판정
    const seat = role.toUpperCase();
    const eligible = crewMaster.filter((c) => {
      if (!c.employeeNo) return false;
      if (selfAssigned.has(c.employeeNo)) return false;
      if ((c.status ?? "").toUpperCase() !== "ACTIVE") return false;
      // 자격 필터: 해당 좌석을 수행할 수 있는 사람(crewRole 무관)
      if (
        !(c.availableMission ?? []).map((m) => m.toUpperCase()).includes(seat)
      )
        return false;
      if (!expiryOk(c.licenseExpiry)) return false;
      if (!expiryOk(c.medicalExpiry)) return false;
      // hatecrew 양방향 배제
      // 1) 후보 자신의 hatecrew 에 이미 배정된 사람 포함
      if ((c.hatecrew ?? []).some((hc) => selfAssigned.has(hc))) return false;
      // 2) 이미 배정된 누군가가 후보를 hate
      if (assignedHatecrewUnion.has(c.employeeNo)) return false;
      return true;
    });

    const sorted = [...eligible].sort((a, b) => {
      // 1순위: busy(시간대 충돌) 아닌 사람 우선
      const ba = busyEmployeeNos.has(a.employeeNo!) ? 1 : 0;
      const bb = busyEmployeeNos.has(b.employeeNo!) ? 1 : 0;
      if (ba !== bb) return ba - bb;
      // 2순위: 최근 30일 비행시간 적은 순 (FDP 분산)
      const ha = calcRecent30dHours(a.employeeNo!);
      const hb = calcRecent30dHours(b.employeeNo!);
      if (ha !== hb) return ha - hb;
      // 3순위: 사번 asc (deterministic fallback)
      return (a.employeeNo ?? "").localeCompare(b.employeeNo ?? "");
    });

    result[role] = sorted.map((c) => ({
      employeeNo: c.employeeNo!,
      name: c.crewName ?? c.employeeNo!,
      recentHours: calcRecent30dHours(c.employeeNo!),
      busy: busyEmployeeNos.has(c.employeeNo!),
      role: (c.crewRole ?? "").toUpperCase(),
    }));
  }

  return result;
}
