import React from "react";
import { render, type RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { LanguageProvider } from "@/components/layout/language-provider";
import { AuthContext, type AuthUser } from "@/components/providers/auth-provider";

type Lang = "ko" | "en";

interface RenderWithProvidersOptions extends Omit<RenderOptions, "wrapper"> {
  defaultLang?: Lang;
  /** 권한 가드(RequirePermission/usePermissions) 테스트용 역할. 기본 ADMIN(전권). */
  roles?: string[];
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

export function renderWithProviders(
  ui: React.ReactElement,
  { defaultLang = "en", roles = ["ADMIN"], ...options }: RenderWithProvidersOptions = {}
) {
  // 권한 가드가 적용된 페이지/컴포넌트가 useAuth 로 throw 하지 않도록 기본 AuthContext 제공.
  // 기본값은 ADMIN(전권) — 권한 분기 자체를 검증하려면 roles 옵션으로 역할을 지정한다.
  const authValue = {
    user: { loginId: "test", fullName: "Test", roles } as AuthUser,
    isReady: true,
    isAuthenticated: true,
    logout: async () => {},
  };

  function AllProviders({ children }: { children: React.ReactNode }) {
    const client = createTestQueryClient();
    // Link 등 라우터 컨텍스트가 필요한 컴포넌트용.
    return (
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AuthContext.Provider value={authValue}>
            <LanguageProvider defaultLang={defaultLang}>{children}</LanguageProvider>
          </AuthContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>
    );
  }

  return render(ui, { wrapper: AllProviders, ...options });
}
