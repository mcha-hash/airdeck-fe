# AirDeck 스타일 가이드 (Style Guide)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.9.2      |
| 작성일      | 2026-04-17 |
| 최종 수정일 | 2026-07-02 |
| 작성자      | junghoon   |

### 참조 문서
- [PRD](./2-prd.md)
- [프로젝트 구조](./4-project-structure.md)

### 변경 이력
| 버전  | 날짜       | 작성자   | 변경 내용 |
| ----- | ---------- | -------- | --------- |
| 1.0.0 | 2026-04-17 | junghoon | 최초 작성 |
| 1.1.0 | 2026-04-21 | junghoon | StatusBadge 색상 매핑을 ReservationContract 5단계 / OperationSchedule 6단계 UPPERCASE 기준으로 재정의 |
| 1.2.0 | 2026-04-27 | junghoon | §7 에 툴팁(Tooltip) 표준 패턴 추가 (헤더 도구 모음 일관화) |
| 1.3.0 | 2026-05-11 | junghoon | §7 "날짜/시간/Enum 입력 규칙" → "구조화 입력 컴포넌트 규칙" 으로 확장: 마스터 PK 참조(`SearchableCombobox`) / Duration 카테고리 추가, BE swagger string 타입에 속지 말고 *의미* 로 매핑하는 사전 체크리스트 명시 |
| 1.4.0 | 2026-05-12 | junghoon | 최소 폰트 크기 정책 12px 명시. text-xxxs(8px)·text-xxs(10px) 행 제거 및 코드 베이스 일괄 치환과 동기화 |
| 1.5.0 | 2026-05-15 | junghoon | §7 도메인 콤보박스 래퍼 5종(`CompanyCombobox`/`HeliportCombobox`/`AircraftCombobox`/`CrewCombobox`/`PassengerCombobox`) 등록 + 마스터 PK 참조에 shadcn `Select` 사용 시 hydration sync 안티패턴 명시 |
| 1.6.0 | 2026-05-18 | junghoon | §7 enum/카테고리 후보 목록 일괄 관리 명문화 — 컴포넌트 내부 `*_OPTIONS as const` 금지, 모두 `src/lib/status.ts` 의 `Record<string, StatusConfig>` 로 정의. 다국어 라벨은 `statusLabel(t, ...)` 헬퍼 |
| 1.7.0 | 2026-05-20 | junghoon | §7 "스크롤 영역 (ScrollArea)" 신설 — 외부 wrapper + `h-full w-full` 패턴, `type="always"` 권장, sticky/ScrollBar `z-index` 규칙, `globals.css` viewport override 명문화. crew-schedule-timeline-view 디버깅 사례 반영 |
| 1.7.1 | 2026-05-20 | junghoon | §7 ScrollArea — sticky z-index 규칙을 방향별 분기(가로 sticky `z-40` 이하 / 세로 sticky thead `z-[60]` 이상), thumb 색 `bg-muted-foreground/30` 전역 강화 (shadcn 기본 `bg-border`가 카드 위에서 안 보이는 문제). schedule-list-panel 디버깅 사례 반영 |
| 1.7.2 | 2026-05-20 | junghoon | §7 ScrollArea — 세로 sticky thead 권장 패턴을 `z-[60]` 우회에서 **`stickyHeaderHeight` prop** 으로 정정 (z-index 만 올리면 thumb 가 thead 영역에서 잘려 헤더가 떠 있는 어색함 발생). `<ScrollArea>` 컴포넌트에 `stickyHeaderHeight?: number` prop 추가, vertical ScrollBar 의 `top` + `height` 를 thead 높이만큼 offset |
| 1.7.3 | 2026-05-20 | junghoon | §7 ScrollArea — "유일한 표준" 정책 폐기, **분기 기준 명문화**: vertical-only 단순 리스트 (sticky thead 포함) = native `overflow-y-auto + pr-*` / 가로 스크롤·복잡 sticky 자식 = ScrollArea. `stickyHeaderHeight` prop 제거 (사용처 없음, 세로 sticky thead 는 native 로 대체). schedule-list-panel grid viewMode 도 native 통일 |
| 1.8.0 | 2026-05-20 | junghoon | §7 ScrollArea — **`daily-flight-log-list-panel` 패턴을 기준 표준으로 확정**: viewMode 분기 없이 **단일 `<ScrollArea className="flex-1 min-h-0 pr-1">` + 내부 `<div className="space-y-3 pb-4">`**. 1.7.3 의 native overflow 권장 폐기 (페이지 간 시각 불일치 발생). schedule-list-panel 도 동일 패턴으로 재통일. 가로 스크롤 + 가로 sticky 좌/우 컬럼이 있는 예외 케이스만 외부 wrapper + `h-full w-full` (crew-schedule-timeline) |
| 1.8.1 | 2026-05-20 | junghoon | §7 공통 규칙 — sticky thead + border wrapper 조합 패턴 명문화: table wrapper div 에 `isolate` 필수. tbody DOM 순서 문제로 z-index 단독으로는 불충분하며 격리된 stacking context 로 해결. schedule-list-panel grid viewMode 적용 사례 반영 |
| 1.8.2 | 2026-05-21 | junghoon | §7 Tooltip — **TooltipContent 톤을 라이트 카드 톤으로 표준화**. shadcn 기본 `bg-foreground text-background` 는 라이트 모드에서도 어두운 콘트라스트가 강해 카드/패널 위에서 시각 부조화. 모든 TooltipContent 에 `bg-popover text-popover-foreground border border-border shadow-md` + `hideArrow` 적용. Arrow 가 컴포넌트 내부에서 `fill-foreground` 하드코딩이라 background override 와 색 불일치 → hideArrow 필수. 에러 보조 텍스트 색도 라이트 카드 톤 가정으로 `text-red-700 dark:text-red-300` 으로 변경. fleet-schedule-timeline ATD/ATA 마커, session-countdown, backend-status 적용 사례 반영 |
| 1.9.0 | 2026-05-21 | junghoon | §7 "다이얼로그 (Dialog)" 신설 — shadcn 기본 `bg-background border shadow-lg` + `bg-black/50` overlay 는 다크모드에서 다이얼로그가 페이지 main(`bg-muted/40` 합성색) 보다 어두워 "구멍" 처럼 묻히고 검정 overlay 가 다크 네이비 다이얼로그와 색상 분리 안 되는 문제. **Content** 는 `bg-popover text-popover-foreground border dark:border-white/15 shadow-lg dark:shadow-[0_8px_30px_rgba(0,0,0,0.6)]`, **Overlay** 는 `bg-black/5 backdrop-blur-xs dark:bg-primary/5` 표준화. 검정 강한 dim 대신 frosted glass + 브랜드 보라 미세 틴트로 chromatic 분리. Tooltip §7 정책과 톤 계열 통일. dialog/alert-dialog 프리미티브 반영, Sheet 는 별도 정책 (사이드 드로어 특성) |
| 1.10.0 | 2026-08-05 | junghoon | §7 아이콘 버튼 접근성 — 라벨을 `hidden {bp}:inline` 으로 감추는 버튼은 `aria-label` 필수, `title` 은 마우스 힌트용 보조. §7 배지 — **반드시 `StatusBadge` + `src/lib/status.ts` config 사용**, 색 클래스 문자열 직접 쓰지 금지. 색 시맨틱: 유효/정상=`success`, 만료·임박=`warning`(amber, `destructive` 금지), 취소·정지=`destructive`, 중립=`FALLBACK_COLOR`. §8 서브내비게이션 스크롤 페이드 — 표준 패턴 + 다크모드 불투명도 합성 문제 해결(`color-mix` 불투명 배경). §11 신설 — 뷰포트(`sm:`/`md:`) vs 컨테이너(`@[Xpx]`) 선택 규칙. 뷰포트 브레이크포인트는 **페이지 레벨 전폭 요소만**, 패널 내부는 **반드시 `@container`** 사용(ResizablePanel 우측~30%=500px 시 `sm:` 오동작). |
| 1.11.0 | 2026-08-05 | junghoon | §11 콘텐츠 모바일 판정 기준값 정정 — `useIsMobileView=1024px`(`lg:` 브레이크포인트)로 변경. 기존 768px 기준에서 JS 임계값과 CSS `md:` 브레이크포인트 사이 **768~1024px 사각지대 발생** 사례 실측(`notam-list-panel.tsx:311`, `notam/page.tsx:227`, 뒤로가기·지도 버튼 `md:hidden` 적용 시 768~1024 구간에서 탐색 불가). 수정 후 모든 콘텐츠 분기 예시를 `lg:` 로 통일. |
| 1.9.2 | 2026-07-02 | junghoon | §2 다크 모드 표면 토큰을 **blue-purple-black 정체성**으로 재설계 — 앱 색 통일 목적. 뉴트럴 표면(`--background`/`--card`/`--popover`/`--secondary`/`--muted`/`--accent`/`--border`/`--input`/`--sidebar*`)의 **hue 를 240(순파랑)→275(보라 쪽) 로 이동 + chroma 를 L 에 비례해 복원**(어두운 background/sidebar 는 절제, card~accent 는 0.02~0.03). 기준 표면 `--card = oklch(0.21 0.024 275) = #151723`. `--card` 명도 0.16→0.21 로 elevation 도 강화. 텍스트 토큰(foreground/muted-foreground, hue240)·시맨틱(success/warning/destructive/info)·brand(primary hue256)·KEEP 색은 불변. Playwright 스왓치+대비 계산으로 전 페어 AA 유지 검증(foreground≥13:1, muted-foreground≥6.3:1, 시맨틱 배지 텍스트≥5.9:1) + prod 실화면 A/B 캡처로 정체성·시인성 확인 |
| 1.9.1 | 2026-06-04 | junghoon | §7 ScrollArea — **동적 폭/줌 콘텐츠 예외 패턴 신설**: 콘텐츠 폭이 인라인 `style.width` 로 런타임에 바뀌는 스크롤(줌·애니메이션·JS 계산 폭)은 Radix `<ScrollArea>` 금지. Radix 는 thumb 를 내부 ResizeObserver 로만 갱신해 style.width 변경을 **resize 이벤트 전까지 반영 못 함**("정지 시 thumb 가 트랙 전체로 꽉참 → 패널 미세 이동 시에만 비례") + `[data-slot=scroll-area-viewport] > div { min-width: max-content }` override 가 absolute-only 자식 오버플로 계산 방해. → 네이티브 `overflow-x-auto` + **정의된** `scrollbar-thin-themed` 유틸 사용(브라우저가 폭 변경 동기 반영, override 무관). reservation-timeline-view 확대 오버레이 디버깅 사례 반영 |

---

## 1. 디자인 기초

### 기술 스택

| 항목           | 내용                                        |
| -------------- | ------------------------------------------- |
| CSS 프레임워크 | Tailwind CSS v4 (`@import "tailwindcss"`)   |
| 컴포넌트 라이브러리 | shadcn/ui (New York 스타일)            |
| 색상 시스템    | OKLCH 기반 CSS 커스텀 프로퍼티              |
| 기본 폰트      | Pretendard Variable (로컬 woff2)            |
| 아이콘         | Lucide React v0.554                         |
| 애니메이션     | tw-animate-css                              |

### 기본 원칙

