import { useBriefingStore } from "@/store/use-briefing-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useBriefingStore.setState({ selectedDoc: null });
});

describe("useBriefingStore", () => {
  test("초기값은 null", () => {
    expect(useBriefingStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useBriefingStore.getState();
    setSelectedDoc(docA);
    expect(useBriefingStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useBriefingStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useBriefingStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useBriefingStore.getState().selectedDoc).toBeNull();
  });
});
