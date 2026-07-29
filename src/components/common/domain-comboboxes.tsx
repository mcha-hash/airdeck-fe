"use client";

/**
 * 마스터 PK 참조 전용 도메인 콤보박스 래퍼.
 *
 * Why: shadcn `Select` 로 마스터 PK 참조(`businessNo`/`heliportCode`/`registrationNo`/
 * `employeeNo`/`email`)를 만들면 controlled value 가 `SelectItem` mount 보다 먼저
 * set 되는 경우(외부 진입 `?id=...`, version 전환, 다중 query 병렬 fetch 등)
 * trigger 표시 sync 실패가 반복 발생함. SearchableCombobox 는 items.find 로
 * selected 를 직접 lookup 하므로 mount 순서 무관.
 *
 * 각 래퍼는 내부에서 해당 마스터의 `useXxxList()` 를 호출 + SearchableCombobox 렌더.
 * 사용처는 `<CompanyCombobox value={form.companyId} onChange={...} />` 한 줄로 끝.
 */

import * as React from "react";
import { cn } from "@/lib/utils";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { useCompanyList, type Company } from "@/services/company";
import { useHeliportList, type Heliport } from "@/services/heliport";
import {
  useAircraftList,
  excludeRetiredAircraft,
  type Aircraft,
} from "@/services/aircraft";
import { useCrewList, type Crew } from "@/services/crew";
import { usePassengerList, type Passenger } from "@/services/passenger";
import { displayPassengerEmail } from "@/lib/passenger-email";
import { useLanguage } from "@/components/layout/language-provider";

interface BaseProps {
  value: string;
  onChange: (key: string) => void;
  /** validation 에러 시 outline 강조 */
  error?: boolean;
  /** trigger 추가 className (h-9 기본) */
  className?: string;
  /** 외부에서 강제 disable */
  disabled?: boolean;
  /** placeholder 오버라이드 */
  placeholder?: string;
  "data-testid"?: string;
}

// ─────────────────────────────────────────────────────────────
// Company — PK: businessNo (사업자등록번호) / 표시: companyName
// ─────────────────────────────────────────────────────────────
export function CompanyCombobox({
  value,
  onChange,
  error,
  className,
  disabled,
  placeholder,
  "data-testid": testId,
}: BaseProps) {
  const { t } = useLanguage();
  const query = useCompanyList({});
  const items = (query.data ?? []).filter(
    (c): c is Company & { businessNo: string } =>
      typeof c.businessNo === "string" && c.businessNo.length > 0,
  );
  return (
    <SearchableCombobox
      items={items}
      value={value}
      onChange={(key) => onChange(key)}
      getKey={(c) => c.businessNo}
      getSearchText={(c) => `${c.companyName ?? ""} ${c.businessNo}`}
      renderItem={(c) => (
        <span className="flex items-center gap-2 min-w-0">
          <span className="truncate font-medium">{c.companyName ?? "-"}</span>
          <span className="font-mono text-xs text-muted-foreground">
            ({c.businessNo})
          </span>
        </span>
      )}
      placeholder={
        query.isPending
          ? t({ ko: "불러오는 중...", en: "Loading..." })
          : placeholder ?? t({ ko: "회사 선택", en: "Select company" })
      }
      searchPlaceholder={t({
        ko: "회사명/사업자번호 검색",
        en: "Search company/biz no",
      })}
      emptyMessage={t({ ko: "일치하는 회사 없음", en: "No matches" })}
      disabled={disabled ?? query.isPending}
      className={cn("h-9", error && "border-destructive", className)}
      data-testid={testId}
    />
  );
}

