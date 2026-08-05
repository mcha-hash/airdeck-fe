import { useWbStore } from "@/store/use-wb-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useWbStore.setState({ selectedDoc: null });
});

describe("useWbStore", () => {
  test("초기값은 null", () => {
    expect(useWbStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useWbStore.getState();
    setSelectedDoc(docA);
    expect(useWbStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useWbStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useWbStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useWbStore.getState().selectedDoc).toBeNull();
  });
});
