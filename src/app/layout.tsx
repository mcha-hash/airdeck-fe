import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "../components/layout/theme-provider";
import { LanguageProvider } from "../components/layout/language-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { PersistentToastBadge } from "@/components/common/persistent-toast-badge";

const pretendard = localFont({
  src: "../assets/fonts/PretendardVariable.woff2",
  display: "swap",
  variable: "--font-pretendard", // 테일윈드에서 쓸 변수명
  weight: "45 920", // 가변(Variable) 폰트인 경우 범위 지정
});

export const metadata: Metadata = {
  title: "ACROSS - AIRDECK",
  description: "Next-generation private aircraft operation management system",
  generator: "v0.app",
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        // cn: Tailwind CSS 유틸리티 클래스들을 조건부로 합치기 위한 함수, 중복 제거 및 조건부 클래스 병합을 보다 안전하게 처리하기 위해 사용
        className={cn(
          /**
           * "min-h-screen"      : 화면 전체 높이를 차지하기 위한 Tailwind CSS 유틸리티
           * "bg-background"     : 테마(배경) 색상 적용을 위한 Tailwind/전역 변수 유틸리티
           * "font-sans"         : Sans-serif(고딕) 폰트를 기본 폰트로 사용하기 위한 유틸리티
           * "antialiased"       : 폰트 렌더링을 부드럽게 표현하기 위한 안티앨리어싱 유틸리티
           */
          "min-h-screen bg-background font-sans antialiased",
          pretendard.variable, // 여기서 CSS 변수를 주입
        )}
      >
        <ThemeProvider defaultTheme="light">
          <LanguageProvider defaultLang="en">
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
      </body>
    </html>
  );
}
