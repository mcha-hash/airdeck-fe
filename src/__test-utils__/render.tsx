import React from "react";
import { render, type RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LanguageProvider } from "@/components/layout/language-provider";

type Lang = "ko" | "en";

interface RenderWithProvidersOptions extends Omit<RenderOptions, "wrapper"> {
  defaultLang?: Lang;
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

export function renderWithProviders(
  ui: React.ReactElement,
  { defaultLang = "en", ...options }: RenderWithProvidersOptions = {}
) {
  function AllProviders({ children }: { children: React.ReactNode }) {
    const client = createTestQueryClient();
    return (
      <QueryClientProvider client={client}>
        <LanguageProvider defaultLang={defaultLang}>{children}</LanguageProvider>
      </QueryClientProvider>
    );
  }

  return render(ui, { wrapper: AllProviders, ...options });
}
