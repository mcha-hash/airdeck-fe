import { create } from "zustand";
import type { ReactNode } from "react";

interface DocumentationStore {
  rightPanel: ReactNode | null;
  setRightPanel: (panel: ReactNode | null) => void;
}

export const useDocumentationStore = create<DocumentationStore>((set) => ({
  rightPanel: null,
  setRightPanel: (panel) => set({ rightPanel: panel }),
}));
