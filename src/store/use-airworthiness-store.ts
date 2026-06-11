import { create } from "zustand";
import type { Document } from "@/services/documents";

interface AirworthinessStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useAirworthinessStore = create<AirworthinessStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
