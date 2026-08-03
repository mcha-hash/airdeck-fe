// 트랜잭션 로그 diff 재구성 — transaction-log 상세 패널과 스케줄 입력 이력에서 공용.
// BE 는 context 에 "변경된 필드만" 담으므로, 이전 값은 같은 targetId 의 과거 로그를
// 거슬러 올라가 누적 재구성해야 한다.
import type { TransactionLog } from "@/services/transaction-logs";

export type DiffEntry = {
  key: string;
  prev: unknown;
  curr: unknown;
};

// current.context 의 각 키에 대해, history 를 시간순으로 거슬러 올라가
// 같은 키가 마지막으로 등장한 값을 "이전 값" 으로 사용한다.
export function buildContextDiff(
  current: TransactionLog,
  history: TransactionLog[],
): DiffEntry[] {
  const ctx = (current.context ?? {}) as Record<string, unknown>;
  const keys = Object.keys(ctx);
  if (keys.length === 0) return [];

  const sorted = [...history].sort((a, b) => {
    const at = a.time ? new Date(a.time).getTime() : 0;
    const bt = b.time ? new Date(b.time).getTime() : 0;
    return at - bt;
  });

  let prior: TransactionLog[];
  if (current.id != null) {
    const idx = sorted.findIndex((h) => h.id === current.id);
    prior = idx >= 0 ? sorted.slice(0, idx) : sorted;
  } else {
    const ct = current.time ? new Date(current.time).getTime() : Infinity;
    prior = sorted.filter((h) => {
      const ht = h.time ? new Date(h.time).getTime() : 0;
      return ht < ct;
    });
  }

  return keys.map((key) => {
    let prev: unknown = undefined;
    for (let i = prior.length - 1; i >= 0; i--) {
      const pCtx = (prior[i].context ?? {}) as Record<string, unknown>;
      if (key in pCtx) {
        prev = pCtx[key];
        break;
      }
    }
    return { key, prev, curr: ctx[key] };
  });
}

export function formatDiffValue(v: unknown): string {
  if (v === undefined) return "—";
  if (v === null) return "null";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

export function isUnchanged(prev: unknown, curr: unknown): boolean {
  if (prev === undefined) return false;
  try {
    return JSON.stringify(prev) === JSON.stringify(curr);
  } catch {
    return prev === curr;
  }
}
