import { useAirworthinessStore } from "@/store/use-airworthiness-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useAirworthinessStore.setState({ selectedDoc: null });
});

describe("useAirworthinessStore", () => {
  test("초기값은 null", () => {
    expect(useAirworthinessStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useAirworthinessStore.getState();
    setSelectedDoc(docA);
    expect(useAirworthinessStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useAirworthinessStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useAirworthinessStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useAirworthinessStore.getState().selectedDoc).toBeNull();
  });
});
