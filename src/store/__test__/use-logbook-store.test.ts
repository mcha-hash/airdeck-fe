import { useLogbookStore } from "@/store/use-logbook-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useLogbookStore.setState({ selectedDoc: null });
});

describe("useLogbookStore", () => {
  test("초기값은 null", () => {
    expect(useLogbookStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useLogbookStore.getState();
    setSelectedDoc(docA);
    expect(useLogbookStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useLogbookStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useLogbookStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useLogbookStore.getState().selectedDoc).toBeNull();
  });
});
