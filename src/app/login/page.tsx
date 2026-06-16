import { BringToFront } from "lucide-react";
import { LoginForm } from "@/components/login/login-form";

// 애플식 절제 배경 — 깊은 네이비 베이스(--login-bg-base) 위에 카드 뒤
// 단일 스포트라이트 글로우(to)와 가장자리 비네팅만. 색은 :root 토큰 재사용,
// 비네팅은 검정 알파로 가장자리를 자연스럽게 가라앉힌다.
const LOGIN_BACKDROP =
  "radial-gradient(80% 60% at 50% 34%, var(--login-bg-to) 0%, transparent 65%)," +
  "radial-gradient(70% 50% at 50% 118%, var(--login-bg-via) 0%, transparent 70%)," +
  "radial-gradient(135% 115% at 50% 45%, transparent 58%, rgba(0,0,0,0.3) 100%)";

export default function LoginPage() {
  return (
    <div
      className="relative min-h-dvh flex items-center justify-center overflow-hidden px-4 py-8"
      style={{ backgroundColor: "var(--login-bg-base)", backgroundImage: LOGIN_BACKDROP }}
    >
      {/* 미세 필름 그레인 — 그라데이션 밴딩 제거 + 질감. soft-light 로 은은하게 섞음. */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.08] mix-blend-soft-light"
      >
        <filter id="login-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#login-grain)" />
      </svg>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <BringToFront className="w-6 h-6 text-primary-foreground" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">ACROSS AIRDECK</h1>
          </div>
          <p className="text-[var(--login-subtitle)] text-sm">K-Aviation Management System</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
