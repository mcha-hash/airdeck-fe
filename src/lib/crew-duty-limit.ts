import type { Msg } from "@/lib/i18n";
import type { DutyLimit } from "@/services/crew";

// 근무/승무 법정 누적 한도(FOM 2.8.1) 파생 로직 — 대시보드 집계 + 상세 섹션 공용.
// 원자료: BE DutyLimitResponse(items[]: category×window 별 used/limit/remaining/exceeded).

type LangMap = Msg;

// 잔여 비율이 이 값 이하이면 "임박"(WARNING). 초과는 BE exceeded 플래그가 우선.
export const DUTY_LIMIT_WARN_REMAINING_RATIO = 0.1;

// 한도 바 색상 톤 — 섹션·타임라인 공용. exceeded 우선, 잔여 임박이면 warning.
export type DutyItemTone = "exceeded" | "warning" | "normal";

export function dutyItemTone(
  used: number,
  limit: number,
  exceeded: boolean,
): DutyItemTone {
  if (exceeded) return "exceeded";
  if (limit > 0 && (limit - used) / limit <= DUTY_LIMIT_WARN_REMAINING_RATIO)
    return "warning";
  return "normal";
}

export const DUTY_TONE_BAR: Record<DutyItemTone, string> = {
  exceeded: "bg-destructive",
  warning: "bg-warning",
  normal: "bg-success",
};

/** 근무시간 카테고리만 추출 (BE category 문자열에 "근무" 포함). 없으면 전체 반환. */
export function dutyOnlyItems<T extends { category?: string }>(items: T[]): T[] {
  const duty = items.filter((i) => (i.category ?? "").includes("근무"));
  return duty.length > 0 ? duty : items;
}

export type DutyLimitStatus = "EXCEEDED" | "WARNING";

export interface DutyLimitAttentionItem {
  employeeNo: string;
  crewName: string;
  status: DutyLimitStatus;
  /** 가장 빠듯한 항목 라벨 (예: "승무시간 · 연속 28일") */
  reason: string;
}

export interface DutyLimitBucket {
  total: number;
  exceeded: number;
  warning: number;
}

/** 한 항목이 임박(WARNING)인지 — 초과 아님 + 잔여비율 ≤ 임계. */
function isNearLimit(used: number, limit: number): boolean {
  return limit > 0 && (limit - used) / limit <= DUTY_LIMIT_WARN_REMAINING_RATIO;
}

function itemLabel(category?: string, window?: string): string {
  return [category, window].filter(Boolean).join(" · ");
}

/**
 * 전 승무원 duty-limits 응답에서 주의 대상(초과/임박)만 추출.
 * - 초과 항목 1개 이상 → EXCEEDED (가장 먼저 초과된 항목을 reason 으로)
 * - 초과는 없으나 임박 항목 있음 → WARNING (잔여비율 최저 항목을 reason 으로)
 */
export function findDutyLimitAttention(
  responses: DutyLimit[],
): DutyLimitAttentionItem[] {
  const out: DutyLimitAttentionItem[] = [];
  for (const r of responses) {
    if (!r) continue;
    const items = r.items ?? [];
    const employeeNo = r.crewMemberId ?? "";
    const crewName = r.crewName ?? employeeNo;

    const exceededItem = items.find((i) => i.exceeded === true);
    if (exceededItem) {
      out.push({
        employeeNo,
        crewName,
        status: "EXCEEDED",
        reason: itemLabel(exceededItem.category, exceededItem.window),
      });
      continue;
    }

    // 잔여비율이 가장 낮은(=가장 빠듯한) 임박 항목 선택.
    let worst: { ratio: number; label: string } | null = null;
    for (const i of items) {
      const used = i.usedHours ?? 0;
      const limit = i.limitHours ?? 0;
      if (!isNearLimit(used, limit)) continue;
      const ratio = (limit - used) / limit;
      if (!worst || ratio < worst.ratio) {
        worst = { ratio, label: itemLabel(i.category, i.window) };
      }
    }
    if (worst) {
      out.push({ employeeNo, crewName, status: "WARNING", reason: worst.label });
    }
  }
  // 초과 먼저, 그 안에서 이름순.
  return out.sort((a, b) => {
    if (a.status !== b.status) return a.status === "EXCEEDED" ? -1 : 1;
    return a.crewName.localeCompare(b.crewName);
  });
}

export function bucketDutyLimit(
  items: DutyLimitAttentionItem[],
): DutyLimitBucket {
  return {
    total: items.length,
    exceeded: items.filter((i) => i.status === "EXCEEDED").length,
    warning: items.filter((i) => i.status === "WARNING").length,
  };
}

export const DUTY_LIMIT_STATUS_LABEL: Record<DutyLimitStatus, LangMap> = {
  EXCEEDED: { key: "lib.crew-duty-limit.exceeded" },
  WARNING: { key: "lib.crew-duty-limit.warning" },
};