- **CSS 파일 직접 생성 금지**: 스타일은 반드시 Tailwind 유틸리티 클래스로 처리한다. `globals.css`는 CSS 변수 선언 및 커스텀 유틸리티 정의 용도로만 사용한다.
- **`cn()` 유틸리티 필수 사용**: 조건부 클래스 병합 및 중복 제거는 항상 `cn()`을 통해 처리한다.
- **shadcn/ui 컴포넌트 우선**: UI 컴포넌트는 shadcn/ui를 기본으로 사용하고, 필요 시 `src/components/ui/custom/`에 확장 변형을 별도 정의한다.
- **`@theme inline` 블록으로 토큰 연결**: CSS 변수(`--background` 등)를 Tailwind 색상 토큰(`bg-background` 등)으로 연결하는 매핑은 `globals.css`의 `@theme inline` 블록에서 관리한다.

---

## 2. 색상 시스템

### OKLCH 기반 CSS 커스텀 프로퍼티

모든 색상은 OKLCH 형식(`oklch(L C H)`)으로 정의된다.

#### 라이트 모드 (`:root`)

| CSS 변수                    | Tailwind 토큰                     | OKLCH 값                    |
| --------------------------- | --------------------------------- | --------------------------- |
| `--background`              | `bg-background`                   | `oklch(0.99 0.005 240)`     |
| `--foreground`              | `text-foreground`                 | `oklch(0.15 0.01 240)`      |
| `--card`                    | `bg-card`                         | `oklch(1 0 0)`              |
| `--card-foreground`         | `text-card-foreground`            | `oklch(0.15 0.01 240)`      |
| `--popover`                 | `bg-popover`                      | `oklch(1 0 0)`              |
| `--popover-foreground`      | `text-popover-foreground`         | `oklch(0.15 0.01 240)`      |
| `--primary`                 | `bg-primary`                      | `oklch(0.268 0.1265 270.34)` |
| `--primary-foreground`      | `text-primary-foreground`         | `oklch(0.99 0.005 240)`     |
| `--secondary`               | `bg-secondary`                    | `oklch(0.9504 0.0192 235.73)` |
| `--secondary-foreground`    | `text-secondary-foreground`       | `oklch(0.268 0.1265 270.34)` |
| `--muted`                   | `bg-muted`                        | `oklch(0.96 0.01 240)`      |
| `--muted-foreground`        | `text-muted-foreground`           | `oklch(0.5 0.01 240)`       |
| `--accent`                  | `bg-accent`                       | `oklch(0.7643 0.0904 241.37)` |
| `--accent-foreground`       | `text-accent-foreground`          | `oklch(0.99 0.005 240)`     |
| `--destructive`             | `bg-destructive`                  | `oklch(0.55 0.22 25)`       |
| `--destructive-foreground`  | `text-destructive-foreground`     | `oklch(0.99 0.005 240)`     |
| `--warning`                 | `bg-warning`                      | `oklch(0.75 0.15 65)`       |
| `--warning-foreground`      | `text-warning-foreground`         | `oklch(0.99 0.005 240)`     |
| `--success`                 | `bg-success`                      | `oklch(0.65 0.18 150)`      |
| `--success-foreground`      | `text-success-foreground`         | `oklch(0.99 0.005 240)`     |
| `--border`                  | `border-border`                   | `oklch(0.9 0.01 240)`       |
| `--input`                   | `border-input`                    | `oklch(0.9 0.01 240)`       |
| `--ring`                    | `ring-ring`                       | `oklch(0.7643 0.0904 241.37)` |
| `--chart-1`                 | `bg-chart-1`                      | `oklch(0.7643 0.0904 241.37)` |
| `--chart-2`                 | `bg-chart-2`                      | `oklch(0.65 0.12 200)`      |
| `--chart-3`                 | `bg-chart-3`                      | `oklch(0.6 0.15 280)`       |
| `--chart-4`                 | `bg-chart-4`                      | `oklch(0.7 0.15 160)`       |
| `--chart-5`                 | `bg-chart-5`                      | `oklch(0.75 0.12 60)`       |
| `--radius`                  | (기준값)                          | `0.5rem`                    |
| `--sidebar`                 | `bg-sidebar`                      | `oklch(0.99 0.005 240)`     |
| `--sidebar-foreground`      | `text-sidebar-foreground`         | `oklch(0.15 0.01 240)`      |
| `--sidebar-primary`         | `bg-sidebar-primary`              | `oklch(0.268 0.1265 270.34)` |
| `--sidebar-primary-foreground` | `text-sidebar-primary-foreground` | `oklch(0.99 0.005 240)` |
| `--sidebar-accent`          | `bg-sidebar-accent`               | `oklch(0.9504 0.0192 235.73)` |
| `--sidebar-accent-foreground` | `text-sidebar-accent-foreground` | `oklch(0.268 0.1265 270.34)` |
| `--sidebar-border`          | `border-sidebar-border`           | `oklch(0.9 0.01 240)`       |
| `--sidebar-ring`            | `ring-sidebar-ring`               | `oklch(0.7643 0.0904 241.37)` |

#### 다크 모드 (`.dark`)

