import { create } from "zustand";
import type { Document } from "@/services/documents";

interface FlightExperienceRetentionStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useFlightExperienceRetentionStore = create<FlightExperienceRetentionStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
