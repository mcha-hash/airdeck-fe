import { useTakeoffLandingPermitStore } from "@/store/use-takeoff-landing-permit-store";
import type { Document } from "@/services/documents";

const docA = { id: "doc-a" } as Document;
const docB = { id: "doc-b" } as Document;

beforeEach(() => {
  useTakeoffLandingPermitStore.setState({ selectedDoc: null });
});

describe("useTakeoffLandingPermitStore", () => {
  test("초기값은 null", () => {
    expect(useTakeoffLandingPermitStore.getState().selectedDoc).toBeNull();
  });

  test("setSelectedDoc — 다른 문서로 전환 시 완전히 교체된다", () => {
    const { setSelectedDoc } = useTakeoffLandingPermitStore.getState();
    setSelectedDoc(docA);
    expect(useTakeoffLandingPermitStore.getState().selectedDoc).toBe(docA);
    setSelectedDoc(docB);
    expect(useTakeoffLandingPermitStore.getState().selectedDoc).toBe(docB);
  });

  test("setSelectedDoc(null) — 선택 해제", () => {
    const { setSelectedDoc } = useTakeoffLandingPermitStore.getState();
    setSelectedDoc(docA);
    setSelectedDoc(null);
    expect(useTakeoffLandingPermitStore.getState().selectedDoc).toBeNull();
  });
});
