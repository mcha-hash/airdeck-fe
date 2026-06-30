import { create } from "zustand";
import type { Document } from "@/services/document-lifecycle";

export type ManagementSource = "trash" | "archive";

interface ManagementStore {
  selected: { doc: Document; source: ManagementSource } | null;
  setSelected: (sel: { doc: Document; source: ManagementSource } | null) => void;
}

export const useManagementStore = create<ManagementStore>((set) => ({
  selected: null,
  setSelected: (sel) => set({ selected: sel }),
}));
