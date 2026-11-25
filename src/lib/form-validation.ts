import { z } from "zod";
import type { MessageKey, TFn } from "@/lib/i18n";

// 이 파일의 검증 메시지는 언어 키(lib.form-validation.*)로 둔다.
// flattenIssues 가 t 로 번역하고, zod 기본 메시지 등 키가 아닌 문구는 그대로 둔다.
const KEY_PREFIX = "lib.form-validation.";

// 공통 헬퍼
export const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "lib.form-validation.dateFormat");

export const localTimeString = z
  .string()
  .regex(/^\d{2}:\d{2}$/, "lib.form-validation.timeFormat");

export const uuidString = z.string().uuid("lib.form-validation.invalidUuid");

export const nonEmptyString = z.string().trim().min(1, "lib.form-validation.required");

// HH:mm 두 문자열을 분 단위로 비교 (a < b 이면 음수)
function compareHHmm(a: string, b: string): number {
  const [ah, am] = a.split(":").map((x) => Number.parseInt(x, 10));
  const [bh, bm] = b.split(":").map((x) => Number.parseInt(x, 10));
  return ah * 60 + am - (bh * 60 + bm);
}

// Reservation
export const reservationSchema = z
  .object({
    companyId: nonEmptyString,
    startDate: isoDateString,
    endDate: isoDateString,
    contactPerson: z.string().optional(),
    contactPhone: z.string().optional(),
    contactCategory: z.string().optional(),
    purpose: z.string().optional(),
    region: z.string().optional(),
    internalExternal: z.string().optional(),
    passengerCount: z.number().int().min(0).optional(),
    memo: z.string().optional(),
  })
  .refine((v) => v.startDate <= v.endDate, {
    message: "lib.form-validation.startDateBeforeEndDate",
    path: ["endDate"],
  });

// Schedule — BE ScheduleCreateRequest 기준 필수 필드: aircraftId, departureHeliportId, arrivalHeliportId, flightDate
export const scheduleSchema = z
  .object({
    flightDate: isoDateString,
    departureHeliportId: nonEmptyString,
    arrivalHeliportId: nonEmptyString,
    aircraftId: nonEmptyString,
    etd: z.string().optional(),
    eta: z.string().optional(),
    callsign: z.string().optional(),
    routeDescription: z.string().optional(),
    memo: z.string().optional(),
    passengerCount: z.number().int().min(0).optional(),
  })
  .refine(
    (v) => {
      if (!v.etd || !v.eta) return true;
      if (!/^\d{2}:\d{2}$/.test(v.etd) || !/^\d{2}:\d{2}$/.test(v.eta)) {
        return true;
      }
      // 도착이 자정(00:00)이면 "하루 끝(24:00)" 으로 해석 — 밤 12시에 끝나는 운항 허용.
      // (timeline-primitives 의 computeBarPosition 도 eta<etd 를 +24h wrap 으로 동일 처리)
      if (v.eta === "00:00") return true;
      return compareHHmm(v.etd, v.eta) < 0;
    },
    {
      message: "lib.form-validation.etaAfterEtd",
      path: ["eta"],
    }
  );

// Crew
// BE 응답에서 optional 필드가 null 로 내려오는 경우가 있어 .nullish() 로 null/undefined 모두 허용
const optionalDate = z.union([isoDateString, z.literal("")]).nullish();
const optionalEmail = z
  .union([z.string().email("lib.form-validation.invalidEmail"), z.literal("")])
  .nullish();

export const crewSchema = z.object({
  employeeNo: nonEmptyString,
  crewName: nonEmptyString,
  nameEn: z.string().nullish(),
  crewRole: z.string().nullish(),
  licenseType: z.string().nullish(),
  licenseNo: z.string().nullish(),
  licenseExpiry: optionalDate,
  medicalExpiry: optionalDate,
  phone: z.string().nullish(),
  email: optionalEmail,
  birthDate: optionalDate,
  totalFlightHours: z.number().min(0).nullish(),
  status: z.string().nullish(),
  hireDate: optionalDate,
  weightKg: z.number().min(0).nullish(),
});

// Passenger — customer_passenger PK = email (스키마 개편 #8).
// email 은 PK 라 BE insert 에 값이 있어야 하지만, 사용자 입력은 선택 항목이다.
// 미입력 시 저장 직전에 lib/passenger-email 의 합성 식별자를 발급해 PK 자리를 채운다.
// 여기서는 "입력된 경우에만" 이메일 형식을 검증한다.
export const passengerSchema = z.object({
  passengerName: nonEmptyString,
  email: optionalEmail,
  nameEn: z.string().nullish(),
  birthDate: optionalDate,
  gender: z.string().nullish(),
  nationality: z.string().nullish(),
  companyId: z.string().nullish(),
  internalExternal: z.string().nullish(),
  position: z.string().nullish(),
  weightKg: z.number().min(0).nullish(),
  phone: z.string().nullish(),
  address: z.string().nullish(),
  emergencyContact: z.string().nullish(),
  emergencyPhone: z.string().nullish(),
  idType: z.string().nullish(),
  idNumber: z.string().nullish(),
  privacyConsent: z.string().nullish(),
  privacyExpiryDate: optionalDate,
  memo: z.string().nullish(),
});

// DailyFlightLog (FE-only store 기반, Phase 4 BE 연동 전)
export const dailyFlightLogSchema = z.object({
  date: nonEmptyString,
  modifier: nonEmptyString,
});

// OpsClearance
export const opsClearanceSchema = z
  .object({
    clearanceNo: z.string().trim().min(1, "lib.form-validation.enterPermitNo"),
    scheduleId: z.string().optional(),
    approver: z.string().optional(),
    validFrom: z.string().optional(),
    validTo: z.string().optional(),
    status: z.string().optional(),
    memo: z.string().optional(),
  })
  .refine((d) => !d.validFrom || !d.validTo || d.validFrom <= d.validTo, {
    message: "lib.form-validation.validToBeforeValidFrom",
    path: ["validTo"],
  });

// MilitaryPermit
export const militaryPermitSchema = z
  .object({
    permitNo: z.string().trim().min(1, "lib.form-validation.enterPermitNo"),
    departureHeliportId: z.string().optional(),
    arrivalHeliportId: z.string().optional(),
    waypointSequence: z.array(z.string()).optional(),
    issuingAuthority: z.string().optional(),
    validFrom: z.string().optional(),
    validTo: z.string().optional(),
    status: z.string().optional(),
    documentPath: z.string().optional(),
  })
  .refine(
    (d) => !d.validFrom || !d.validTo || d.validFrom <= d.validTo,
    {
      message: "lib.form-validation.validToBeforeValidFrom",
      path: ["validTo"],
    }
  );

// Zod safeParse 실패 결과를 path[0] 기준 평탄 맵으로 변환
export function flattenIssues(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
  t: TFn
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (key === undefined) continue;
    const keyStr = String(key);
    if (!(keyStr in result)) {
      result[keyStr] = issue.message.startsWith(KEY_PREFIX)
        ? t(issue.message as MessageKey)
        : issue.message;
    }
  }
  return result;
}
