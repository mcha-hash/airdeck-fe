import { useFlightCareerCertificateStore } from "@/store/use-flight-career-certificate-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useFlightCareerCertificateStore.setState({ selectedDoc: null });
});

describe("useFlightCareerCertificateStore", () => {
  test("초기값은 null", () => {
    expect(useFlightCareerCertificateStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useFlightCareerCertificateStore.getState();
    setSelectedDoc(docA);
    expect(useFlightCareerCertificateStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useFlightCareerCertificateStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useFlightCareerCertificateStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useFlightCareerCertificateStore.getState().selectedDoc).toBeNull();
  });
});