// ─────────────────────────────────────────────────────────────
// Heliport — PK: heliportCode (ICAO/IATA/내부 코드) / 표시: heliportName
// ─────────────────────────────────────────────────────────────
export function HeliportCombobox({
  value,
  onChange,
  error,
  className,
  disabled,
  placeholder,
  "data-testid": testId,
}: BaseProps) {
  const { t } = useLanguage();
  const query = useHeliportList({});
  const items = (query.data ?? []).filter(
    (h): h is Heliport & { heliportCode: string } =>
      typeof h.heliportCode === "string" && h.heliportCode.length > 0,
  );
  return (
    <SearchableCombobox
      items={items}
      value={value}
      onChange={(key) => onChange(key)}
      getKey={(h) => h.heliportCode}
      getSearchText={(h) => `${h.heliportName ?? ""} ${h.heliportCode}`}
      renderItem={(h) => (
        <span className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-sm">{h.heliportCode}</span>
          {h.heliportName && (
            <span className="truncate text-xs text-muted-foreground">
              {h.heliportName}
            </span>
          )}
        </span>
      )}
      placeholder={
        query.isPending
          ? t({ ko: "불러오는 중...", en: "Loading..." })
          : placeholder ?? t({ ko: "헬리포트 선택", en: "Select heliport" })
      }
      searchPlaceholder={t({
        ko: "코드/명칭 검색",
        en: "Search code/name",
      })}
      emptyMessage={t({ ko: "일치하는 헬리포트 없음", en: "No matches" })}
      disabled={disabled ?? query.isPending}
      className={cn("h-9", error && "border-destructive", className)}
      data-testid={testId}
    />
  );
}

// ─────────────────────────────────────────────────────────────
// Aircraft — PK: registrationNo / 표시: registrationNo + aircraftType
// ─────────────────────────────────────────────────────────────
export function AircraftCombobox({
  value,
  onChange,
  error,
  className,
  disabled,
  placeholder,
  "data-testid": testId,
}: BaseProps) {
  const { t } = useLanguage();
  const query = useAircraftList({});
  // 퇴역(RETIRED) 기체 제외. 단 이미 선택된 기체(value)는 유지(편집 호환).
  const items = excludeRetiredAircraft(
    (query.data ?? []).filter(
      (a): a is Aircraft & { registrationNo: string } =>
        typeof a.registrationNo === "string" && a.registrationNo.length > 0,
    ),
    value,
  );
  return (
    <SearchableCombobox
      items={items}
      value={value}
      onChange={(key) => onChange(key)}
      getKey={(a) => a.registrationNo}
      getSearchText={(a) =>
        `${a.registrationNo} ${a.aircraftType ?? ""} ${a.aircraftModel ?? ""}`
      }
      renderItem={(a) => (
        <span className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-sm font-medium">
            {a.registrationNo}
          </span>
          {a.aircraftType && (
            <span className="truncate text-xs text-muted-foreground">
              {a.aircraftType}
              {a.aircraftModel ? ` · ${a.aircraftModel}` : ""}
            </span>
          )}
        </span>
      )}
      placeholder={
        query.isPending
          ? t({ ko: "불러오는 중...", en: "Loading..." })
          : placeholder ?? t({ ko: "기체 선택", en: "Select aircraft" })
      }
      searchPlaceholder={t({
        ko: "등록기호/기종 검색",
        en: "Search reg/type",
      })}
      emptyMessage={t({ ko: "일치하는 기체 없음", en: "No matches" })}
      disabled={disabled ?? query.isPending}
      className={cn("h-9", error && "border-destructive", className)}
      data-testid={testId}
    />
  );
}

