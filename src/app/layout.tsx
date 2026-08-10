import type { Metadata } from "next";
import { cookies } from "next/headers";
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
  // 아이콘은 src/app/favicon.ico 를 Next.js 가 자동 제공.
  // 과거 metadata.icons 가 가리키던 /icon-light·dark-32x32.png · /icon.svg · /apple-icon.png 는
  // public 에 존재하지 않아 404 를 유발해 제거. (실제 PNG/SVG 에셋 추가 시 다시 등록.)
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // 언어 쿠키를 SSR 단계에서 읽어 첫 렌더부터 올바른 언어로 내려보냄(FOUC 제거).
  // 쿠키가 없으면 기존과 동일하게 "en" 으로 시작.
  const cookieLang = (await cookies()).get("lang")?.value;
  const initialLang = cookieLang === "ko" || cookieLang === "en" ? cookieLang : "en";

  return (
    <html lang={initialLang} suppressHydrationWarning>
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
        {/*
          테마 FOUC 제거: 페인트 직전(블로킹)에 localStorage 의 theme 을 읽어 dark 클래스를
          미리 적용. 기본 테마는 light 라 'dark' 일 때만 클래스 추가. ThemeProvider 의
          useEffect 보정보다 먼저 실행되어 다크→라이트 깜빡임을 차단한다.
          (<html> 의 suppressHydrationWarning 으로 클래스 불일치는 안전)
          /login 은 항상 라이트로 고정되므로 이 경로에서는 dark 클래스를 아예 붙이지 않는다.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(location.pathname!=='/login'&&localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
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
      </body>
    </html>
  );
}
