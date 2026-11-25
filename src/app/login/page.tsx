import { BrandMark } from "@/components/common/brand-mark";
import { LoginForm } from "@/components/login/login-form";
import { useLanguage } from "@/components/layout/language-provider";
import { LanguageToggle } from "@/components/layout/language-toggle";

// 깊은 네이비 베이스(--login-bg-base) 위에 크기 제각각인 빛 원(orb) 여러 개가
// 서로 다른 경로·주기로 느리게 떠다닌다. 코어는 토큰 색을 흰색으로 살짝 들어올려 대비 확보,
// 반투명이라 겹칠 때 부드럽게 누적된다. 크기는 vmin(짧은 변) 기준 → 모바일에서도 원형 유지.
// 각 orb 는 transform(translate/scale)만 애니메이션 → GPU 합성, 매 프레임 리페인트 없음.
const TINT_A = "color-mix(in oklab, var(--login-bg-to) 82%, white 18%)";
const TINT_B = "color-mix(in oklab, var(--login-bg-via) 84%, white 16%)";
const CORE_A = `color-mix(in srgb, ${TINT_A} 52%, transparent)`;
const CORE_B = `color-mix(in srgb, ${TINT_B} 52%, transparent)`;
const LOGIN_VIGNETTE =
  "radial-gradient(135% 115% at 50% 45%, transparent 58%, rgba(0,0,0,0.3) 100%)";

// 화면을 크게 덮는 부드러운 빛 덩어리 4개 — 형체보다 흐름이 보이도록 크게.
// size: vmin, top/left: %(요소 좌상단), anim: @keyframes 이름, dur: 초, delay: 음수(위상 분산)
const ORBS = [
  {
    size: 124,
    top: -20,
    left: -16,
    core: CORE_A,
    anim: "login-orb-a",
    dur: 31,
    delay: -3,
  },
  {
    size: 62,
    top: 4,
    left: 58,
    core: CORE_B,
    anim: "login-orb-c",
    dur: 24,
    delay: -12,
  },
  {
    size: 108,
    top: 42,
    left: -12,
    core: CORE_A,
    anim: "login-orb-b",
    dur: 37,
    delay: -8,
  },
  {
    size: 84,
    top: 54,
    left: 62,
    core: CORE_B,
    anim: "login-orb-d",
    dur: 26,
    delay: -17,
  },
];

export default function LoginPage() {
  const { t } = useLanguage();
  return (
    <div
      className="relative min-h-dvh flex items-center justify-center overflow-hidden px-4 py-8"
      style={{
        backgroundColor: "var(--login-bg-base)",
        backgroundImage: LOGIN_VIGNETTE,
      }}
    >
      {/* 크기 제각각인 빛 원들이 서로 다른 경로로 느리게 떠다님 (transform 만 → GPU 합성) */}
      {ORBS.map((o, i) => (
        <div
          key={i}
          aria-hidden
          className={`login-orb ${o.anim}`}
          style={{
            width: `${o.size}vmin`,
            height: `${o.size}vmin`,
            top: `${o.top}%`,
            left: `${o.left}%`,
            backgroundImage: `radial-gradient(circle at 50% 50%, ${o.core} 0%, transparent 68%)`,
            animationDuration: `${o.dur}s`,
            animationDelay: `${o.delay}s`,
          }}
        />
      ))}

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

      {/* 로그인 전에도 언어 선택 — 선택값은 쿠키·localStorage 에 저장돼 로그인 후에도 유지 */}
      <div className="absolute top-4 right-4 z-20">
        <LanguageToggle className="text-white/70 hover:text-white hover:bg-white/10" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <BrandMark className="w-6 h-6 text-primary-foreground" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              <span>AIR</span>
              <span className="font-semibold text-white/70">DECK</span>
            </h1>
          </div>
          <p className="text-[var(--login-subtitle)] text-sm">
            {t("login.page.flightOperationSystem")}
          </p>
        </div>
        <LoginForm />
        <p className="mt-6 flex items-center justify-center gap-1.5 text-md text-white/40">
          <span>
            <span className="font-semibold text-white">AIR</span>
            <span className="font-light text-white/70">DECK</span>
          </span>
          <span>by</span>
          <img
            src="/across-logo.png"
            alt="ACROSS"
            width={789}
            height={167}
            // 스워시 잉크의 세로 무게중심이 박스 중심보다 아래(0.575)라 items-center 만으로는
            // 텍스트보다 살짝 처져 보임 → 1.5px 위로 보정해 "AIRDECK by" 와 광학적 중앙 정렬.
            className="inline-block h-4 w-auto -translate-y-[1.5px]"
          />
        </p>
      </div>
    </div>
  );
}
