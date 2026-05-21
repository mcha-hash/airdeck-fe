import { create } from "zustand";
import type { Document } from "@/services/documents";

interface PassengerManifestStore {
  selectedDoc: Document | null;
  setSelectedDoc: (doc: Document | null) => void;
}

export const usePassengerManifestStore = create<PassengerManifestStore>((set) => ({
  selectedDoc: null,
  setSelectedDoc: (doc) => set({ selectedDoc: doc }),
}));
