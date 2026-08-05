import { useFlightExperienceCertificateStore } from "@/store/use-flight-experience-certificate-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useFlightExperienceCertificateStore.setState({ selectedDoc: null });
});

describe("useFlightExperienceCertificateStore", () => {
  test("초기값은 null", () => {
    expect(useFlightExperienceCertificateStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useFlightExperienceCertificateStore.getState();
    setSelectedDoc(docA);
    expect(useFlightExperienceCertificateStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useFlightExperienceCertificateStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useFlightExperienceCertificateStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useFlightExperienceCertificateStore.getState().selectedDoc).toBeNull();
  });
});
