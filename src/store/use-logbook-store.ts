import { create } from "zustand";
import type { Document } from "@/services/documents";

interface LogbookStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useLogbookStore = create<LogbookStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
