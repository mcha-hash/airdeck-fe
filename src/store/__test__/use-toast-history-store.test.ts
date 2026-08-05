import { useToastHistoryStore } from "@/store/use-toast-history-store";

const initialState = () => ({
  entries: [],
  lastSeenAt: 0,
  ownerId: null,
  byUser: {},
});

beforeEach(() => {
  useToastHistoryStore.setState(initialState());
});

describe("useToastHistoryStore", () => {
  test("초기 상태", () => {
    const s = useToastHistoryStore.getState();
    expect(s.entries).toEqual([]);
    expect(s.lastSeenAt).toBe(0);
    expect(s.ownerId).toBeNull();
    expect(s.byUser).toEqual({});
  });

  test("add — 게스트(ownerId=null) 알림은 __guest__ 버킷과 미러(entries)가 동기화된다", () => {
    const { add } = useToastHistoryStore.getState();
    add({ level: "info", message: "m1" });
    add({ level: "success", message: "m2" });
    const s = useToastHistoryStore.getState();
    // 최신이 앞에 온다.
    expect(s.entries.map((e) => e.message)).toEqual(["m2", "m1"]);
    expect(s.byUser["__guest__"].entries).toEqual(s.entries);
  });

  test("add — MAX_ENTRIES(50) 초과 시 오래된 항목이 잘려나간다 (링 버퍼)", () => {
    const { add } = useToastHistoryStore.getState();
    for (let i = 0; i < 55; i++) {
      add({ level: "info", message: `m${i}` });
    }
    const s = useToastHistoryStore.getState();
    expect(s.entries).toHaveLength(50);
    expect(s.entries[0].message).toBe("m54"); // 최신
    expect(s.entries[49].message).toBe("m5"); // m0~m4 는 잘려나감
    expect(s.byUser["__guest__"].entries).toHaveLength(50);
  });

  test("markSeen — lastSeenAt 이 미러와 byUser 버킷에 동시에 반영된다", () => {
    const { add, markSeen } = useToastHistoryStore.getState();
    add({ level: "info", message: "m1" });
    markSeen();
    const s = useToastHistoryStore.getState();
    expect(s.lastSeenAt).toBeGreaterThan(0);
    expect(s.byUser["__guest__"].lastSeenAt).toBe(s.lastSeenAt);
  });

  test("clear — entries 는 비워지되 lastSeenAt 은 보존된다", () => {
    const { add, markSeen, clear } = useToastHistoryStore.getState();
    add({ level: "info", message: "m1" });
    markSeen();
    const seenAt = useToastHistoryStore.getState().lastSeenAt;
    clear();
    const s = useToastHistoryStore.getState();
    expect(s.entries).toEqual([]);
    expect(s.byUser["__guest__"].entries).toEqual([]);
    expect(s.lastSeenAt).toBe(seenAt);
    expect(s.byUser["__guest__"].lastSeenAt).toBe(seenAt);
  });

  test("setActiveUser — 사용자 전환 시 이전 사용자 알림이 잔류하지 않는다 (컨텍스트 전환 결함 패턴)", () => {
    const { add, setActiveUser } = useToastHistoryStore.getState();
    setActiveUser("userA");
    add({ level: "info", message: "a1" });
    add({ level: "info", message: "a2" });
    expect(useToastHistoryStore.getState().entries).toHaveLength(2);

    setActiveUser("userB");
    const afterSwitch = useToastHistoryStore.getState();
    expect(afterSwitch.entries).toEqual([]);
    expect(afterSwitch.ownerId).toBe("userB");
  });

  test("setActiveUser — 복귀 시 이전 버킷이 정확히 복원되고 다른 사용자 데이터와 섞이지 않는다", () => {
    const { add, setActiveUser, markSeen } = useToastHistoryStore.getState();
    setActiveUser("userA");
    add({ level: "info", message: "a1" });
    markSeen();
    const seenAtA = useToastHistoryStore.getState().lastSeenAt;

    setActiveUser("userB");
    add({ level: "info", message: "b1" });

    setActiveUser("userA");
    const s = useToastHistoryStore.getState();
    expect(s.entries.map((e) => e.message)).toEqual(["a1"]);
    expect(s.lastSeenAt).toBe(seenAtA);
    expect(s.byUser["userB"].entries.map((e) => e.message)).toEqual(["b1"]);
  });

  test("setActiveUser — 동일 사용자로 재호출 시 상태가 그대로 유지된다", () => {
    const { add, setActiveUser } = useToastHistoryStore.getState();
    setActiveUser("userA");
    add({ level: "info", message: "a1" });
    const before = useToastHistoryStore.getState();
    setActiveUser("userA");
    const after = useToastHistoryStore.getState();
    expect(after.entries).toEqual(before.entries);
    expect(after.ownerId).toBe("userA");
  });

  test("게스트 → 로그인 → 로그아웃(게스트 복귀) 흐름 — 게스트 버킷이 보존된다", () => {
    const { add, setActiveUser } = useToastHistoryStore.getState();
    add({ level: "info", message: "guest1" }); // ownerId=null(게스트) 상태에서 추가
    setActiveUser("userA");
    add({ level: "info", message: "a1" });
    setActiveUser(null); // 로그아웃 → 게스트 복귀
    const s = useToastHistoryStore.getState();
    expect(s.entries.map((e) => e.message)).toEqual(["guest1"]);
  });
});
