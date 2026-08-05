import { useManagementStore } from "@/store/use-management-store";
import type { Document } from "@/services/document-lifecycle";

const trashDoc = { doc: { id: "doc-a" } as Document, source: "trash" as const };
const archiveDoc = { doc: { id: "doc-b" } as Document, source: "archive" as const };

beforeEach(() => {
  useManagementStore.setState({ selected: null });
});

describe("useManagementStore", () => {
  test("초기값은 null", () => {
    expect(useManagementStore.getState().selected).toBeNull();
  });

  test("setSelected — trash/archive 전환 시 완전히 교체된다 (source 필드 잔류 없음)", () => {
    const { setSelected } = useManagementStore.getState();
    setSelected(trashDoc);
    expect(useManagementStore.getState().selected).toEqual(trashDoc);
    setSelected(archiveDoc);
    expect(useManagementStore.getState().selected).toEqual(archiveDoc);
    expect(useManagementStore.getState().selected?.source).toBe("archive");
  });

  test("setSelected(null) — 선택 해제", () => {
    const { setSelected } = useManagementStore.getState();
    setSelected(trashDoc);
    setSelected(null);
    expect(useManagementStore.getState().selected).toBeNull();
  });
});
