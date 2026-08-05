import { useFplStore } from "@/store/use-fpl-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useFplStore.setState({ selectedDoc: null });
});

describe("useFplStore", () => {
  test("초기값은 null", () => {
    expect(useFplStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useFplStore.getState();
    setSelectedDoc(docA);
    expect(useFplStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useFplStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useFplStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useFplStore.getState().selectedDoc).toBeNull();
  });
});
