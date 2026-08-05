import { usePassengerManifestStore } from "@/store/use-passenger-manifest-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  usePassengerManifestStore.setState({ selectedDoc: null });
});

describe("usePassengerManifestStore", () => {
  test("초기값은 null", () => {
    expect(usePassengerManifestStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = usePassengerManifestStore.getState();
    setSelectedDoc(docA);
    expect(usePassengerManifestStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(usePassengerManifestStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = usePassengerManifestStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(usePassengerManifestStore.getState().selectedDoc).toBeNull();
  });
});
