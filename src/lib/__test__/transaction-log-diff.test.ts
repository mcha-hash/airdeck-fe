import {
  buildContextDiff,
  formatDiffValue,
  isUnchanged,
} from "@/lib/transaction-log-diff";
import type { TransactionLog } from "@/services/transaction-logs";

const mk = (
  id: string,
  time: string,
  context: Record<string, unknown>
): TransactionLog => ({
  id,
  endpoint: "/api/v1/operational-schedules",
  targetId: "s-1",
  action: "PATCH",
  userId: "admin",
  time,
  context: context as TransactionLog["context"],
});

describe("buildContextDiff", () => {
  test("과거 로그에서 같은 키의 마지막 값을 prev 로 재구성", () => {
    const first = mk("1", "2026-08-01T09:00:00+09:00", { atd: "09:00" });
    const second = mk("2", "2026-08-01T10:00:00+09:00", { atd: "09:12" });

    const diff = buildContextDiff(second, [first, second]);

    expect(diff).toEqual([{ key: "atd", prev: "09:00", curr: "09:12" }]);
  });

  test("이전 로그가 없으면 prev 는 undefined (신규 입력)", () => {
    const only = mk("1", "2026-08-01T09:00:00+09:00", { atd: "09:00" });

    const diff = buildContextDiff(only, [only]);

    expect(diff).toEqual([{ key: "atd", prev: undefined, curr: "09:00" }]);
  });

  test("다른 필드만 담은 중간 로그는 prev 판정에 영향을 주지 않는다", () => {
    const a = mk("1", "2026-08-01T09:00:00+09:00", { atd: "09:00" });
    const b = mk("2", "2026-08-01T09:30:00+09:00", { ata: "10:00" });
    const c = mk("3", "2026-08-01T10:00:00+09:00", { atd: "09:12" });

    const diff = buildContextDiff(c, [a, b, c]);

    expect(diff).toEqual([{ key: "atd", prev: "09:00", curr: "09:12" }]);
  });

  test("history 가 시간 역순으로 들어와도 정렬 후 판정한다", () => {
    const a = mk("1", "2026-08-01T09:00:00+09:00", { atd: "09:00" });
    const c = mk("3", "2026-08-01T10:00:00+09:00", { atd: "09:12" });

    const diff = buildContextDiff(c, [c, a]);

    expect(diff).toEqual([{ key: "atd", prev: "09:00", curr: "09:12" }]);
  });

  test("context 가 비면 빈 배열", () => {
    const empty = mk("1", "2026-08-01T09:00:00+09:00", {});
    expect(buildContextDiff(empty, [empty])).toEqual([]);
  });

  test("clear(null) 도 변경으로 잡힌다", () => {
    const a = mk("1", "2026-08-01T09:00:00+09:00", { atd: "09:00" });
    const b = mk("2", "2026-08-01T10:00:00+09:00", { atd: null });

    const diff = buildContextDiff(b, [a, b]);

    expect(diff).toEqual([{ key: "atd", prev: "09:00", curr: null }]);
  });
});

describe("formatDiffValue", () => {
  test.each([
    [undefined, "—"],
    [null, "null"],
    ["09:12", "09:12"],
    [3, "3"],
    [true, "true"],
  ])("%p → %p", (input, expected) => {
    expect(formatDiffValue(input)).toBe(expected);
  });

  test("객체는 JSON 직렬화", () => {
    expect(formatDiffValue({ a: 1 })).toBe('{"a":1}');
  });
});

describe("isUnchanged", () => {
  test("prev 가 undefined 면 신규이므로 unchanged 아님", () => {
    expect(isUnchanged(undefined, "09:00")).toBe(false);
  });

  test("같은 값이면 true", () => {
    expect(isUnchanged("09:00", "09:00")).toBe(true);
  });

  test("다른 값이면 false", () => {
    expect(isUnchanged("09:00", "09:12")).toBe(false);
  });
});
