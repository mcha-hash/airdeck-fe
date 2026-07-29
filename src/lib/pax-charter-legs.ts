// 장기전세(LONG_TERM_CHARTER) 탑승객 명단 PDF 용 구간 데이터 조립 — 순수 함수.
// 연결편 체인(legs)과 leg 별 탑승객을 받아, 양식이 요구하는
// "전체 경로 체인 문자열" + "2구간씩 묶인 표 단위" 로 변환한다.
//
// 양식은 표 하나에 (구간 / 수화물) 컬럼 쌍을 2개까지만 담으므로,
// 구간이 3개 이상이면 같은 페이지에 표를 반복해서 그린다.

/** 표의 (구간 / 수화물) 컬럼 한 쌍에 해당하는 1개 구간 */
export interface CharterSegment {
  /** "수원-구미" — 헬리포트 한글 마스터명 기준 */
  label: string;
  rows: CharterPaxRow[];
}

export interface CharterPaxRow {
  name: string;
  /** 미입력 시 null */
  baggageKg: number | null;
}

export interface CharterLegInput {
  id?: string;
  departureHeliportId?: string;
  arrivalHeliportId?: string;
}

export interface CharterPassengerInput {
  passengerName?: string;
  baggageWeight?: number;
}

export interface BuildCharterLegsInput {
  /** 연결편 체인의 leg 들 — (flightDate, etd) 오름차순 가정 */
  legs: CharterLegInput[];
  /** leg.id → 해당 leg 탑승객 목록 */
  passengersByLegId: Record<string, CharterPassengerInput[]>;
  /** heliportCode → 한글 마스터명 */
  heliportNameByCode: Record<string, string>;
}

export interface CharterLegsResult {
  /** 전체 경로 체인 — "수원-구미-수원" */
  routeChain: string;
  /** 표 단위 — 표 1개당 최대 2구간 */
  segmentPairs: CharterSegment[][];
}

/** 표 하나에 들어가는 구간 수 — 양식 고정(구간/수화물 2쌍) */
export const CHARTER_SEGMENTS_PER_TABLE = 2;

/** 코드 → 마스터 한글명. 마스터에 없으면 코드 그대로 노출(축약 매핑 만들지 않음). */
function heliportLabel(
  code: string | undefined,
  byCode: Record<string, string>,
): string {
  if (!code) return "";
  const name = byCode[code];
  return name ? name : code;
}

export function buildCharterLegs({
  legs,
  passengersByLegId,
  heliportNameByCode,
}: BuildCharterLegsInput): CharterLegsResult {
  const segments: CharterSegment[] = [];
  // 경로 체인 — 이전 도착지와 다음 출발지가 같으면 한 번만 넣는다(연결편 정상 케이스).
  const chain: string[] = [];

  for (const leg of legs) {
    const dep = heliportLabel(leg.departureHeliportId, heliportNameByCode);
    const arr = heliportLabel(leg.arrivalHeliportId, heliportNameByCode);

    if (dep && chain[chain.length - 1] !== dep) chain.push(dep);
    if (arr) chain.push(arr);

    const legPassengers = leg.id ? passengersByLegId[leg.id] : undefined;
    const paxList = legPassengers ? legPassengers : [];

    segments.push({
      label: dep && arr ? `${dep}-${arr}` : dep || arr,
      rows: paxList.map((p) => ({
        name: p.passengerName ? p.passengerName : "",
        baggageKg:
          typeof p.baggageWeight === "number" ? p.baggageWeight : null,
      })),
    });
  }

  const segmentPairs: CharterSegment[][] = [];
  for (let i = 0; i < segments.length; i += CHARTER_SEGMENTS_PER_TABLE) {
    segmentPairs.push(segments.slice(i, i + CHARTER_SEGMENTS_PER_TABLE));
  }

  return { routeChain: chain.join("-"), segmentPairs };
}