| CSS 변수                    | OKLCH 값                        |
| --------------------------- | -------------------------------- |
| `--background`              | `oklch(0.11 0.013 275)`          |
| `--foreground`              | `oklch(0.98 0.01 240)`           |
| `--card`                    | `oklch(0.21 0.024 275)` (=#151723) |
| `--popover`                 | `oklch(0.21 0.024 275)`          |
| `--primary`                 | `oklch(0.58 0.11 240)`           |
| `--secondary`               | `oklch(0.23 0.026 275)`          |
| `--muted`                   | `oklch(0.23 0.026 275)`          |
| `--muted-foreground`        | `oklch(0.7 0.015 240)`           |
| `--accent`                  | `oklch(0.28 0.03 275)`           |
| `--destructive`             | `oklch(0.58 0.22 25)`            |
| `--warning`                 | `oklch(0.7 0.18 80)`             |
| `--success`                 | `oklch(0.6 0.2 150)`             |
| `--border`                  | `oklch(0.25 0.022 275)`          |
| `--input`                   | `oklch(0.25 0.022 275)`          |
| `--sidebar`                 | `oklch(0.08 0.01 275)`           |
| `--sidebar-accent`          | `oklch(0.23 0.026 275)`          |
| `--sidebar-border`          | `oklch(0.2 0.02 275)`            |

### 투명도 활용 패턴

Tailwind의 `/숫자` 투명도 수식어를 통해 색상 토큰에 불투명도를 적용한다.

| 투명도   | 주요 용도                                                   |
| -------- | ----------------------------------------------------------- |
| `/5`     | 매우 연한 배경 강조 (`bg-lime-500/5`)                       |
| `/10`    | 상태 배지 배경, 역할 뱃지 배경 (`bg-blue-500/10`)           |
| `/15`    | 필터 배지, 상태 카드 배경 (`bg-yellow-500/15`)              |
| `/20`    | 배지 테두리, 약한 구분 (`border-blue-500/20`)               |
| `/30`    | 배지 테두리, 호버 전 카드 테두리 (`border-lime-500/30`)     |
| `/40`    | 다크 모드 활성 서브메뉴 배경 (`dark:bg-primary/40`)         |
| `/50`    | 테이블 헤더, 호버 행 (`bg-muted/50`)                        |
| `/60`    | 사이드바 하위 메뉴 구분선 (`border-border/60`)              |
| `/95`    | 헤더 배경 반투명 처리 (`bg-background/95`)                  |

---

## 3. 시맨틱 색상 매핑

### 상태 & 피드백 색상

| 상태 유형                             | 배경 클래스                  | 텍스트 클래스                     |
| ------------------------------------- | ---------------------------- | --------------------------------- |
| Success / Completed / Confirmed       | `bg-success`                 | `text-success-foreground`         |
| Warning / Pending / Caution           | `bg-warning`                 | `text-warning-foreground`         |
| Fault / Error / Destructive           | `bg-destructive`             | `text-destructive-foreground`     |
| In Progress / Active / Info           | `bg-primary`                 | `text-primary-foreground`         |

### ReservationContract.status 색상 (5단계)

※ 개별 enum 값은 BE 확정에 따라 일부 변경될 수 있음.

```tsx
const reservationStatusColors: Record<string, string> = {
  DRAFT:      "bg-gray-500/10 text-gray-600 border-gray-500/20",     // 요청 중, 견적 중
  CONFIRMED:  "bg-green-500/10 text-green-600 border-green-500/20",  // 확정됨
  EXECUTING:  "bg-blue-500/10 text-blue-600 border-blue-500/20",     // 운항 진행 중
  COMPLETED:  "bg-purple-500/10 text-purple-600 border-purple-500/20", // 완료됨
  CANCELED:   "bg-red-500/10 text-red-600 border-red-500/20",        // 취소됨
};
```

### OperationSchedule.status 색상 (6단계)

※ 개별 enum 값은 BE 확정에 따라 일부 변경될 수 있음.

```tsx
const operationStatusColors: Record<string, string> = {
  PENDING:    "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", // 대기 중
  PLANNED:    "bg-gray-500/10 text-gray-600 border-gray-500/20",       // 계획됨
  CONFIRMED:  "bg-blue-500/10 text-blue-600 border-blue-500/20",       // 확정됨
  IN_FLIGHT:  "bg-green-500/10 text-green-600 border-green-500/20",    // 운항 중
  FINISHED:   "bg-purple-500/10 text-purple-600 border-purple-500/20", // 완료됨
  CANCELED:   "bg-red-500/10 text-red-600 border-red-500/20",          // 취소됨
};
```

타임라인 뷰에서는 `bg`와 `border`가 분리된 객체 형태로도 사용된다.

```tsx
const operationStatusColors: Record<string, { bg: string; border: string }> = {
  PENDING:    { bg: "bg-yellow-500/10",   border: "border-yellow-500/30" },
  PLANNED:    { bg: "bg-gray-500/10",     border: "border-gray-500/30" },
  CONFIRMED:  { bg: "bg-blue-500/10",     border: "border-blue-500/30" },
  IN_FLIGHT:  { bg: "bg-green-500/10",    border: "border-green-500/30" },
  FINISHED:   { bg: "bg-purple-500/10",   border: "border-purple-500/30" },
  CANCELED:   { bg: "bg-red-500/10",      border: "border-red-500/30" },
};
```

### FlightPurpose 색상

```tsx
const flightPurposeColors: Record<string, string> = {
  VIP:       "bg-lime-500/5 text-lime-600 border-lime-500/30",
  Medical:   "bg-pink-500/5 text-pink-600 border-pink-500/30",
  Cargo:     "bg-amber-500/5 text-amber-600 border-amber-500/30",
  Survey:    "bg-green-500/5 text-green-600 border-green-500/30",
  Training:  "bg-blue-500/5 text-blue-600 border-blue-500/30",
  Charter:   "bg-purple-500/5 text-purple-600 border-purple-500/30",
  Emergency: "bg-red-500/5 text-red-600 border-red-500/30",
};
```

### CrewRole 색상

```tsx
const roleColors: Record<string, string> = {
  pic:  "bg-blue-500/10 text-blue-600 border-blue-500/20",
  sic:  "bg-green-500/10 text-green-600 border-green-500/20",
  crew: "bg-gray-500/10 text-gray-600 border-gray-500/20",
};
```

### ConfirmDialog 타입 색상

```tsx
const typeConfig = {
  info: {
    iconColor: "text-primary",          // §3 시맨틱 매핑: Info → primary (raw blue-600 금지)
    iconBg:    "bg-primary/10",
    confirmClass: "bg-primary hover:bg-primary/90",
  },
  warning: {
    iconColor: "text-yellow-500",
    iconBg:    "bg-yellow-500/10",
    confirmClass: "bg-yellow-600 hover:bg-yellow-700",
  },
  danger: {
    iconColor: "text-red-500",
    iconBg:    "bg-red-500/10",
    confirmClass: "bg-red-600 hover:bg-red-700",
  },
  success: {
    iconColor: "text-green-500",
    iconBg:    "bg-green-500/10",
    confirmClass: "bg-green-600 hover:bg-green-700",
  },
};
```

---

## 4. 타이포그래피

### 폰트

- **패밀리**: Pretendard Variable (`PretendardVariable.woff2`, 로컬 폰트)
- **CSS 변수**: `--font-pretendard` → Tailwind `font-sans`
- **weight 범위**: 45~920 (가변 폰트)
- **적용 방식**: `body`에 `font-sans antialiased` 클래스 기본 적용

### 크기 체계

**중요**: 본문·UI 전반의 **최소 폰트 크기는 12px (`text-xs`)**. 임의 픽셀(`text-[10px]`, `text-[11px]` 등 12px 미만) 사용은 금지. 식별자(코드·ID) 등 작아 보이게 하고 싶을 때는 `text-xs font-mono text-muted-foreground` 같은 보조 스타일로 대응.

| Tailwind 클래스 | 픽셀     | 정의 위치            | 주요 용도             |
| --------------- | -------- | -------------------- | --------------------- |
| `text-xs`       | 12px     | Tailwind 기본        | 부가 설명, 배지, 필터 라벨, 식별자 |
| `text-sm`       | 14px     | Tailwind 기본        | 본문, 폼 입력값 (가장 일반적) |
| `text-base`     | 16px     | Tailwind 기본        | 카드 제목, 강조 텍스트 |
| `text-lg`       | 18px     | Tailwind 기본        | 섹션 제목             |
| `text-xl`       | 20px     | Tailwind 기본        | 패널 내 페이지 제목   |
| `text-2xl`      | 24px     | Tailwind 기본        | 페이지 제목           |

### 굵기

| 클래스          | 값  | 용도                         |
| --------------- | --- | ---------------------------- |
| `font-normal`   | 400 | 일반 텍스트, 부가 정보       |
| `font-medium`   | 500 | 라벨, 강조 텍스트            |
| `font-semibold` | 600 | 카드 제목, 섹션 헤더         |
| `font-bold`     | 700 | 페이지 제목, 핵심 수치       |

### 용도별 타이포그래피 패턴

```tsx
// 페이지 제목
<h2 className="text-2xl font-bold tracking-tight">Charter Reservation</h2>

// 패널 내 제목
<h2 className="text-xl font-bold tracking-tight">Daily Flight Log</h2>

// 섹션 레이블 (필터 헤더 등)
<span className="text-xs font-medium text-foreground">Filters</span>

// 카드 제목
<h3 className="font-bold text-base text-foreground">HL1234</h3>

// 필터 입력 라벨
<Label className="text-xs font-medium text-muted-foreground">Status</Label>

// 본문 텍스트
<p className="text-sm text-muted-foreground">...</p>

// 부가 설명
<p className="text-xs text-muted-foreground">Select an item from the list</p>

// 식별자 / 코드
<span className="text-xs font-mono text-muted-foreground">LOG-0001</span>

// 상단 날짜 표시 (헤더)
<time className="text-sm font-medium text-foreground">2026.4.17 FRI</time>
```

---

## 5. 간격 (Spacing)

기본 단위는 4px (Tailwind 기본 `rem` 기준).

### 페이지 레벨 패딩

```tsx
// 메인 콘텐츠 영역
<main className="flex-1 h-full overflow-hidden bg-muted/40 p-4">

// 리스트 패널 내부
<div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden">
```

### 컴포넌트 내부 패딩

| 패턴              | 클래스          | 픽셀              |
| ----------------- | --------------- | ----------------- |
| 카드 기본 패딩    | `p-4`           | 16px              |
| 카드 작은 패딩    | `p-3`           | 12px              |
| 카드 헤더/콘텐츠  | `px-6`          | 좌우 24px         |
| 사이드바 내부     | `p-4`           | 16px              |
| 헤더 좌우         | `px-6`          | 좌우 24px         |
| 필터 카드 내부    | `p-3`           | 12px              |

### 아이템 간격

| 클래스    | 픽셀  | 용도                              |
| --------- | ----- | --------------------------------- |
| `gap-1`   | 4px   | 아이콘-텍스트 밀착 배치           |
| `gap-1.5` | 6px   | 버튼 내 아이콘-텍스트             |
| `gap-2`   | 8px   | 일반 인라인 요소 간격             |
| `gap-3`   | 12px  | 카드 내 섹션 간격                 |
| `gap-4`   | 16px  | 카드 그리드 간격                  |

### 세로 간격

| 클래스      | 용도                                     |
| ----------- | ---------------------------------------- |
| `space-y-1` | 내비게이션 메뉴 아이템 간격              |
| `space-y-2` | 필터 내부 요소 간격                      |
| `space-y-3` | 카드 목록 간격                           |
| `space-y-4` | PageHeader 내 요소 간격                  |

---

## 6. 모서리 & 그림자

### 모서리 (Border Radius)

`--radius: 0.5rem` (8px)을 기준으로 계산된다.

| Tailwind 클래스 | 계산값            | 픽셀  | 용도                         |
| --------------- | ----------------- | ----- | ---------------------------- |
| `rounded-sm`    | `--radius - 4px`  | 4px   | 작은 배지, 서브메뉴 항목     |
| `rounded-md`    | `--radius - 2px`  | 6px   | 입력 필드, 버튼 (기본)       |
| `rounded-lg`    | `--radius`        | 8px   | 카드, 메뉴 항목, 기본 컴포넌트 |
| `rounded-xl`    | `--radius + 4px`  | 12px  | 메인 카드 컴포넌트           |
| `rounded-full`  | 완전한 원형       | -     | 아바타, 원형 버튼            |

### 그림자

| 클래스          | 용도                             |
| --------------- | -------------------------------- |
| `shadow-sm`     | 카드 기본 상태, 팝오버 핸들      |
| `shadow-md`     | 선택된 카드, 호버 상태 카드      |
| `hover:shadow-md` | 카드 호버 시 상승 효과         |

```tsx
// 카드 기본 정의 (ui/card.tsx)
"bg-card text-card-foreground flex flex-col gap-4 rounded-xl border py-2 transition-shadow duration-150 hover:border-primary/60 hover:shadow-sm"

// 선택된 카드
"border-primary bg-primary/5 shadow-md"
```

---

## 7. 컴포넌트 스타일 패턴

### 버튼

shadcn/ui `Button` 컴포넌트를 기본으로 사용한다.

```tsx
// Primary (기본) - h-9 px-4
<Button>확인</Button>
<Button variant="default">저장</Button>

// Secondary - bg-secondary
<Button variant="secondary">보조</Button>

// Ghost - 배경 없음, 호버 시 bg-accent
<Button variant="ghost" size="icon">
  <Bell className="w-5 h-5" />
</Button>

// Outline - border bg-background, 호버 시 bg-accent
<Button variant="outline" size="sm">
  <Plus className="mr-2 h-4 w-4" />
  Create New
</Button>

// 사이즈
// sm: h-8 rounded-md px-3
// default: h-9 px-4
// lg: h-10 rounded-md px-6
// icon: size-9 (정사각형)
// icon-sm: size-8
```

#### 아이콘 버튼 접근성 (aria-label)

라벨을 `hidden {bp}:inline` 으로 조건부 표시하는 아이콘 버튼은 **반드시 `aria-label` 속성을 명시**해야 한다. `title` 은 마우스 호버 힌트용 보조 수단이며 `aria-label` 을 대체할 수 없다 — 특히 동적 문자열이면 스크린 리더가 제대로 읽을 수 없다.

**필수 규칙**
- 텍스트 라벨이 `hidden` 으로 숨겨진 버튼 ← `aria-label` + `title` 병기 표준
- truncate 텍스트 셀의 전체값 노출용 `title` ← 별개 용도로 허용 (라벨과 무관)
- 고정 문자열 `aria-label` ← OK. 동적 문자열 `aria-label` ← 매 변경마다 sync 점검 필수

**올바른 사용 (병기)**
```tsx
// 아이콘만 표시, 라벨은 모바일에서만 노출
<Button variant="ghost" size="icon" aria-label="Download" title="Download">
  <Download className="h-4 w-4 hidden sm:inline" />
  <span className="sm:hidden text-xs">Download</span>
</Button>

// 또는 헤더 도구 모음 (전폭 요소, 데스크톱도 아이콘 기본)
<Button variant="ghost" size="icon" aria-label="Delete" title="Delete item">
  <Trash2 className="h-4 w-4" />
</Button>
```

**반례 (금지)**
```tsx
// ❌ aria-label 없음 — 스크린 리더가 버튼을 읽을 수 없음
<Button variant="ghost" size="icon">
  <Download className="h-4 w-4" />
</Button>

// ❌ title 만 있고 aria-label 없음 — 스크린 리더 미지원
<Button variant="ghost" size="icon" title="Download">
  <Download className="h-4 w-4" />
</Button>

// ❌ 동적 문자열 aria-label 미sync — 상태 변경 시 접근성 깨짐
<Button aria-label={count > 0 ? "Clear all" : "No items"} ...>
  <Trash2 className="h-4 w-4" />
</Button>
// → 카운트 변경 시 라벨이 동기화되지 않는 경우 있음
```

**코드 근거**
- `src/components/event-logs/event-log-card.tsx:99-100` — 병기 사례
- `src/components/transaction-logs/transaction-log-list-panel.tsx:335-336` — 병기 사례

### 카드

```tsx
// 기본 카드 (rounded-xl, 내부 py-0 재정의 가능)
<Card>
  <CardHeader>...</CardHeader>
  <CardContent className="p-4">...</CardContent>
</Card>

// 선택 가능한 카드 (기본 상태)
<Card className="cursor-pointer transition-all hover:shadow-md hover:border-primary/50">

// 선택된 카드
<Card className="border-primary bg-primary/5 shadow-md">

// 비어있는 상태 표시
<Card className="p-8 bg-background/50">
  <div className="text-center text-muted-foreground">
    <FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
    <p className="text-sm font-medium">No items found</p>
    <p className="text-xs">Try adjusting your filters</p>
  </div>
</Card>
```

### 배지

shadcn/ui `Badge`의 `outline` 변형에 색상 클래스를 조합하는 패턴이 주로 사용된다.

```tsx
// 상태 배지 (outline + 색상 조합)
<Badge variant="outline" className="bg-success text-success-foreground font-medium border">
  Approved
</Badge>

<Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
  PIC
</Badge>

// 목적 배지 (secondary + 색상 override)
<Badge variant="secondary" className="text-xs border bg-lime-500/5 text-lime-600 border-lime-500/30 bg-transparent">
  VIP
</Badge>

// 인라인 소형 배지
<Badge variant="outline" className="text-xs px-1.5 py-0 h-5 border-0 bg-warning text-warning-foreground">
  Pending
</Badge>
```

#### 배지 색 시맨틱 표준 (StatusBadge + src/lib/status.ts config 필수)

**규칙**

상태·분류 배지는 색 클래스 문자열을 컴포넌트에 직접 쓰지 않는다. **반드시** `src/lib/status.ts` 에 `Record<string, StatusConfig>` 를 신설하고, `StatusBadge` 컴포넌트로 렌더한다. 새 상태 축이 생기면 BE swagger 반영 → FE 배지 config 추가 순서로 통일한다.

**색 시맨틱 고정표**

| 의미 | 시맨틱 색상 | 코드베이스 쓰임 | 비고 |
|-----|---------|------------|------|
| 유효·정상·완료 | `success` | `AVAILABLE`, `IN_FLIGHT`, `FINISHED`, `APPROVED`, `ACTIVE(리소스)` | 초록 계열 |
| 만료·임박·경고 | `warning` | `EXPIRED`, `PENDING(대기)`, `EXPIRING_SOON` | **amber 계열. `destructive` 금지** (취소와 구분) |
| 취소·정지·장애 | `destructive` | `CANCELED`, `GROUNDED`, `ARCHIVED`, `DISABLED` | 빨강 계열. 회귀 불가 상태 |
| 중립·미상·기본 | `FALLBACK_COLOR` | `PLANNED`, `DRAFT(계획)`, enum 키 존재 안 함 시 | 회색 계열 (`src/lib/status.ts:21` 정의) |
| 진행·활성·정보 | `info` 또는 `primary` | `CONFIRMED(확정)`, `IN_PROGRESS` | 파랑 계열 |

**필수 패턴**

```tsx
// src/lib/status.ts 에 config 정의 (신규 상태 축 추가)
export const TOKEN_STATUS: Record<string, StatusConfig> = {
  ACTIVE: {
    label: { ko: "활성", en: "ACTIVE" },
    color: "bg-success/10 text-success border-success/20",
  },
  EXPIRED: {
    label: { ko: "만료", en: "EXPIRED" },
    // 만료(임박) → warning. destructive 아님 (회귀 가능)
    color: "bg-warning/10 text-warning border-warning/20",
  },
  REVOKED: {
    label: { ko: "취소", en: "REVOKED" },
    // 취소(돌이킬 수 없음) → destructive
    color: "bg-destructive/10 text-destructive border-destructive/20",
  },
};

// 컴포넌트에서 StatusBadge 사용
import { StatusBadge } from "@/components/common/status-badge";
import { TOKEN_STATUS } from "@/lib/status";

<StatusBadge config={TOKEN_STATUS[token.status]} />
```

**금지 패턴**

```tsx
// ❌ 색 클래스 문자열 직접 쓰기
<Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
  {status}
</Badge>

// ❌ 컴포넌트 내부에서 임의로 옵션 정의
const STATUS_OPTS = ["ACTIVE", "EXPIRED"] as const;

// ❌ 만료를 destructive 로 표시 (경고/임박과 완료/취소 구분 안 됨)
<Badge className="bg-destructive/10 text-destructive border-destructive/20">
  EXPIRED
</Badge>
```

**코드 근거**
- `src/lib/status.ts` 의 `StatusConfig` 인터페이스 정의 (모든 상태 축이 따름)
- `src/lib/status.ts:46-77` — `SCHEDULE_STATUS` 예시 (색 시맨틱 적용)

### 입력 필드

```tsx
// 필터용 (h-8)
<Input className="h-8 text-sm" placeholder="Search..." />

// 폼용 기본 (h-9, shadcn/ui 기본)
<Input placeholder="입력하세요" />

// Select 필터용 (h-8)
<SelectTrigger className="h-8 text-sm">
  <SelectValue />
</SelectTrigger>

// 날짜 범위 버튼 (h-8)
<Button variant="outline" className="h-8 w-full justify-start text-left font-normal text-sm">
  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
  날짜 선택
</Button>
```

### 구조화 입력 컴포넌트 규칙 (필수)

폼 필드의 *의미* 가 아래 6가지 카테고리 중 하나에 해당하면 **반드시 지정된 컴포넌트를 사용**한다. 브라우저 기본 `<input type="date">` / `<input type="time">` / 자유 텍스트 `<Input>` 으로 의미를 우회하는 것은 **금지**한다. 네이티브 UI는 브라우저/OS 간 편차가 크고, 마스터 PK 자유 입력은 오타·정합성 깨짐의 주된 원인.

> **중요**: BE swagger 가 `string` 으로 직렬화하더라도 필드 의미를 식별해 정확한 컴포넌트를 골라야 한다. `dof: string`, `regMark: string`, `departureTime: string` 같은 케이스도 모두 아래 표에 매핑된다.

| 필드 성격 | 의무 컴포넌트 | import 경로 |
| --------- | ------------- | ----------- |
| 날짜 (YYYY-MM-DD) | `DatePickerHybrid` | `@/components/ui/custom/date-picker-hybrid` |
| 시각 (HH:mm 또는 HH:mm:ss) | `TimePickerHybrid` + `formatLocalTime`/`parseLocalTime` 변환 | `@/components/ui/custom/time-picker-hybrid`, `@/services/schedule` |
| 열거형 (4~20개 후보 집합) | shadcn `Select` | `@/components/ui/select` |
| 마스터 데이터 PK 참조 (heliport_code / registration_no / employee_no / email / business_no / contract_no) | `SearchableCombobox` + 해당 마스터의 `useXxxList` 훅 | `@/components/common/searchable-combobox` |
| Duration (HHmm 경과시간, 예: EET 0130) | 표준 컴포넌트 부재 — text `<Input>` + `font-mono` + 마스크/검증 (후속 표준화 검토) | — |
| 자유 텍스트 (이름·메모·코드 등 비구조화) | `<Input>` 또는 `<Textarea>` | — |

**규칙**
- 날짜/시간 값은 항상 **문자열**(`"YYYY-MM-DD"` / `"HH:mm"`)로 state 관리. `Date` 객체를 form state 에 두지 말 것.
- BE 가 시각을 `HH:mm:ss` (LocalTime) 로 직렬화하는 케이스(`ScheduleResponse.etd`, `FlightplanRequest.departureTime` 등) → `formatLocalTime`/`parseLocalTime` 으로 picker 와 BE 사이 변환 필수.
- 상태(`status`), 분류(`category`), 유형(`type`, `role`) 등 **고정된 후보 집합**이 있는 필드는 Select. 자유 텍스트 Input + `placeholder="ACTIVE / PENDING ..."` 같은 임시 방편은 금지.
- **후보 목록은 항상 `src/lib/status.ts` 에 `Record<string, StatusConfig>` 로 정의** (v1.10.0~). 컴포넌트 내부 `const X_OPTIONS = ["..."] as const` 패턴은 신규 금지 — 기존도 통합됨. ICAO/FPL 등 도메인 특수 옵션(`src/lib/flightplan-options.ts`)은 예외. SelectItem 동적 렌더 + 다국어 라벨은 `Object.keys(CONFIG).map((k) => <SelectItem key={k}>{statusLabel(t, CONFIG[k].label)}</SelectItem>)` 패턴.
- 마스터 PK 참조 필드(공항 ICAO 코드, 등록기호, 직원번호, 이메일 등) 는 자유 텍스트 입력 금지. 항상 `SearchableCombobox` 로 검색·선택. 마스터에 없는 값을 받아야 하는 케이스가 발생하면 별도 협의 (스타일 가이드 갱신 안건).
- **마스터 PK 참조에 shadcn `Select` 절대 금지** — controlled `value` 가 `SelectItem` mount 보다 먼저 set 되는 경로(외부 진입 `?id=...`, version 전환, 다중 query 병렬 fetch 등)에서 trigger 표시가 sync 실패하는 known issue 가 반복 발생함. `SearchableCombobox` 또는 아래 도메인 래퍼 5종으로만 구현.
- 폼 높이 표준: 필터 `h-8`, 일반 폼 `h-9`. DatePickerHybrid/TimePickerHybrid 는 기본 `h-10` 이므로 필요 시 `className="h-9"` 로 override.

**도메인 콤보박스 래퍼 (우선 사용)**

마스터 PK 참조는 다음 5종 래퍼 한 줄로 구현. 내부에서 `useXxxList` + `SearchableCombobox` 를 캡슐화해 hydration sync 이슈 원천 차단 + 일관된 표시 포맷·검색·placeholder 제공.

| 래퍼 | PK 필드 | 표시 | 비고 |
| --- | --- | --- | --- |
| `CompanyCombobox` | `businessNo` | `companyName (businessNo)` | — |
| `HeliportCombobox` | `heliportCode` | `code · heliportName` | ICAO/IATA/내부 코드 |
| `AircraftCombobox` | `registrationNo` | `regNo · type · model` | — |
| `CrewCombobox` | `employeeNo` | `name (empNo) · role` | `roleFilter`·`excludeEmployeeNos` 옵션 |
| `PassengerCombobox` | `id` (=email) | `name (email)` | `excludeKeys` 옵션 |

import 경로: `@/components/common/domain-comboboxes`. 공통 props: `value` / `onChange(key)` / `error?` / `className?` / `disabled?` / `placeholder?` / `data-testid?`.

사용 예: `<CompanyCombobox value={form.companyId} onChange={(k) => update({ companyId: k })} error={!!errors.companyId} />`

복잡한 커스터마이즈(여러 필드 합쳐 검색, 특수 필터)가 필요하면 `SearchableCombobox` 직접 사용. shadcn `Select` 회귀 금지.

**폼 작업 사전 체크리스트 (매번 확인)**
1. ☐ 필드의 swagger 정의(`@description`/`@example`) 를 읽어 *의미* 식별 — 단순 `string?` 이라는 타입만 보고 결정 금지.
2. ☐ 위 표의 6개 카테고리 중 어디에 속하는지 매핑.
3. ☐ 매핑된 컴포넌트가 자유 텍스트 외라면 **반드시** 그 컴포넌트로 구현. placeholder 만으로 형식 안내는 우회 금지.
4. ☐ 마스터 PK 참조면 해당 도메인의 `useXxxList` 훅을 import 했는지 확인.
5. ☐ 시각 필드면 BE 직렬화 포맷(`HH:mm` vs `HH:mm:ss`)에 따라 변환 헬퍼 적용 여부 확인.

**예시 (올바른 사용)**

```tsx
import { DatePickerHybrid } from "@/components/ui/custom/date-picker-hybrid";
import { TimePickerHybrid } from "@/components/ui/custom/time-picker-hybrid";
import { SearchableCombobox } from "@/components/common/searchable-combobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useHeliportList } from "@/services/heliport";
import { formatLocalTime, parseLocalTime } from "@/services/schedule";

const CLEARANCE_STATUS_OPTIONS = ["ACTIVE", "PENDING", "EXPIRED", "SUSPENDED"] as const;

// 날짜
<DatePickerHybrid
  value={form.expiryDate ?? ""}
  onChange={(v) => update("expiryDate", v || undefined)}
  className="h-9"
/>

// 시각 (BE 가 HH:mm:ss 로 직렬화하는 경우 변환)
<TimePickerHybrid
  value={formatLocalTime(form.departureTime)}
  onChange={(v) => update("departureTime", parseLocalTime(v))}
  className="h-9"
/>

// Enum
<Select
  value={form.status ?? ""}
  onValueChange={(v) => update("status", v || undefined)}
>
  <SelectTrigger className="h-9 text-sm">
    <SelectValue placeholder="선택" />
  </SelectTrigger>
  <SelectContent>
    {CLEARANCE_STATUS_OPTIONS.map((s) => (
      <SelectItem key={s} value={s}>{s}</SelectItem>
    ))}
  </SelectContent>
</Select>

// 마스터 PK 참조 (헬리포트 ICAO 코드)
const heliportsQuery = useHeliportList({});
const heliports = (heliportsQuery.data ?? []).filter(
  (h): h is NonNullable<typeof h> & { heliportCode: string } =>
    typeof h.heliportCode === "string" && h.heliportCode.length > 0
);

<SearchableCombobox
  items={heliports}
  value={form.departureAerodrome ?? ""}
  onChange={(code) => update("departureAerodrome", code || undefined)}
  getKey={(h) => h.heliportCode}
  getSearchText={(h) => `${h.heliportCode} ${h.heliportName ?? ""}`}
  renderItem={(h) => (
    <span className="flex items-center gap-2 min-w-0">
      <span className="font-mono">{h.heliportCode}</span>
      {h.heliportName && <span className="text-muted-foreground truncate">{h.heliportName}</span>}
    </span>
  )}
  placeholder="비행장 선택"
  searchPlaceholder="코드·이름 검색"
  disabled={heliportsQuery.isPending}
/>
```

**안티패턴 (금지)**

```tsx
// ❌ 브라우저 네이티브 날짜 피커
<Input type="date" value={...} />

// ❌ 네이티브 시간 피커
<Input type="time" value={...} />

// ❌ enum 값을 자유 텍스트로 받음
<Input placeholder="ACTIVE / PENDING ..." value={...} />

// ❌ ICAO 공항 코드·등록기호 등 마스터 PK 를 자유 텍스트로
<Input placeholder="RKSS" value={form.departureAerodrome} ... />
<Input placeholder="HL1234" value={form.regMark} ... />

// ❌ swagger 가 string 이라고 의미 무시하고 모든 필드를 Input 으로
//    → 위 6개 카테고리 매핑 후 의무 컴포넌트 적용

// ❌ 마스터 PK 참조에 shadcn Select 사용 — hydration sync 실패 known issue
//    외부 진입(?id=...) 직후 trigger 가 빈 상태로 남는 디버깅 반복 사례.
<Select value={form.companyId} ...>
  <SelectTrigger><SelectValue placeholder="회사 선택" /></SelectTrigger>
  <SelectContent>
    {companies.map((c) => <SelectItem value={c.businessNo}>{c.companyName}</SelectItem>)}
  </SelectContent>
</Select>
// ✅ 도메인 래퍼 한 줄
<CompanyCombobox value={form.companyId} onChange={(k) => update({ companyId: k })} />
```

### 테이블

```tsx
// DataTable 컴포넌트 기본 구조
<div className="border border-border rounded-lg overflow-hidden">
  <table className="w-full text-sm">
    // 헤더
    <thead className="bg-muted/50 border-b border-border">
      <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
    </thead>
    // 행 - 기본
    <tr className="border-b border-border cursor-pointer transition-colors hover:bg-muted/50">
    // 행 - 선택됨
    <tr className="border-b border-border cursor-pointer transition-colors bg-primary/10">
  </table>
</div>
```

### 드롭다운 / Select

```tsx
<Select>
  <SelectTrigger className="h-8 text-sm">
    <SelectValue />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="option">옵션</SelectItem>
  </SelectContent>
</Select>
```

### 팝오버

```tsx
<Popover>
  <PopoverTrigger asChild>
    <Button variant="outline" className="h-8 w-full justify-start text-sm">
      트리거
    </Button>
  </PopoverTrigger>
  // 달력 팝오버
  <PopoverContent className="w-auto p-0" align="start">
    <Calendar mode="range" numberOfMonths={2} />
  </PopoverContent>
  // 정보 팝오버
  <PopoverContent className="w-64 text-sm z-30 bg-background/90" align="start">
    내용
  </PopoverContent>
</Popover>
```

### 툴팁

shadcn/ui `Tooltip` (`@/components/ui/tooltip`) 을 기본으로 사용한다. 헤더 우측 도구 모음(`BackendStatus`, `SessionCountdown` 등)의 상태 정보 노출은 모두 동일한 패턴을 따른다.

**규칙**

- `Tooltip` 컴포넌트 자체에 `TooltipProvider` 가 내장되어 있으므로 별도 Provider 래핑 불필요.
- 트리거가 인터랙티브 요소(`button` 등)인 경우 `<TooltipTrigger asChild>` 로 감싼다.
- **TooltipContent 톤 (필수)**: shadcn 기본 `bg-foreground text-background` 는 라이트 모드에서도 어두운 콘트라스트가 강해 카드/패널 위에서 시각 부조화를 일으킨다. 모든 TooltipContent 에 다음을 적용해 라이트 카드 톤으로 통일한다.
  - `className="bg-popover text-popover-foreground border border-border shadow-md ..."`
  - `hideArrow` prop — 컴포넌트 내부 Arrow 가 `fill-foreground` 로 하드코딩되어 background override 와 색 불일치를 일으킨다. 라이트 톤 사용 시 Arrow 는 반드시 숨김.
- `TooltipContent` 의 위치는 헤더 도구 모음의 경우 `side="bottom"` 으로 통일.
- 너비 제한이 필요할 때만 `max-w-xs` 를 부여 (한 줄 짧은 안내는 무지정).
- 본문은 `space-y-1` 컨테이너 안에서 1) 제목 (`font-semibold`), 2) 핵심 값 (`text-xs opacity-80`), 3) 부가 정보 (`text-xs opacity-70`) 순으로 구성. opacity 톤은 라이트 카드 위에서도 충분히 식별됨.
- 식별자/원격 URL/시각 등 모노스페이스가 필요한 값은 `font-mono text-xs opacity-80`.
- 에러 보조 텍스트는 `text-xs text-red-700 dark:text-red-300` (라이트 카드 톤 가정).
- 트리거 버튼은 §3 시맨틱 색상에 맞춰 `online → green-600`, `warning → yellow-600`, `offline/expired → red-600`, `info/in-progress → primary` 토널 클래스를 적용한다.
- 트리거 너비를 조절할 때 라벨은 `<span className="hidden sm:inline">` 로 감싸 모바일에서는 아이콘만 노출.

