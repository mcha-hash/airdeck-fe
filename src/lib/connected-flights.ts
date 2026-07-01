// 연결편(이어진 편) 추출 — fleet·crew 타임라인 공용
// ─────────────────────────────────────────────────────────────────────────────
// 같은 기체(fleet) 또는 같은 승무원(crew)이 하루 안에서 공간 연속(prev 도착 =
// next 출발)으로 이어 운항하는 편들을 "체인"으로 묶는다. 시각화(점선 커넥터)와
// crew 휴식블록 한정(체인 마지막 편에만 부여)에 쓰인다.
//
// BE trip(운항 묶음) 도입 시 keyOf 를 `s => [s.tripId]` 한 줄로 교체하면 됨.
// linkRule 은 그때 버려도 되고, 렌더 로직은 불변.

import type { Schedule } from "@/services/schedule";
import {
  timeToMinutes,
  normalizeWrappedDiff,
} from "@/components/common/timeline-primitives";

/** 그룹핑 키 추출자 — 스케줄 1건이 복수 키(예: 크루 여러 명)에 속할 수 있어 배열 반환 */
export type KeyOf = (s: Schedule) => string[];

/** 인접 두 편이 이어지는지 판정 — 정렬된 그룹 내 (prev, next) 쌍에 적용 */
export type LinkRule = (prev: Schedule, next: Schedule) => boolean;

export interface ConnectedFlightsOptions {
  /** 필수 — 스케줄을 어떤 축(기체/크루/…)으로 묶을지 */
  keyOf: KeyOf;
  /** 인접 판정 규칙 (기본: 같은 날 + 공간연속 + 시간겹침 없음) */
  linkRule?: LinkRule;
  /** 이어짐으로 볼 최대 지상 대기(분). 초과하면 별개 체인으로 분리. 미지정 시 미적용 */
  maxGapMin?: number;
}

/** 연결된 편들의 묶음 — legs 는 (flightDate, etd) 오름차순 정렬 */
export interface FlightChain {
  /** keyOf 가 부여한 그룹 키 (기체번호·crewId 등) */
  key: string;
  legs: Schedule[];
  /** 2편 이상 이어졌는지 — 커넥터 렌더 여부 판단용 */
  isMultiLeg: boolean;
  /** 첫 편 출발 "HH:mm" */
  firstDeparture: string;
  /** 마지막 편 도착 "HH:mm" */
  lastArrival: string;
}

// (flightDate, etd) 오름차순. ofp-draft 의 sortSchedules 와 동일 규칙을 로컬 인라인
// (generic 타임라인 lib 이 문서용 무거운 의존 체인에 커플되지 않도록).
function sortByDateThenEtd(schedules: Schedule[]): Schedule[] {
  return [...schedules].sort((a, b) => {
    const da = a.flightDate ?? "9999-99-99";
    const db = b.flightDate ?? "9999-99-99";
    if (da !== db) return da.localeCompare(db);
    const ta = a.etd ?? "99:99:99";
    const tb = b.etd ?? "99:99:99";
    return String(ta).localeCompare(String(tb));
  });
}

// "HH:mm[:ss]" → 분. timeToMinutes 는 앞 2필드만 쓰므로 초는 무시됨.
function etaMin(s: Schedule): number | null {
  return s.eta ? timeToMinutes(s.eta) : null;
}
function etdMin(s: Schedule): number | null {
  return s.etd ? timeToMinutes(s.etd) : null;
}

function makeDefaultLinkRule(maxGapMin?: number): LinkRule {
  return (prev, next) => {
    // 같은 날만 — v1 은 자정 넘는 연결을 커넥터에서 다루지 않는다.
    if (!prev.flightDate || !next.flightDate) return false;
    if (prev.flightDate !== next.flightDate) return false;

    // 공간 연속 — 이전 편 도착지 == 다음 편 출발지.
    const prevArr = prev.arrivalHeliportId;
    const nextDep = next.departureHeliportId;
    if (!prevArr || !nextDep || prevArr !== nextDep) return false;

    // 시간 연속 — 다음 편이 이전 편 도착 이후 출발(gap≥0). 겹치면(이중배정) 이어짐 아님.
    // normalizeWrappedDiff: 자정 wrap 을 보정해 |diff|>12h 는 wrap 으로 간주.
    // (실제 연결편 지상대기는 분~수시간 규모라 12h 초과 gap 은 별개 편으로 취급하는 게 맞음.)
    const prevEta = etaMin(prev);
    const nextEtd = etdMin(next);
    if (prevEta === null || nextEtd === null) return false;
    const gap = normalizeWrappedDiff(nextEtd - prevEta);
    if (gap < 0) return false;
    if (maxGapMin != null && gap > maxGapMin) return false;
    return true;
  };
}

function fmt(time: string | undefined): string {
  if (!time) return "";
  const [h = "00", m = "00"] = time.split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

/**
 * 스케줄 목록에서 연결편 체인을 추출한다.
 *
 * 내부: CANCELED 제외 → keyOf 로 그룹핑 → (flightDate, etd) 정렬 →
 * 인접쌍 linkRule 로 체인 분할. 단일 편도 길이 1 체인으로 반환(isMultiLeg=false).
 */
export function computeConnectedFlights(
  schedules: Schedule[],
  { keyOf, linkRule, maxGapMin }: ConnectedFlightsOptions,
): FlightChain[] {
  const link = linkRule ?? makeDefaultLinkRule(maxGapMin);

  // CANCELED 제외 후 keyOf 로 그룹핑 (첫 등장 키 순서 유지).
  const groups = new Map<string, Schedule[]>();
  for (const s of schedules) {
    if ((s.status ?? "").toUpperCase() === "CANCELED") continue;
    for (const key of keyOf(s)) {
      if (!key) continue;
      const bucket = groups.get(key);
      if (bucket) bucket.push(s);
      else groups.set(key, [s]);
    }
  }

  const chains: FlightChain[] = [];
  for (const [key, groupSchedules] of groups) {
    const sorted = sortByDateThenEtd(groupSchedules);
    let current: Schedule[] = [];
    const flush = () => {
      if (current.length === 0) return;
      const first = current[0];
      const last = current[current.length - 1];
      chains.push({
        key,
        legs: current,
        isMultiLeg: current.length > 1,
        firstDeparture: fmt(first.etd),
        lastArrival: fmt(last.eta),
      });
      current = [];
    };
    for (const s of sorted) {
      if (current.length > 0 && !link(current[current.length - 1], s)) {
        flush();
      }
      current.push(s);
    }
    flush();
  }
  return chains;
}
