import { useDocumentationStore } from "@/store/use-documentation-store";

beforeEach(() => {
  useDocumentationStore.setState({ rightPanel: null });
});

describe("useDocumentationStore", () => {
  test("초기값은 null", () => {
    expect(useDocumentationStore.getState().rightPanel).toBeNull();
  });

  test("setRightPanel — 다른 패널로 전환 시 완전히 교체된다", () => {
    const { setRightPanel } = useDocumentationStore.getState();
    setRightPanel("panel-a");
    expect(useDocumentationStore.getState().rightPanel).toBe("panel-a");
    setRightPanel("panel-b");
    expect(useDocumentationStore.getState().rightPanel).toBe("panel-b");
  });

  test("setRightPanel(null) — 패널 닫기", () => {
    const { setRightPanel } = useDocumentationStore.getState();
    setRightPanel("panel-a");
    setRightPanel(null);
    expect(useDocumentationStore.getState().rightPanel).toBeNull();
  });
});