**기본 패턴**

```tsx
<Tooltip>
  <TooltipTrigger asChild>
    <button
      type="button"
      aria-label="…"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md border px-2.5 h-9 text-xs font-mono transition-colors",
        "disabled:opacity-60",
        toneClass // online/offline/checking 등 상태별 색
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="hidden sm:inline">LABEL</span>
    </button>
  </TooltipTrigger>
  <TooltipContent
    side="bottom"
    hideArrow
    className="max-w-xs bg-popover text-popover-foreground border border-border shadow-md"
  >
    <div className="space-y-1">
      <p className="font-semibold">상태 요약</p>
      <p className="font-mono text-xs opacity-80">https://api.example.com</p>
      <p className="text-xs opacity-70">마지막 체크: 13:42:08</p>
      <p className="text-xs opacity-70">클릭 시 즉시 재확인</p>
    </div>
  </TooltipContent>
</Tooltip>
```

**상태별 토널 클래스 (헤더 도구)**

```tsx
const toneClass = {
  online:
    "text-green-600 border-green-500/20 bg-green-500/10 hover:bg-green-500/15",
  warning:
    "text-yellow-600 border-yellow-500/20 bg-yellow-500/10 hover:bg-yellow-500/15",
  offline:
    "text-red-600 border-red-500/20 bg-red-500/10 hover:bg-red-500/15",
  checking:
    "text-primary border-primary/20 bg-primary/10 hover:bg-primary/15",
  idle:
    "text-muted-foreground border-border bg-background hover:bg-accent",
}[status];
```

