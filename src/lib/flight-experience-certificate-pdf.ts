import type { Msg } from "@/lib/i18n";
import * as React from "react";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type {
  ExperienceRow,
  FlightExperienceCertificatePdfDocumentProps,
} from "@/components/crew-schedule/flight-experience-certificate-pdf-document";
import type { Schedule } from "@/services/schedule";
import { formatLocalTime } from "@/services/schedule";
import { performedCount } from "@/lib/crew-currency";

export { safePdfFilename, downloadBlob } from "@/lib/pdf-utils";

// @react-pdf/renderer 는 client-only → dynamic import 로 lazy load.
// crew detail panel 의 documents 탭 미리보기 다이얼로그 열릴 때만 fetch 됨.

export async function generateFlightExperienceCertificatePdfBlob(
  props: FlightExperienceCertificatePdfDocumentProps,
): Promise<Blob> {
  const [{ pdf }, { FlightExperienceCertificatePdfDocument }] =
    await Promise.all([
      import("@react-pdf/renderer"),
      import(
        "@/components/crew-schedule/flight-experience-certificate-pdf-document"
      ),
    ]);
  const element = React.createElement(
    FlightExperienceCertificatePdfDocument,
    props,
  ) as unknown as ReactElement<DocumentProps>;
  const instance = pdf(element);
  return instance.toBlob();
}

// ─── Row hydrate ────────────────────────────────────────────────────

function diffMinutes(a: string, b: string): number {
  if (!a || !b) return 0;
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  if ([ah, am, bh, bm].some(Number.isNaN)) return 0;
  let mins = bh * 60 + bm - (ah * 60 + am);
  if (mins < 0) mins += 24 * 60;
  return mins;
}

/** 비행시간을 양식 컨벤션 "H+MM" 으로 포맷. ex: 50분 → "0+50", 75분 → "1+15" */
function formatHmm(mins: number): string {
  if (mins <= 0) return "-";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}+${String(m).padStart(2, "0")}`;
}

/** crewRole enum(C/F/DISP) → 한글 직무명 매핑. 미매칭 시 원본 그대로. */
function roleToKr(role: string | undefined): string {
  const u = (role ?? "").toUpperCase();
  if (u === "C") return "기장";
  if (u === "F") return "부기장";
  if (u === "DISP") return "운항관리사";
  return role ?? "-";
}

export interface BuildExperienceRowsOptions {
  /** 매칭 대상 crew 의 사번. schedule.crew[].employeeNo 와 매칭. */
  employeeNo: string;
  /** 기간 — 기본 90일. asOf - rangeDays 부터 asOf 까지 (inclusive). */
  rangeDays: number;
  /** 기준일 — 기본 오늘 */
  asOf?: Date;
  /** crew master 의 role fallback (schedule.crew[] 매칭 실패 시) */
  fallbackRole?: string;
}

/** FINISHED 스케줄 → ExperienceRow[] 변환.
 *  - flightDate DESC 정렬
 *  - asOf - rangeDays ~ asOf 범위 필터
 *  - block time = ATD→ATA 우선, fallback ETD→ETA
 *  - role 은 해당 schedule.crew[] 에서 employeeNo 매칭, 실패 시 fallbackRole
 *  - flightRule 은 BE 미지원 → "VFR" 디폴트
 */
export function buildExperienceRows(
  schedules: Schedule[],
  opts: BuildExperienceRowsOptions,
): ExperienceRow[] {
  const { employeeNo, rangeDays, asOf, fallbackRole } = opts;
  const ref = asOf ? new Date(asOf) : new Date();
  ref.setHours(0, 0, 0, 0);
  const from = new Date(ref);
  from.setDate(ref.getDate() - rangeDays);

  const rows: ExperienceRow[] = schedules
    .filter((s) => (s.status ?? "").toUpperCase() === "FINISHED")
    .filter((s) => {
      if (!s.flightDate) return false;
      const d = new Date(s.flightDate);
      if (Number.isNaN(d.getTime())) return false;
      d.setHours(0, 0, 0, 0);
      return d >= from && d <= ref;
    })
    .map((s) => {
      const etd = formatLocalTime(s.etd);
      const eta = formatLocalTime(s.eta);
      const atd = formatLocalTime(s.atd);
      const ata = formatLocalTime(s.ata);
      const mins =
        atd && ata ? diffMinutes(atd, ata) : diffMinutes(etd, eta);
      // schedule.crew[].crewId 는 employee_no 자연키 (panel 의 assignedSchedules 필터와 동일 컨벤션).
      const myCrew = (s.crew ?? []).find((c) => c.crewId === employeeNo);
      const roleRaw = myCrew?.role ?? fallbackRole;
      const from_ = s.departureHeliportId ?? "";
      const to_ = s.arrivalHeliportId ?? "";
      const route = from_ && to_ ? `${from_}/${to_}` : from_ || to_ || "-";
      return {
        id: s.id ?? s.scheduleNo ?? `${s.flightDate}-${etd}`,
        date: s.flightDate ?? "",
        role: roleToKr(roleRaw),
        aircraftType: s.aircraftId ?? "",
        flightTime: formatHmm(mins),
        flightRule: "VFR",
        route,
        // 개인 경력이라 본인이 수행한 착륙만 산입한다 (BE currency 산정과 같은 귀속 규칙).
        // 수행자 미기재편은 종전대로 1회, 기재됐는데 타인이면 0회.
        landings: performedCount(s.landingBy, s.landingCount, employeeNo),
      };
    });
  rows.sort((a, b) => b.date.localeCompare(a.date));
  return rows;
}

/** 다이얼로그 rightPanel 의 기간 select 라벨 옵션. */
export const EXPERIENCE_PERIOD_OPTIONS: ReadonlyArray<{
  days: number;
  label: Msg;
}> = [
  { days: 30, label: { key: "lib.flight-experience-certificate-pdf.label" } },
  { days: 90, label: { key: "lib.flight-experience-certificate-pdf.label_2" } },
  { days: 180, label: { key: "lib.flight-experience-certificate-pdf.label_3" } },
  { days: 365, label: { key: "lib.flight-experience-certificate-pdf.label_4" } },
];
