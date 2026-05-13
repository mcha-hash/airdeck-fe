import { create } from "zustand";
import type { Document } from "@/services/documents";

interface BriefingStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useBriefingStore = create<BriefingStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
