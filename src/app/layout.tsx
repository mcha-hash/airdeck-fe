import { readLangCookie } from "../components/layout/language-provider";
import { ThemeProvider } from "../components/layout/theme-provider";
import { LanguageProvider } from "../components/layout/language-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { PersistentToastBadge } from "@/components/common/persistent-toast-badge";

// 언어 쿠키를 첫 렌더 전에 읽어 처음부터 올바른 언어로 그린다(FOUC 제거).
// 쿠키가 없으면 기존과 동일하게 "en" 으로 시작. <html lang> 은 index.html 스크립트가 맞춘다.
const initialLang = readLangCookie() ?? "en";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ThemeProvider defaultTheme="light">
      <LanguageProvider defaultLang={initialLang}>
        <AuthProvider>
          <QueryProvider>
            {children}
            <Toaster
              position="top-center"
              offset={{ top: 4 }}
              visibleToasts={8}
            />
            <PersistentToastBadge />
          </QueryProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
