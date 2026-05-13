import { useFlightplanDraftStore } from "@/store/use-flightplan-draft-store";

beforeEach(() => {
  // 각 테스트 격리 — store 초기화
  useFlightplanDraftStore.setState({ drafts: {} });
});

describe("useFlightplanDraftStore", () => {
  test("saveDraft / loadDraft 기본 동작", () => {
    const { saveDraft, loadDraft } = useFlightplanDraftStore.getState();
    saveDraft("s1", { flightRules: "V", flightType: "G" });
    expect(loadDraft("s1")).toEqual({ flightRules: "V", flightType: "G" });
  });

  test("scheduleId 별 격리 — 한 schedule 의 draft 가 다른 schedule 에 영향 없음", () => {
    const { saveDraft, loadDraft } = useFlightplanDraftStore.getState();
    saveDraft("s1", { flightRules: "V" });
    saveDraft("s2", { flightRules: "I" });
    expect(loadDraft("s1")).toEqual({ flightRules: "V" });
    expect(loadDraft("s2")).toEqual({ flightRules: "I" });
  });

  test("hasDraft — 저장 전 false, 저장 후 true", () => {
    const { saveDraft, hasDraft } = useFlightplanDraftStore.getState();
    expect(hasDraft("s1")).toBe(false);
    saveDraft("s1", { flightRules: "V" });
    expect(hasDraft("s1")).toBe(true);
  });

  test("clearDraft — 해당 scheduleId 의 draft 만 삭제", () => {
    const { saveDraft, clearDraft, loadDraft, hasDraft } =
      useFlightplanDraftStore.getState();
    saveDraft("s1", { flightRules: "V" });
    saveDraft("s2", { flightRules: "I" });
    clearDraft("s1");
    expect(hasDraft("s1")).toBe(false);
    expect(loadDraft("s2")).toEqual({ flightRules: "I" });
  });

  test("loadDraft — 존재하지 않는 scheduleId 는 undefined", () => {
    expect(useFlightplanDraftStore.getState().loadDraft("non-existent")).toBeUndefined();
  });

  test("saveDraft 두 번 호출 — 두번째 호출이 첫번째 덮어쓰기", () => {
    const { saveDraft, loadDraft } = useFlightplanDraftStore.getState();
    saveDraft("s1", { flightRules: "V" });
    saveDraft("s1", { flightRules: "I", flightType: "G" });
    expect(loadDraft("s1")).toEqual({ flightRules: "I", flightType: "G" });
  });
});