**안티패턴 (금지)**

```tsx
// ❌ HTML 의 title 속성으로만 안내 — 디자인/접근성 일관성 떨어짐
<button title="세션 만료까지 ...">…</button>

// ❌ 다른 폭/패딩 — 헤더 도구 모음의 시각적 정렬이 깨짐
<TooltipContent className="w-72 p-4">…</TooltipContent>

// ❌ TooltipProvider 중복 래핑 — Tooltip 컴포넌트가 이미 Provider 내장
<TooltipProvider><Tooltip>…</Tooltip></TooltipProvider>

// ❌ shadcn 기본 톤 (bg-foreground text-background) 그대로 사용
//    라이트 모드에서도 어두운 콘트라스트로 카드/패널 위에서 부조화. 카드 톤 override 필수
<TooltipContent side="bottom">…</TooltipContent>

// ❌ 카드 톤 override 했는데 hideArrow 미적용 → Arrow 만 fill-foreground 어둠색 잔존
<TooltipContent className="bg-popover ...">…</TooltipContent>
```

### 다이얼로그 (Dialog)

shadcn/ui `Dialog` / `AlertDialog` 프리미티브 (`@/components/ui/dialog`, `@/components/ui/alert-dialog`) 가 모든 모달 UI 의 표준. native HTML `<dialog>` 또는 자체 portal 구현 금지.

**문제 인식**

shadcn 기본 톤 (`DialogContent` = `bg-background border shadow-lg`, `DialogOverlay` = `bg-black/50`) 은 다크모드에서 두 가지 문제:
1. `--background` (다크: `oklch(0.1 ...)`) 가 페이지 main 영역의 `bg-muted/40` 합성색(`~oklch(0.15)`) 보다 **오히려 더 어두워** 다이얼로그가 "구멍" 처럼 묻힘.
2. 검정 overlay 는 다크 네이비 다이얼로그(`oklch(0.16, h=240)`) 와 chromatic 차이가 0 이라 명도만으로 elevation 분리가 부족.

**표준 클래스**

| 슬롯 | className |
| --- | --- |
| `DialogContent` / `AlertDialogContent` | `bg-popover text-popover-foreground border dark:border-white/15 shadow-lg dark:shadow-[0_8px_30px_rgba(0,0,0,0.6)]` |
| `DialogOverlay` / `AlertDialogOverlay` | `bg-black/5 backdrop-blur-xs dark:bg-primary/5` |

**Content 규칙**

- 배경: `bg-popover` (다크 `oklch(0.16 ...)`) — `--background` 보다 한 단계 밝아 페이지 위에서 부상. Tooltip(§7) 의 동일 정책과 통일.
- 텍스트: `text-popover-foreground` 명시 — 부모 컨텍스트와 무관하게 내부 텍스트 톤 보장.
- 보더: `border` (light) + `dark:border-white/15` edge highlight. 다크모드에서 카드 톤(`oklch(0.16 ...)`)·`--border`(`oklch(0.25 ...)`) 차이가 좁아 흰색 alpha 로 외곽선 살짝 보강.
- 그림자: `shadow-lg` + `dark:shadow-[0_8px_30px_rgba(0,0,0,0.6)]`. 다크모드에서 일반 shadow 는 어두운 배경에 묻히므로 임의값 deep shadow 추가.

**Overlay 규칙**

- 검정 강한 dim (`bg-black/50` 이상) **금지** — 다크모드에서 다이얼로그와 색 분리 안 됨, 라이트모드는 시각 피로 + 페이지 컨텍스트 단절.
- 표준: **`bg-black/5 backdrop-blur-xs dark:bg-primary/5`**
  - 라이트: 검정 5% 만으로 거의 어둡게 하지 않고 frosted glass 효과로 레이어 분리.
  - 다크: 검정 대신 **브랜드 primary 5% 알파** — 차가운 네이비 다이얼로그와 chromatic 대비 + 브랜드 결 유지.
- blur 크기: **`backdrop-blur-xs` (2px) 표준**. `sm` 이상은 페이지 텍스트가 과하게 흐려져 어색, modal performance 영향도 커짐.

**안티패턴 (금지)**

```tsx
// ❌ shadcn 기본 톤 그대로 사용 — 다크모드 묻힘 + overlay 색 분리 안 됨
<DialogContent className="bg-background ...">
<DialogOverlay className="bg-black/50" />

// ❌ 다크모드 보더 highlight 누락 — 외곽선 약해 elevation 부족
<DialogContent className="bg-popover border shadow-lg ...">  // dark:border-white/15 누락

// ❌ Overlay 를 강한 dim 으로 가려 페이지 컨텍스트 단절
<DialogOverlay className="bg-black/80 dark:bg-black/90" />

// ❌ Overlay 보라 틴트 alpha 과대 — 너무 밝아져 페이지가 오히려 부각됨
<DialogOverlay className="dark:bg-primary/30" />

// ❌ Overlay blur 과대 — 페이지 텍스트 식별 곤란 + 성능 부담
<DialogOverlay className="backdrop-blur-md" />

// ❌ 본문에 또 bg-background 자식 카드 — popover 톤 위에 page bg 재차 깔려 부조화
<DialogContent>
  <div className="bg-background p-4">...</div>
</DialogContent>
```

