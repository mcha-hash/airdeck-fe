import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type {
  CareerExperienceRow,
  FlightCareerCertificatePdfDocumentProps,
} from "@/components/crew-schedule/flight-career-certificate-pdf-document";
import type { components } from "@/types/api";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

type CrewExperience = components["schemas"]["CrewExperienceResponse"];

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
export async function generateFlightCareerCertificatePdfBlob(
  props: FlightCareerCertificatePdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { FlightCareerCertificatePdfDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import(
      "@/components/crew-schedule/flight-career-certificate-pdf-document"
    ),
  ]);
  const element = React.createElement(
    FlightCareerCertificatePdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}

/** CrewExperienceResponse[] → CareerExperienceRow[] 변환.
 *
 *  매핑 정책 (BE 가 임무별/종류별 세부 분류 데이터를 제공하지 않는 현재 상태):
 *  - 일자: experience.endDate (없으면 startDate)
 *  - 항공기형식: experience.aircraftType
 *  - 착륙횟수: experience.landingCount
 *  - 비행시간: 전체를 "기장(PIC) / 주간 시계 / PIC" 한 곳에 우선 배정 (보수적)
 *  - 그 외 컬럼은 0
 *  - 기타(remarks): experience.organization
 *
 *  BE 가 분류 데이터를 도입하면 그때 세부 매핑 추가.
 *  정렬: 일자 DESC.
 */
export function buildCareerRows(
  experiences: CrewExperience[],
): CareerExperienceRow[] {
  const rows: CareerExperienceRow[] = experiences.map((e, idx) => {
    const hours = e.flightHours ?? 0;
    const totalMinutes = Math.max(0, Math.round(hours * 60));
    const rawDate = e.endDate ?? e.startDate ?? "";
    const date = rawDate ? rawDate.replace(/-/g, ".") : "";
    return {
      id: e.id ?? `exp-${idx}`,
      date,
      aircraftType: e.aircraftType ?? "",
      landings: e.landingCount ?? 0,
      // 임무별 — 모든 시간을 PIC 으로 (BE 분류 미지원 디폴트)
      pic: totalMinutes,
      picSupervised: 0,
      sicNonPic: 0,
      instructor: 0,
      student: 0,
      fe: 0,
      // 종류별 — 모든 시간을 주간 시계 PIC 으로
      dayVfrPic: totalMinutes,
      dayVfrSic: 0,
      dayCcPic: 0,
      dayCcSic: 0,
      nightVfrPic: 0,
      nightVfrSic: 0,
      nightCcPic: 0,
      nightCcSic: 0,
      // 계기 — BE 미지원
      ifrActual: 0,
      ifrSimulated: 0,
      remarks: e.organization ?? "",
    };
  });
  rows.sort((a, b) => b.date.localeCompare(a.date));
  return rows;
}
