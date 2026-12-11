import { AppLNB } from "@/components/layout/app-lnb";
import { AppHeader } from "@/components/layout/app-header";
import { KeyboardShortcuts } from "@/components/layout/keyboard-shortcuts";
import { DemoFlowBar } from "@/components/layout/demo-flow-bar";
import { PresentationPlayer } from "@/components/presentation/presentation-player";
import { FontScaleApplier } from "@/components/layout/font-scale-applier";
import { ThemeApplier } from "@/components/layout/theme-applier";
import { AuthGate } from "@/components/layout/auth-gate";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { WhatsNewDialog } from "@/components/common/whats-new-dialog";
import { getChangelog } from "@/lib/changelog";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const changelogEntries = getChangelog(__CHANGELOG_RAW__, __RELEASE_TIMES_RAW__);
  // SidebarProvider 가 기록한 sidebar_state 쿠키로 접힘 상태를 복원한다.
  const sidebarDefaultOpen = !document.cookie.includes("sidebar_state=false");

  return (
    <AuthGate>
      <SidebarProvider
        defaultOpen={sidebarDefaultOpen}
        className="h-screen w-full overflow-hidden"
      >
        {/* 글로벌 페이지 단축키 — ` 대시보드 / 1 예약 / 2 운항 / 3 기단 / 4 승무원.
            폼 입력 / modifier 동반 시 자동 보호. */}
        <KeyboardShortcuts />
        {/* 시연 흐름 바 — Shift+D 로만 열린다. 닫힌 상태에서는 아무것도 렌더하지 않는다. */}
        <DemoFlowBar />
        {/* 프레젠테이션 재생기 — 설정 › 프레젠테이션에서 주제를 골랐을 때만 그린다. */}
        <PresentationPlayer />
        {/* 사용자 글자 크기 설정을 앱 전역 텍스트 스케일로 적용 (인증 영역 한정) */}
        <FontScaleApplier />
        {/* 사용자 테마 설정(displayTheme) 적용 — system 이면 OS 설정을 따른다 (인증 영역 한정) */}
        <ThemeApplier />
        <WhatsNewDialog entries={changelogEntries} />
        <AppLNB />
        <SidebarInset className="flex flex-col h-full overflow-hidden">
          <AppHeader />
          {/*
            className="flex-1 bg-muted/40 p-4 md:p-8" 해석:
            - flex-1: 플렉스 컨테이너에서 해당 요소가 남은 공간을 모두 차지하도록 함
            - bg-muted/40: Tailwind의 theme에서 muted 컬러를 40% 투명도로 배경에 사용
            - p-4: 전체 padding 1rem (16px) 적용
            - md:p-8: md(768px)이상 viewport에서 padding을 2rem (32px)으로 증가
          */}
          <main className="flex-1 h-full overflow-hidden bg-muted/40 p-4">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </AuthGate>
  );
}