**참고**

- 프리미티브 적용 위치: `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`
- Sheet (`src/components/ui/sheet.tsx`) 는 사이드 드로어로 풀 사이드 패널 특성상 별도 정책. 동일 패턴 무조건 적용 금지 — 필요 시 별도 검토 후 갱신.

### PDF 미리보기·다운로드·업로드 (PdfPreviewDialog, 필수)

문서 양식 PDF (PAX 명단·FPL·W&B·Briefing·Logbook·운항허가 등) 의 **클라이언트 PDF 생성 → 미리보기 → 다운로드/업로드** 단일 흐름은 **`@/components/common/pdf-preview-dialog` 의 `<PdfPreviewDialog>` 컴포넌트를 의무 사용**한다. 신규 양식 추가 시 자체 `<Dialog>` + `react-pdf` 뷰어 조립 금지.

**왜 표준화**

`window.print()` → 사용자 OS 다이얼로그 → 로컬 저장 → 별도 파일 선택 업로드의 2단계 흐름은 데이터 불일치 위험 + UX 마찰이 크다. `@react-pdf/renderer` 로 클라이언트에서 Blob 을 직접 생성해 같은 Blob 으로 (1) 뷰어 렌더 (2) 다운로드 (3) BE 업로드 모두 처리한다. PAX/FPL/W&B 세 양식 모두 같은 다이얼로그 셸 + footer 액션을 공유한다.

**핵심 호출 패턴**

```tsx
import { PdfPreviewDialog } from "@/components/common/pdf-preview-dialog";
import { safePdfFilename } from "@/lib/pdf-utils";
import { generateMyDocPdfBlob } from "@/lib/my-doc-pdf";

<PdfPreviewDialog
  open={previewOpen}
  onOpenChange={setPreviewOpen}
  title={t("mydoc.page.pdfPreviewTitle")}          // 문구는 src/locales/{ko,en,ja}.ts
  description={t("mydoc.page.pdfPreviewDescription")}
  generateBlob={() => generateMyDocPdfBlob(buildPdfProps())}
  filename={safePdfFilename({
    prefix: "MYDOC",          // FPL/WB/PAX/BRIEFING 등 문서 약어
    scheduleNo: schedule?.scheduleNo,
    flightDate: schedule?.flightDate,
    suffix: nextPdfIndex,     // 동일 schedule 의 N 번째 PDF
  })}
  onUpload={async (file) => {
    await uploadMutation.mutateAsync(file);
    toast.success(...);
    setPreviewOpen(false);
  }}
  uploadPending={uploadMutation.isPending}
  canUpload={!!scheduleId}    // 추가 가드 (예: 스케줄 저장 후만 업로드 허용)
  uploadDisabledTitle={t("mydoc.page.uploadAfterSave")}
  testIdPrefix="mydoc-preview"  // {prefix}-dialog/-download-button/-upload-button 자동 부여
/>
```

**props 책임 분담**

| Prop | 호출부 책임 | 다이얼로그 내부 책임 |
| --- | --- | --- |
| `open / onOpenChange` | 트리거 버튼·외부 상태 관리 | 다이얼로그 마운트 |
| `title / description` | 양식별 라벨 (i18n `t()` 결과) | 헤더 렌더 |
| `generateBlob` | 호출 시점의 form/schedule props 캡쳐해서 `@react-pdf/renderer` Blob 생성기 호출 | open 시 1회 실행, ref 패턴으로 재-render 영향 차단 |
| `filename` | `safePdfFilename({ prefix, scheduleNo, flightDate, suffix })` 결과 | 다운로드 attribute + `new File(blob, name)` |
| `onUpload` | BE upload mutation 호출 + toast + close. 미제공 시 [업로드] 버튼 자동 숨김 | 클릭 시 `new File([blob], filename, { type:"application/pdf" })` wrap 후 호출 |
| `uploadPending / canUpload / uploadDisabledTitle` | mutation `isPending` + 추가 가드 + 툴팁 텍스트 | 버튼 disable / spinner / hover title |
| `rightPanel` | 양식별 추가 메타 컨트롤 (예: PAX 의 passengerId·manifestType select) | 좌측 PDF 뷰어 + 우측 패널 자동 분할 레이아웃 |
| `testIdPrefix` | 양식별 prefix (`fpl-preview` / `wb-preview` / `pax-preview` 등) | `{prefix}-dialog/-download-button/-upload-button` data-testid |

**자동 처리되는 것** (호출부에서 절대 재구현 금지)

- `previewBlob / previewBlobUrl / previewLoading / previewError` state 라이프사이클
- 다이얼로그 open 시 `generateBlob()` 1회 호출, close 시 `URL.revokeObjectURL` + state reset
- `FplPdfViewer` (`react-pdf`) dynamic import — SSR 평가 차단
- 로딩 / 에러 / 뷰어 상태 분기 + 한글 안내문
- [닫기] / [다운로드] / [업로드(선택)] footer 레이아웃
- `rightPanel` 유무로 좌우 분할 vs 단일 컬럼 자동 분기

**필수 의존 헬퍼**

- `@/lib/pdf-utils` — `safePdfFilename({ prefix, scheduleNo, flightDate, suffix })`, `downloadBlob(blob, name)` 공용. 직접 만들지 말 것.
- 양식별 Blob 생성기 — `@/lib/{pax,flightplan,wb}-manifest-pdf` 패턴. 신규 양식은 같은 패턴으로 `@/lib/{doc}-pdf.ts` 추가:
  ```ts
  export async function generateMyDocPdfBlob(props: MyDocPdfDocumentProps): Promise<Blob> {
    const [{ pdf }, { MyDocPdfDocument }] = await Promise.all([
      import("@react-pdf/renderer"),
      import("@/components/{path}/my-doc-pdf-document"),
    ]);
    const element = React.createElement(MyDocPdfDocument, props) as unknown as ReactElement<DocumentProps>;
    return pdf(element).toBlob();
  }
  ```
  `@react-pdf/renderer` 는 client-only (DOMMatrix 등 브라우저 globals 의존) → 반드시 `dynamic import` 로 lazy load.
- 한글 폰트 — `Font.register({ family: "Pretendard", fonts: [{ src: "/fonts/Pretendard-Regular.ttf" }, { src: "/fonts/Pretendard-Bold.ttf", fontWeight: "bold" }] })` + `Font.registerHyphenationCallback((w) => Array.from(w))`. 기존 PDF 컴포넌트와 동일 등록 패턴 재사용.

**적용 사례**

- `src/components/schedule/schedule-pax-tab.tsx` — `rightPanel` 로 passengerId + manifestType select + 안내 카드 슬롯
- `src/components/schedule/schedule-fpl-tab.tsx` — 단순 미리보기 (rightPanel 없음)
- `src/components/schedule/schedule-wb-tab.tsx` — Calculator 가 emit 한 `WbPreviewData` 를 `generateBlob` 클로저로 캡쳐

**안티패턴 (금지)**

```tsx
// ❌ 자체 Dialog + react-pdf 뷰어 직접 조립 — PdfPreviewDialog 셸 우회
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent className="sm:max-w-5xl ...">
    <FplPdfViewer blobUrl={blobUrl} />
    ...
  </DialogContent>
</Dialog>

// ❌ window.print() 기반 인쇄 portal — 사용자 OS 다이얼로그 거치는 2단계
window.print();

// ❌ 별도 file input 으로 사용자에게 PDF 선택 받아 업로드 — 데이터 불일치 위험
<input type="file" accept="application/pdf" onChange={...} />

// ❌ safePdfFilename 우회한 자체 파일명 빌더
const filename = `PAX_${scheduleNo}_${flightDate}.pdf`;  // safe(...) 누락 → 한글/특수문자 깨짐
```

**참고**

- 컴포넌트: `src/components/common/pdf-preview-dialog.tsx`
- 공용 헬퍼: `src/lib/pdf-utils.ts`
- 양식별 PDF 컴포넌트 예시: `src/components/schedule/schedule-pax-pdf-document.tsx`, `src/components/schedule/flightplan-pdf-document.tsx`, `src/components/documentation/wb/wb-manifest-pdf-document.tsx`
- 한글 폰트: `public/fonts/Pretendard-Regular.ttf`, `Pretendard-Bold.ttf` (SIL OFL 라이선스)

### 스크롤 영역 (ScrollArea)

shadcn `<ScrollArea>` (Radix Primitive 기반, `@/components/ui/scroll-area`) 가 **모든 스크롤 컨테이너의 표준**. native `overflow-x-auto` / `overflow-y-auto` 는 신규 코드에서 지양 (기존 코드는 ScrollArea 로 마이그레이션 권장). 임의 webkit scrollbar 클래스(`custom-scrollbar`, `scrollbar-thin` 등 — `globals.css` 에 정의되지 않은 no-op) 사용 금지. **단, 콘텐츠 폭이 런타임에 변하는 줌/애니메이션 스크롤은 예외** — Radix ScrollArea 대신 네이티브 + `globals.css` 에 *정의된* `scrollbar-thin-themed` 유틸을 사용한다 (아래 "예외 패턴 (동적 폭/줌 콘텐츠)" 참조).

**기준 패턴 (vertical-only 리스트 — `daily-flight-log-list-panel.tsx` L120/L152 표준)**

페이지 메인 리스트는 **viewMode 분기 없이 단일 `<ScrollArea>` 로 통일**한다.

```tsx
<div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
  {/* 헤더·필터·툴바 */}
  <div className="flex-none space-y-4">...</div>

  <ScrollArea className="flex-1 min-h-0 pr-1">
    <div className="space-y-3 pb-4">
      {/* card grid / table / timeline 등 viewMode 별 렌더만 분기 */}
    </div>
  </ScrollArea>
</div>
```

- `<ScrollArea>` 자체에 `flex-1 min-h-0 pr-1` (외부 wrapper 불필요, 단순 케이스)
- 내부 `<div className="space-y-3 pb-4">` 가 콘텐츠 padding 처리
- viewMode 전환 시 ScrollArea 는 그대로 — 동일한 thumb 시각

**예외 패턴 (가로 스크롤 + 가로 sticky 좌/우 컬럼)**

`crew-schedule-timeline-view` 처럼 가로 스크롤 + 가로 sticky 자식이 있는 복잡 케이스만 외부 wrapper + `h-full w-full` 패턴 필요.

```tsx
<div className="flex-1 min-h-0 overflow-hidden border rounded-xl bg-card shadow-sm">
  <ScrollArea type="always" className="h-full w-full">
    <div className="grid" style={{ minWidth: "2000px", gridTemplateColumns: "..." }}>
      <div className="sticky left-0 z-40">좌 고정 컬럼</div>
      <div className="sticky right-0 z-40">우 고정 컬럼</div>
    </div>
  </ScrollArea>
</div>
```

- 외부 wrapper 가 `flex-1 min-h-0 overflow-hidden` — ScrollArea 자체에 flex-1 만 주면 viewport height 0 으로 계산되는 케이스가 있음 (가로 스크롤 + 큰 minWidth)
- ScrollBar `z-50` 보다 sticky 자식 z-index 가 낮아야 (≤ `z-40`) scrollbar 가 가려지지 않음
- 가로 스크롤이 주 용도면 `type="always"` — `"hover"` default 는 horizontal scrollbar 발견성 낮음

