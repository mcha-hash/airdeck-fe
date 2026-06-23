import type { SchedulePassengerEntry } from "@/services/schedule";
import type { Passenger } from "@/services/passenger";
import type { Crew } from "@/services/crew";

// PAX manifest 양식은 `schedule-pax-pdf-document.tsx` 의 @react-pdf/renderer 컴포넌트로 렌더링된다.
// 본 파일은 schedule entry → PDF row 매핑 헬퍼와 그 입력 타입만 보관한다.

export interface PaxPrintCrew {
  empNo: string;
  /** 신분 코드 — C(기장)/F(부기장)/MECHANIC/… (대문자). 정렬·양식 표시는 신분 기준 유지 */
  role: string;
  /** 좌석/임무 코드 — 이 운항에서 실제 탑승한 좌석(C/F/…). pilotName lookup 에 사용 */
  mission?: string | null;
  name: string;
  birthDate?: string;
  /** 승무원 주소는 회사명으로 고정 — 양식 관행 */
  affiliation?: string;
}

export interface PaxPrintPassenger {
  name: string;
  birthDate?: string;
  /** 양식의 "주소" — 회사명 (소속 회사) 으로 표기 */
  affiliation?: string;
  note?: string;
}

/** 외부에서 쉽게 데이터 매핑할 수 있는 헬퍼 — Crew/Passenger master + schedule entry 를 PaxPrintCrew/Passenger 로 변환 */
export function mapPaxPrintRows(args: {
  crews: { crewId?: string; role?: string; mission?: string | null; crewName?: string }[];
  crewMaster: Map<string, Crew & { employeeNo: string }>;
  passengers: SchedulePassengerEntry[];
  passengerMaster: Map<string, Passenger & { id: string }>;
  /** businessNo → companyName lookup. 양식 "소속" 컬럼에 회사명 표기용. */
  companyMap?: Record<string, string>;
  operatorLabel?: string;
}): { crewRows: PaxPrintCrew[]; passengerRows: PaxPrintPassenger[] } {
  const {
    crews,
    crewMaster,
    passengers,
    passengerMaster,
    companyMap = {},
    operatorLabel,
  } = args;

  // role 우선순위: C(기장) > F(부기장) > DISP(운항관리사) > 나머지
  const roleOrder = (r: string) =>
    r === "C" ? 0 : r === "F" ? 1 : r === "DISP" ? 2 : 3;
  const orderedCrews = [...crews].sort(
    (a, b) =>
      roleOrder((a.role ?? "").toUpperCase()) -
      roleOrder((b.role ?? "").toUpperCase()),
  );

  const crewRows: PaxPrintCrew[] = orderedCrews
    .filter((c) => c.crewId)
    .map((c) => {
      const m = c.crewId ? crewMaster.get(c.crewId) : undefined;
      return {
        empNo: c.crewId ?? "",
        role: (c.role ?? "").toUpperCase(),
        mission: c.mission ?? null,
        name: m?.crewName ?? c.crewName ?? c.crewId ?? "",
        birthDate: m?.birthDate,
        affiliation: operatorLabel,
      };
    });

  const passengerRows: PaxPrintPassenger[] = passengers.map((p) => {
    const m = p.passengerId ? passengerMaster.get(p.passengerId) : undefined;
    // 양식의 "소속" — companyId(=businessNo) → companyName lookup. 매핑 실패 시 companyId 자연키 fallback.
    const companyName =
      m?.companyId && companyMap[m.companyId]
        ? companyMap[m.companyId]
        : (m?.companyId ?? "");
    return {
      name: p.passengerName ?? m?.passengerName ?? "",
      birthDate: m?.birthDate,
      affiliation: companyName,
      note: p.seatNo ?? "",
    };
  });

  return { crewRows, passengerRows };
}
