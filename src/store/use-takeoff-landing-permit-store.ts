import { create } from "zustand";
import type { Document } from "@/services/documents";

interface TakeoffLandingPermitStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useTakeoffLandingPermitStore = create<TakeoffLandingPermitStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