**예외 패턴 (동적 폭/줌 콘텐츠 — Radix ScrollArea 금지, 네이티브 + `scrollbar-thin-themed`)**

콘텐츠 폭이 **인라인 `style.width` 로 런타임에 변하는** 스크롤 컨테이너(줌, 애니메이션, JS 계산 폭)에는 Radix `<ScrollArea>` 를 쓰지 않는다. 두 가지 결함이 겹친다:

1. Radix 는 thumb 크기·노출을 **내부 ResizeObserver** 로 계산하는데, `style.width` 만 바뀌는 변경은 **resize 이벤트가 오기 전까지 thumb 에 반영되지 않는다** → "정지 시 thumb 가 트랙 전체로 꽉 차 있다가, 리사이저블 패널을 살짝 움직이면 그제야 비율이 맞춰지는" 버그.
2. 위 공통 규칙의 `[data-slot="scroll-area-viewport"] > div { min-width: max-content }` override 가 **absolute-only 자식의 max-content 를 0 으로** 만들어 `scrollWidth > clientWidth` 오버플로 계산을 방해한다.

→ 이 경우 **네이티브 `overflow-x-auto` + `scrollbar-thin-themed`** (globals.css 에 정의된 유틸 — ScrollArea thumb 와 시각 일치) 를 쓴다. 네이티브 스크롤바는 콘텐츠 폭 변경을 브라우저가 **동기 반영**하므로 resize 없이 정확하고, viewport override 의 영향도 받지 않아 `width: <zoom>*100%` 만으로 결정적으로 동작한다.

```tsx
// 줌 가능한 스트립 (reservation-timeline-view 확대 오버레이 사례)
<div
  ref={stripRef}  // wheel 리스너 부착 대상 (아래)
  className="relative h-12 w-full overflow-x-auto scrollbar-thin-themed rounded-md"
>
  <div className="relative h-full" style={{ width: `${zoom * 100}%` }}>
    {/* 배경 바 + 틱(absolute, left:%). zoom>1 이면 넘쳐 네이티브 스크롤바 노출, thumb ≈ 1/zoom */}
  </div>
</div>

// 휠로 줌 — 페이지 스크롤 방지 위해 네이티브 컨테이너에 non-passive wheel 리스너
React.useEffect(() => {
  const el = stripRef.current;
  if (!el) return;
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(8, Math.max(1, e.deltaY < 0 ? z * 1.15 : z / 1.15)));
  };
  el.addEventListener("wheel", onWheel, { passive: false });
  return () => el.removeEventListener("wheel", onWheel);
}, [zoomTarget]);
```

- `scrollbar-thin-themed` **외의** 임의 webkit 클래스(미정의 no-op) 는 여전히 금지 — 이 유틸만 사용.
- 이 예외는 **콘텐츠 폭이 런타임에 변하는** 경우 한정. 정적/단순 폭 스크롤은 위 기준 패턴(ScrollArea) 그대로.

**공통 규칙**

- horizontal + vertical ScrollBar 모두 컴포넌트에 내장됨 (shadcn 기본은 vertical only). ScrollBar `z-50` 으로 sticky 자식 위로 떠 가시성 확보.
- thumb 색 `bg-muted-foreground/30 hover:/50` 전역 적용됨. shadcn 기본 `bg-border` 는 라이트모드 카드 위에서 안 보이므로 강화. **임의 색 override 금지**.
- `globals.css` 의 `[data-slot="scroll-area-viewport"] > div { display: block !important; min-width: max-content; }` override 는 가로 스크롤 + sticky 자식 양립을 위해 필요 — **임의 제거 금지**.
- **sticky thead + border wrapper 조합**: `<table>` 을 감싸는 wrapper div 에 반드시 `isolate` (`isolation: isolate`) 를 추가한다. tbody `<tr>` 은 DOM 순서상 `<thead>` 보다 뒤에 오므로 격리된 stacking context 없이는 static tbody 가 sticky thead 위에 paint 됨. `isolate` 로 stacking context 를 명시하면 thead `z-10` 만으로 tbody static tr 을 완전히 덮을 수 있다 (`z-30`/`z-[60]` 등 과도한 z 값 불필요). 참고: `schedule-list-panel.tsx` grid viewMode 적용 사례.

**안티패턴 (금지)**

```tsx
// ❌ viewMode 별로 스크롤 컨테이너 분기 — 시각 일관성 깨짐
{viewMode === "card" ? <div className="overflow-y-auto">...</div>
  : viewMode === "grid" ? <ScrollArea>...</ScrollArea>
  : <div>...</div>}
// → 단일 ScrollArea 안에서 renderContent 만 분기

// ❌ 외부 wrapper 없이 ScrollArea 에 flex-1 + 큰 minWidth 자식
<ScrollArea className="flex-1 ...">
  <div style={{ minWidth: "2000px" }}>...</div>  {/* viewport height 0 으로 스크롤 안 됨 */}
</ScrollArea>
// → 가로 스크롤이 큰 케이스는 외부 wrapper + h-full w-full

// ❌ native overflow + 임의 webkit scrollbar 클래스
<div className="overflow-x-auto custom-scrollbar">

// ❌ 가로 sticky 자식에 z-50 이상 — ScrollBar 를 덮어 가림
<div className="sticky right-0 z-50">

// ❌ globals.css 의 viewport override 제거 — sticky + 가로 스크롤 양립 깨짐
```

**참고: 적용 사례**

- 기준 패턴 (vertical-only, 단일 ScrollArea): `src/components/documentation/daily-flight-log/daily-flight-log-list-panel.tsx`, `src/components/schedule/schedule-list-panel.tsx`
- 외부 wrapper + ScrollArea (탭 내 vertical): `src/components/charter-reservation/reservation-detail-panel.tsx`
- 예외 패턴 (가로 스크롤 + 가로 sticky 좌/우): `src/components/crew-schedule/crew-schedule-timeline-view.tsx`

---

## 8. 레이아웃 패턴

### 전체 레이아웃 구조

```
SidebarProvider (h-screen w-full overflow-hidden)
├── AppLNB (Sidebar)
└── SidebarInset (flex flex-col h-full overflow-hidden)
    ├── AppHeader (sticky top-0 z-30)
    └── main (flex-1 h-full overflow-hidden bg-muted/40 p-4)
        └── 페이지 콘텐츠
```

### 헤더

```tsx
<header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 print:hidden">
  <div className="flex h-full w-full items-center justify-between px-6">
```

- `z-30`으로 콘텐츠 위에 고정
- `bg-background/95`와 `backdrop-blur`로 반투명 효과 적용
- 높이: `h-16` (64px)

### 사이드바 (LNB)

```tsx
<Sidebar className="border-r border-border bg-card print:hidden">
  <SidebarHeader className="border-b border-border h-16">
  <SidebarContent className="p-4">
    <nav className="space-y-1">
```

- 배경: `bg-card`
- 구분선: `border-r border-border`
- 활성 메뉴: `bg-primary text-primary-foreground`
- 비활성 메뉴: `text-muted-foreground hover:bg-accent hover:text-accent-foreground`
- 하위 메뉴 활성: `bg-primary/10 text-primary font-semibold dark:bg-primary/40 dark:text-primary-foreground`
- 하위 메뉴 비활성: `text-muted-foreground hover:text-foreground dark:text-foreground/80`

### 서브내비게이션 (탭)

```tsx
// 탭 컨테이너
<div className="border-b border-border">
  <nav className="flex gap-1 overflow-x-auto scrollbar-thin">

// 활성 탭
"flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-primary text-primary bg-primary/10 dark:bg-primary/20 dark:text-primary-foreground whitespace-nowrap"

// 비활성 탭
"flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/40 whitespace-nowrap"
```

### 서브내비게이션 스크롤 페이드 (Scroll Fade)

탭이나 서브네비게이션이 수평 오버플로우될 때, 양쪽 끝에 페이드 마스크 그래디언트를 표시한다.

**표준 패턴**

```tsx
// 래퍼에 위치 지정 + 배경색 지정 필수 (불투명 배경)
<div className="relative border-b border-border bg-card">
  {/* 좌측 페이드 마스크 */}
  <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-card to-transparent md:hidden" />
  
  {/* 탭 컨테이너 */}
  <nav className="flex gap-1 overflow-x-auto scrollbar-thin">
    {/* 탭 아이템 */}
  </nav>
  
  {/* 우측 페이드 마스크 */}
  <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-card to-transparent md:hidden" />
</div>
```

**패턴 해설**

1. **`md:hidden` 필수** — 데스크톱은 대개 오버플로가 없으므로 페이드는 장식 잔상이 됨. 모바일만 표시.

2. **배경색 명시 필수** — 라이트 모드에서는 별 문제 없지만, 다크 모드에서 **반투명 배경 위에 같은 반투명 색을 얹으면 이중 합성**으로 색이 어긋난다. 
   - 실측: 다크 모드에서 `from-card to-transparent` 를 `bg-card/40` 배경 위에 그리면 ΔL=0.031 (밝은 띠가 선명히 보임)
   - 해결: 래퍼에 불투명 배경 색을 **명시적으로 지정** → 그래디언트도 같은 불투명 색 사용 (`color-mix` 유틸 활용)

3. **색상 정규화** — 코드베이스 기준은 `color-mix(in oklab, var(--muted) 40%, var(--background))` (예: `document-subnav.tsx`, `resource-subnav.tsx`, `setting-subnav.tsx`). 이를 표준으로 따른다.

**올바른 구현 (다크 모드 대응)**

```tsx
const NAV_BG = "color-mix(in oklab, var(--muted) 40%, var(--background))";

<div 
  className="relative border-b border-border"
  style={{ backgroundColor: NAV_BG }}
>
  <div 
    className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r md:hidden"
    style={{ backgroundImage: `linear-gradient(to right, ${NAV_BG}, transparent)` }}
  />
  <nav className="flex gap-1 overflow-x-auto scrollbar-thin">
    {/* 탭 아이템 */}
  </nav>
  <div 
    className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l md:hidden"
    style={{ backgroundImage: `linear-gradient(to left, ${NAV_BG}, transparent)` }}
  />
</div>
```

**코드 근거**
- `src/components/documentation/document-subnav.tsx` — 표준 구현
- `src/components/resource/resource-subnav.tsx` — 표준 구현
- `src/components/setting/setting-subnav.tsx` — 표준 구현

### 페이지 배경

```tsx
<main className="flex-1 h-full overflow-hidden bg-muted/40 p-4">
```

### 콘텐츠 카드 (섹션 컨테이너)

```tsx
<div className="rounded-xl border bg-card shadow-sm p-6">
```

### List-Detail 분할 (ResizablePanel)

```tsx
// 기본 70:30 분할 (예약 목록)
const [leftPanelWidth, setLeftPanelWidth] = React.useState(70);
<ResizablePanel
  leftPanelWidth={leftPanelWidth}
  onResize={setLeftPanelWidth}
  minWidth={30}
  maxWidth={70}
  leftPanel={<ListPanel />}
  rightPanel={<DetailPanel />}
/>

// 50:50 분할 (역할/권한 관리)
const [leftPanelWidth, setLeftPanelWidth] = React.useState(50);
<ResizablePanel minWidth={25} maxWidth={60} ... />
```

- 분할 핸들: `w-1 hover:w-1.5 bg-border hover:bg-primary/50 cursor-col-resize`
- 선택 없음 플레이스홀더: `flex-1 flex items-center justify-center p-8 h-full bg-muted/10`

### 리스트 패널 내부

```tsx
<div className="h-full min-h-0 flex flex-col p-4 gap-4 overflow-hidden @container bg-card/30">
  <div className="flex-none space-y-4">   // 헤더 + 필터 영역 (고정)
  <ScrollArea className="flex-1 min-h-0 pr-1"> // 스크롤 목록 영역
```

