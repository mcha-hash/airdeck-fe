import { create } from "zustand";
import type { Document } from "@/services/documents";

interface FlightCareerCertificateStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const useFlightCareerCertificateStore = create<FlightCareerCertificateStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