// ─────────────────────────────────────────────────────────────
// Crew — PK: employeeNo (사번) / 표시: crewName + employeeNo
// ─────────────────────────────────────────────────────────────
interface CrewComboboxProps extends BaseProps {
  /** 자격 필터 (e.g. C/F/DISP). 지정 시 crewRole 일치하는 인원만 노출 */
  roleFilter?: string;
  /** 임무(좌석) 필터 (e.g. C/F/S/T/H/O/DISP). 지정 시 availableMission 에 해당 코드가 있는 인원만 노출 (신분 무관) */
  missionFilter?: string;
  /** 이미 배정된 사번 (중복 제거) */
  excludeEmployeeNos?: string[];
  /** 경고(동승금지 등) 표시 대상 사번 — 제외하지 않고 목록에 노출하되 배지로 경고 */
  warnEmployeeNos?: string[];
}
export function CrewCombobox({
  value,
  onChange,
  error,
  className,
  disabled,
  placeholder,
  "data-testid": testId,
  roleFilter,
  missionFilter,
  excludeEmployeeNos,
  warnEmployeeNos,
}: CrewComboboxProps) {
  const { t } = useLanguage();
  const query = useCrewList({});
  const exclude = new Set(excludeEmployeeNos ?? []);
  const warn = new Set(warnEmployeeNos ?? []);
  const missionCode = (missionFilter ?? "").toUpperCase();
  const items = (query.data ?? []).filter(
    (c): c is Crew & { employeeNo: string } => {
      if (typeof c.employeeNo !== "string" || c.employeeNo.length === 0)
        return false;
      if (exclude.has(c.employeeNo)) return false;
      if (roleFilter && (c.crewRole ?? "") !== roleFilter) return false;
      if (
        missionCode &&
        !(c.availableMission ?? []).map((m) => m.toUpperCase()).includes(missionCode)
      )
        return false;
      return true;
    },
  );
  return (
    <SearchableCombobox
      items={items}
      value={value}
      onChange={(key) => onChange(key)}
      getKey={(c) => c.employeeNo}
      getSearchText={(c) => `${c.crewName ?? ""} ${c.employeeNo}`}
      renderItem={(c) => (
        <span className="flex items-center gap-2 min-w-0">
          <span className="truncate font-medium">{c.crewName ?? "-"}</span>
          <span className="font-mono text-xs text-muted-foreground">
            ({c.employeeNo})
          </span>
          {warn.has(c.employeeNo) && (
            // 동승금지 경고 배지 — destructive 시맨틱 토큰(dark: 중복 제거)
            <span className="shrink-0 inline-flex items-center gap-1 rounded-sm border border-destructive/20 bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">
              ⚠ {t({ ko: "동승금지", en: "Pairing blocked" })}
            </span>
          )}
          {c.crewRole && (
            <span className="ml-auto text-xs text-muted-foreground">
              {c.crewRole}
            </span>
          )}
        </span>
      )}
      placeholder={
        query.isPending
          ? t({ ko: "불러오는 중...", en: "Loading..." })
          : placeholder ?? t({ ko: "승무원 선택", en: "Select crew" })
      }
      searchPlaceholder={t({
        ko: "이름/사번 검색",
        en: "Search name/empNo",
      })}
      emptyMessage={t({ ko: "일치하는 승무원 없음", en: "No matches" })}
      disabled={disabled ?? query.isPending}
      className={cn("h-9", error && "border-destructive", className)}
      data-testid={testId}
    />
  );
}

// ─────────────────────────────────────────────────────────────
// Passenger — PK: email (PassengerResponse.id == email) / 표시: passengerName
// ─────────────────────────────────────────────────────────────
interface PassengerComboboxProps extends BaseProps {
  /** 이미 배정된 email/id (중복 제거) */
  excludeKeys?: string[];
}
export function PassengerCombobox({
  value,
  onChange,
  error,
  className,
  disabled,
  placeholder,
  "data-testid": testId,
  excludeKeys,
}: PassengerComboboxProps) {
  const { t } = useLanguage();
  const query = usePassengerList({});
  const exclude = new Set(excludeKeys ?? []);
  const items = (query.data ?? []).filter(
    (p): p is Passenger & { id: string } => {
      if (typeof p.id !== "string" || p.id.length === 0) return false;
      if (exclude.has(p.id)) return false;
      return true;
    },
  );
  return (
    <SearchableCombobox
      items={items}
      value={value}
      onChange={(key) => onChange(key)}
      getKey={(p) => p.id}
      getSearchText={(p) => `${p.passengerName ?? ""} ${p.id}`}
      renderItem={(p) => {
        // 이메일 미입력 승객의 합성 식별자(PK)는 표시하지 않는다.
        const email = displayPassengerEmail(p.id);
        return (
          <span className="flex items-center gap-2 min-w-0">
            <span className="truncate font-medium">
              {p.passengerName ?? "-"}
            </span>
            {email ? (
              <span className="font-mono text-xs text-muted-foreground truncate">
                ({email})
              </span>
            ) : null}
          </span>
        );
      }}
      placeholder={
        query.isPending
          ? t({ ko: "불러오는 중...", en: "Loading..." })
          : placeholder ?? t({ ko: "탑승객 선택", en: "Select passenger" })
      }
      searchPlaceholder={t({
        ko: "이름/이메일 검색",
        en: "Search name/email",
      })}
      emptyMessage={t({ ko: "일치하는 탑승객 없음", en: "No matches" })}
      disabled={disabled ?? query.isPending}
      className={cn("h-9", error && "border-destructive", className)}
      data-testid={testId}
    />
  );
}