---

## 9. 상호작용 패턴

### 호버

| 패턴               | 클래스                                      |
| ------------------ | ------------------------------------------- |
| 메뉴 항목 호버     | `hover:bg-accent hover:text-accent-foreground` |
| 카드 호버          | `hover:shadow-md hover:border-primary/50`   |
| 카드 기본 호버     | `hover:border-primary/60 hover:shadow-sm`   |
| 탭 호버            | `hover:text-foreground hover:border-border hover:bg-muted/40` |

### 선택 상태

| 패턴               | 클래스                                      |
| ------------------ | ------------------------------------------- |
| 선택된 카드        | `border-primary bg-primary/5 shadow-md`     |
| 선택된 테이블 행   | `bg-primary/10`                             |
| 타임라인 바 선택   | `ring-2 ring-primary z-10`                  |
| 활성 사이드바 메뉴 | `bg-primary text-primary-foreground`        |

### 비활성 상태

```tsx
// shadcn/ui 버튼 비활성 (자동 적용)
"disabled:pointer-events-none disabled:opacity-50"
```

### 전환 애니메이션

| 클래스                    | 용도                                    |
| ------------------------- | --------------------------------------- |
| `transition-colors`       | 색상 전환 (메뉴, 탭)                    |
| `transition-all`          | 복합 속성 전환 (카드, 패널)             |
| `transition-shadow duration-150` | 그림자 전환 (카드)               |
| `transition-transform`    | 회전 전환 (ChevronRight 아코디언)       |
| `transition-opacity`      | 불투명도 전환 (그립 핸들)               |

### 타임라인 바

```tsx
// 기본
"absolute top-1/2 -translate-y-1/2 h-10 rounded-md border cursor-pointer transition-all text-xs"

// hover/active (타임라인 바에는 명시적 scale 없음 — ring 선택 패턴 사용)
"ring-2 ring-primary z-10" // 선택 시
```

### ChevronRight 아코디언

```tsx
<ChevronRight
  className={cn(
    "h-4 w-4 transition-transform",
    isExpanded ? "rotate-90" : "rotate-0"
  )}
/>
```

---

## 10. 다크 모드

### 전환 메커니즘

- `ThemeProvider` 컴포넌트가 `localStorage`에 테마를 저장하고, `document.documentElement.classList`에 `.dark` 클래스를 토글한다.
- Tailwind의 `@custom-variant dark (&:is(.dark *))` 정의를 통해 `.dark` 하위 요소에 다크 스타일이 적용된다.
- 기본 테마: `"light"` (ThemeProvider `defaultTheme` prop)

### 라이트 vs 다크 주요 변화

| 토큰             | 라이트                         | 다크                          |
| ---------------- | ------------------------------ | ----------------------------- |
| `background`     | `oklch(0.99 0.005 240)` 거의 흰색 | `oklch(0.1 0.015 240)` 매우 어두운 네이비 |
| `card`           | `oklch(1 0 0)` 순백            | `oklch(0.16 0.02 240)` 어두운 카드 |
| `sidebar`        | `oklch(0.99 0.005 240)` 밝음   | `oklch(0.08 0.015 240)` 가장 어두움 |
| `primary`        | `oklch(0.268 0.1265 270.34)` 진한 네이비 | `oklch(0.58 0.11 240)` 중간 블루 |
| `muted`          | `oklch(0.96 0.01 240)` 연한 회색 | `oklch(0.22 0.02 240)` 어두운 회색 |
| `border`         | `oklch(0.9 0.01 240)` 연한 선  | `oklch(0.25 0.02 240)` 어두운 선 |

### 다크 모드 특수 처리 클래스

| 클래스                              | 용도                             |
| ----------------------------------- | -------------------------------- |
| `dark:bg-primary/40`                | 다크 모드 서브메뉴 활성 배경     |
| `dark:text-primary-foreground`      | 다크 모드 서브메뉴 활성 텍스트   |
| `dark:text-foreground/80`           | 다크 모드 서브메뉴 비활성 텍스트 |
| `dark:hover:text-foreground`        | 다크 모드 서브메뉴 호버 텍스트   |
| `dark:bg-primary/20`                | 다크 모드 탭 활성 배경           |
| `dark:text-muted-foreground/70`     | 다크 모드 탭 비활성 텍스트       |
| `dark:hover:bg-muted/20`            | 다크 모드 탭 호버 배경           |
| `dark:bg-input/30`                  | 다크 모드 입력창 배경            |

---

## 11. 반응형

### 브레이크포인트

| 접두사 | 최소 너비 | 비고          |
| ------ | --------- | ------------- |
| `sm:`  | 640px     |               |
| `md:`  | 768px     | Tailwind 기본 브레이크포인트 |
| `lg:`  | 1024px    | 콘텐츠 모바일 판정 기준 (CONTENT_MOBILE_BREAKPOINT) |
| `xl:`  | 1280px    |               |

### Mobile-first 접근

기본 스타일을 모바일 기준으로 작성하고, 큰 화면에서 재정의한다.

```tsx
// 페이지 패딩
<main className="p-4 md:p-8">

// 그리드 레이아웃
<div className="grid gap-2 md:grid-cols-2 lg:grid-cols-7">

// 텍스트 조건부 표시
<span className="hidden sm:inline">Pax</span>
```

### Container Query 활용

`@container` 지시어를 통해 부모 컨테이너 크기에 따라 레이아웃을 변경한다.

```tsx
// 컨테이너 정의
<div className="@container">

// 컨테이너 너비에 따른 그리드 변경
<div className="grid grid-cols-1 @[500px]:grid-cols-2 @[900px]:grid-cols-3 gap-4">
```

리스트 패널에서 카드 그리드가 패널 너비에 따라 1~3열로 자동 전환된다.

**폼 그리드 프리미티브 (`FormGrid`)**: 상세 패널·설정 폼의 반응형 다열 레이아웃은 `@/components/common/form-grid` 의 `<FormGrid cols={2|3|4}>` 를 사용한다. 뷰포트 브레이크포인트(`sm:`) 대신 컨테이너 쿼리로 패널 폭에 적응하므로 분할 패널 안에서도 정확히 동작한다. `col-span-full` 자식은 항상 풀너비.

### 뷰포트 vs 컨테이너 쿼리 선택 규칙 (중요)

**문제**

실측으로 `ResizablePanel` 우측 패널·대시보드 그리드 셀·리스트 패널 **내부** 컴포넌트에서 `sm:`(640px)을 쓰면 의도와 **정반대로 동작**한다. 실제 폭이 뷰포트가 아니라 부모 컨테이너 폭으로 결정되기 때문이다.

**실측 사례**

- 승객 탭: 1920px 뷰포트 + `ResizablePanel` 우측 패널 30% ≈ **500px 실제 폭**인데, `sm:` 은 true 판정 (640px > 500px 거짓이므로 false 여야 함) → 라벨이 다 표시돼 **넘침**
- 역: 600px 뷰포트 단일 패널 (전체 폭 ~570px)에서 `sm:` 은 false 판정 → **불필요하게 라벨 숨김**

**규칙**

| 요소 위치 | 사용할 것 | 금지 | 사유 |
|---------|---------|------|------|
| **페이지 레벨** (메인, 헤더, 단일 열 카드) | `sm:/md:/lg:` 뷰포트 브레이크포인트 | `@[Xpx]` 컨테이너 | 뷰포트 기준 확정, 부모 제약 없음 |
| **우측 패널** (ResizablePanel 30~40%) | **`@[500px]/@[720px]/@[960px]`** 컨테이너 쿼리 | `sm:/md:` | 뷰포트와 무관하게 패널 폭에 반응 |
| **리스트 패널** (카드 그리드) | **`@[500px]:grid-cols-2/@[900px]:grid-cols-3`** | `sm:grid-cols-2` | 패널 오버플로 20~30% 가능, 폭 동적 |
| **폼 그리드 (`FormGrid` 프리미티브) | **반드시 `<FormGrid cols={2\|3\|4}>` 사용** | 직접 `@[Xpx]` 작성 | 표준화된 breakpoint 묶음 제공 |

**뷰포트 브레이크포인트 기준 (콘텐츠 모바일 판정)**

`useIsMobileView` hook = **1024px** (`src/hooks/use-mobile.tsx:3` 의 `CONTENT_MOBILE_BREAKPOINT`). 콘텐츠가 모바일에서 한 열·데스크톱에서 두 열로 바뀌어야 한다면:

```tsx
// ✅ CSS 로 표현할 때
<div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
  {/* lg: = 1024px 이상 → grid-cols-2 */}
</div>

// ✅ 근접한 뷰포트 breakpoint 사용 불가 (640px 은 1024px 와 다름)
// ❌ <div className="sm:grid-cols-2"> // sm: = 640px, 384px 차이 → 모바일 크기에서도 활성화될 수 있음
```

**기존 코드베이스 패턴**

| 파일 | 브레이크포인트 | 용도 |
|-----|--------------|------|
| `src/components/common/form-grid.tsx:35-47` | `@[480px]/@[720px]/@[960px]` | 폼 그리드 (표준) |
| 13+ documentation 리스트 패널 | `@[500px]:grid-cols-2` | 카드 그리드 |
| `src/components/reservation/reservation-list-panel.tsx:147` | `@container` | 우측 패널 대응 |
| `src/components/(main)/layout.tsx` | `p-4 md:p-8` | 페이지 레벨 패딩 (뷰포트) |
| `src/components/app-header.tsx` | `hidden sm:inline` | 헤더 도구 모음 (뷰포트 전폭) |

**금지 패턴**

```tsx
// ❌ ResizablePanel 우측 패널에 sm: 사용
<div className="sm:grid-cols-2">
  {/* 500px 패널에서도 true → 넘침 */}
</div>

// ✅ 올바른 사용
<div className="grid grid-cols-1 @[500px]:grid-cols-2">
  {/* 500px 기준 명확 */}
</div>
```

---

## 12. 아이콘

### 라이브러리

Lucide React (v0.554) 단일 사용.

```tsx
import { LayoutDashboard, Calendar, Users, ... } from "lucide-react";
```

### 크기 체계

| 클래스               | 픽셀  | 용도                                     |
| -------------------- | ----- | ---------------------------------------- |
| `h-3 w-3`            | 12px  | 인라인 작은 아이콘, 화살표               |
| `h-3.5 w-3.5`        | 14px  | 필터 아이콘, 배지 내 아이콘              |
| `h-4 w-4`            | 16px  | 기본 크기 (서브메뉴, 버튼 내)            |
| `h-5 w-5`            | 20px  | 사이드바 메인 메뉴 아이콘, 헤더 버튼     |
| `h-6 w-6`            | 24px  | ConfirmDialog 아이콘                     |
| `h-12 w-12`          | 48px  | 빈 상태 표시 아이콘                      |

### 색상 패턴

```tsx
// 기본 (텍스트 색 상속)
<Calendar className="h-4 w-4" />

// muted 색상 (보조)
<Clock className="h-4 w-4 text-muted-foreground" />

// primary 색상 (강조)
<BringToFront className="w-5 h-5 text-primary-foreground" />

// 불투명도 적용
<FileText className="h-12 w-12 mx-auto mb-3 opacity-20" />
```

---

| 항목             | 내용                       |
| ---------------- | -------------------------- |
| 최종 검토일      | 2026-04-17                 |
| 다음 검토 예정일 | 디자인 시안 확보 시         |
| 담당자           | junghoon                   |
| 승인 상태        | 작성 완료                  |
