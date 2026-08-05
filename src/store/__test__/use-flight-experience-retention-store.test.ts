import { useFlightExperienceRetentionStore } from "@/store/use-flight-experience-retention-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useFlightExperienceRetentionStore.setState({ selectedDoc: null });
});

describe("useFlightExperienceRetentionStore", () => {
  test("초기값은 null", () => {
    expect(useFlightExperienceRetentionStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useFlightExperienceRetentionStore.getState();
    setSelectedDoc(docA);
    expect(useFlightExperienceRetentionStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useFlightExperienceRetentionStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useFlightExperienceRetentionStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useFlightExperienceRetentionStore.getState().selectedDoc).toBeNull();
  });
});
