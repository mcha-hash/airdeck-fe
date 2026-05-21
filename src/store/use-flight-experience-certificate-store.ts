import { create } from "zustand";
import type { Document } from "@/services/documents";

interface FlightExperienceCertificateStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useFlightExperienceCertificateStore = create<FlightExperienceCertificateStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
