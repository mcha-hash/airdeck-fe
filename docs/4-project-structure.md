# AirDeck 프로젝트 구조 설계 원칙

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 2.1.0      |
| 작성일      | 2026-04-16 |
| 최종 수정일 | 2026-08-13 |
| 작성자      | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [스타일 가이드](./9-style-guide.md)
- [도메인 관계 가이드](./10-domain-relations.md) — 상세 폼 구현 시 엔티티 관계·상태 전환·UX 체크포인트 참조

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용                                                                                   |
| ----- | ---------- | -------- | ------------------------------------------------------------------------------------------- |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성                                                                                   |
| 1.1.0 | 2026-04-21 | junghoon | 토스트 알림(Sonner) 컨벤션 섹션 12 추가                                                     |
| 1.2.0 | 2026-04-21 | junghoon | 상태 배지(`lib/status.ts` + `StatusBadge`) 컨벤션 섹션 13 추가, 4.4 공통 컴포넌트 목록 갱신 |
| 1.3.0 | 2026-04-21 | junghoon | 확장 UI 컴포넌트(`ui/custom/`) 재사용 원칙 섹션 4.5 추가                                    |
| 1.3.1 | 2026-04-21 | junghoon | 13.2 도메인별 상수 표에 `CREW_STATUS` · `COMPANY_STATUS` 추가                               |
| 1.4.0 | 2026-04-21 | junghoon | 13.2 status 상수 키 전부 UPPERCASE 로 통일, `getStatusConfig` 내부 `.toUpperCase()` 정규화    |
| 1.5.0 | 2026-04-21 | junghoon | §5.4 스토어 패턴 및 §7.2 타입 배치 예시를 FE TS 도메인 네이밍(OperationSchedule/ReservationContract/AircraftInfo)으로 정렬, §13.2 상태값 상수 예시 UPPERCASE 통일 |
| 1.6.0 | 2026-04-27 | junghoon | §10 파일 네이밍에 E2E (`.spec.ts`, `e2e/<카테고리>/`) 추가, §2.2 에 e2e/ 루트 디렉토리 메모 추가, §14 테스트 절 신설 (Jest 단위 + Playwright E2E 통합) |
| 1.7.0 | 2026-05-15 | junghoon | §4.4 에 `SearchableCombobox` + 도메인 콤보박스 래퍼 5종(`common/domain-comboboxes.tsx`) 등록. 마스터 PK 참조 필드의 shadcn `Select` hydration sync 회귀 방지 목적 |
| 1.7.0 | 2026-04-28 | junghoon | §15 i18n 한영 변환 컨벤션 추가 |
| 1.8.0 | 2026-05-13 | junghoon | §16 데이터 hydration·표시 검증 컨벤션 추가 (spread overlay 분기 매핑, 필드-레벨 전수 검증) |
| 1.9.0 | 2026-05-13 | junghoon | §16.5 readOnly prop 패턴 가이드 추가 (schedule 탭 재사용 시 편집 전용 누수 점검: hook enabled, 폼 컨트롤 disabled, 자동 보정 로직 분기) |
| 1.10.0 | 2026-05-18 | junghoon | §13.2 도메인 옵션(B부류) 통합 — 컴포넌트 내부에 분산되어 있던 9종(`COMPANY_CATEGORY` / `AIRCRAFT_TYPE` / `PASSENGER_GENDER` / `PASSENGER_INTERNAL_EXTERNAL` / `PASSENGER_ID_TYPE` / `CREW_ROLE` / `RISK_LEVEL` / `MILITARY_PERMIT_STATUS` / `OPS_CLEARANCE_STATUS`)을 `src/lib/status.ts` 로 일원화 + `statusLabel(t, label)` 헬퍼 신설. `StatusConfig.label` 타입을 `string | LangMap` 으로 정정 (다국어 대응) |
| 2.0.0 | 2026-07-07 | junghoon | 기술 스택 현행화 (React Query 5, @react-pdf/renderer 4.5, next-themes 0.4, Zod 4.3, Recharts 3.8, Three.js 0.184), 라우트 트리 전수 갱신 (11개 문서, 10개 리소스, 5개 설정, 신규 fleet-schedule/event-logs/transaction-logs), 공통 컴포넌트 20+종 추가 (pdf-preview-dialog, form-grid, paginated-*, photo-*, etc.), 스토어 17개 일원화, 모바일 반응형 시스템 §4.7 신설, 데이터 레이어 API 연동 완료 반영, 환경 변수 NEXT_PUBLIC_APP_VERSION/BUILD_TIME 추가, CREW_ROLE C/F/DISP 정정 (PIC/SIC/MECHANIC 폐기), 인증 HttpOnly 쿠키 명시 |
| 2.1.0 | 2026-08-13 | junghoon | §4.3.1 파일 분할 기준 신설 (500줄 초과 시 분리 대상·이동처, 선제 분할 금지). `src/data/` mock 잔재 정정 — §2.1 트리 / §2.2 표 / §9 경로 별칭 예시 / §10 네이밍 표 / §11 체크리스트 / §15.3 i18n 제외 표에서 제거, §10 서비스 파일 네이밍을 실제(`schedule.ts`)에 맞게 `-service` 접미사에서 도메인명으로 정정 |

---

## 1. 기술 스택

| 분류          | 기술                               | 비고                            |
| ------------- | ---------------------------------- | ------------------------------- |
| 프레임워크    | Vite 7 + React Router 7 (SPA)      | React 19, React Compiler 활성화 |
| 언어          | TypeScript (Strict mode)           |                                 |
| 스타일링      | Tailwind CSS v4                    | PostCSS, OKLCH 색상 체계        |
| UI 라이브러리 | shadcn/ui (New York)               | Radix UI 기반                   |
| 상태 관리     | Zustand 5 (클라이언트) + React Query 5 (서버) | @tanstack/react-query 5.99     |
| 아이콘        | Lucide React 0.554                 |                                 |
| 폰트          | Pretendard Variable                | 가변 폰트, weight 45~920        |
| 지도          | Mapbox GL 3.19                     | 헬기장 위치 표시                |
| 날짜 처리     | date-fns 4.1                       |                                 |
| 알림          | Sonner 2.0                         | 토스트 알림                     |
| PDF           | @react-pdf/renderer 4.5 + react-pdf 10.4 | 문서 표준 렌더링, 이미지 뷰어 |
| 검증          | Zod 4.3                            | 런타임 스키마 검증              |
| 차트          | Recharts 3.8                       | 시각화                          |
| 3D            | Three.js 0.184                     | 3D 렌더링 (선택)                |
| 테마          | next-themes 0.4                    | 라이트/다크 모드                |
| 린트          | ESLint 9                           | React Compiler 플러그인 포함    |
| 데이터 소스   | REST API + React Query 5           | 40+ 서비스 레이어 운영          |

---

## 2. 디렉토리 구조

### 2.1 전체 구조

```
src/
├── app/                    # 페이지·레이아웃 (라우트 등록은 src/router.tsx)
├── assets/                 # 정적 자산 (폰트, 이미지)
├── components/             # React 컴포넌트
├── hooks/                  # 커스텀 훅
├── lib/                    # 유틸리티 함수
├── services/               # API 서비스 레이어 (API 연동 시 생성)
├── store/                  # Zustand 스토어
└── types/                  # TypeScript 타입 정의
```

### 2.2 각 디렉토리 역할

| 디렉토리      | 역할                            | 규칙                                       |
| ------------- | ------------------------------- | ------------------------------------------ |
| `app/`        | 라우팅, 레이아웃, 페이지 진입점 | 비즈니스 로직 최소화, 컴포넌트 조합만 담당 |
| `components/` | UI 컴포넌트                     | 기능별 하위 폴더로 분류                    |
| `hooks/`      | 커스텀 React 훅                 | `use-*.ts(x)` 네이밍                       |
| `lib/`        | 프레임워크 무관 유틸리티        | React 의존 없는 순수 함수                  |
| `services/`   | API 호출 레이어                 | 모든 데이터 통신은 이 레이어를 통해 수행   |
| `store/`      | Zustand 전역 상태               | 기능별 스토어 분리                         |
| `types/`      | 공유 TypeScript 타입            | 여러 모듈에서 공유하는 타입만 배치         |
| `assets/`     | 폰트, 이미지 등 정적 자산       | `fonts/`, `images/` 하위 폴더로 분류       |

> 별도 루트 디렉토리: `e2e/` — Playwright E2E 테스트 (카테고리별 폴더 + gitignored 산출물). 실행/리포트 규칙은 §14 참조.

---

## 3. 라우팅 구조

### 3.1 라우트 그룹

```
src/app/
├── layout.tsx                  # 루트 레이아웃 (폰트, 테마, 전역 Provider)
├── page.tsx                    # / (루트 → 대시보드 리다이렉트)
├── globals.css                 # 전역 스타일 (OKLCH 색상 변수, 커스텀 유틸리티)
│
├── (auth)/                     # 인증 라우트 그룹 (LNB 없음)
│   └── login/page.tsx          # /login
│
└── (main)/                     # 메인 라우트 그룹 (Header + LNB + Content)
    ├── layout.tsx              # 메인 레이아웃 (SidebarProvider, Header, LNB)
    ├── dashboard/page.tsx      # 대시보드
    ├── charter-reservation/page.tsx
    ├── schedule/page.tsx       # 운항 스케줄 (OFP 탭 포함)
    ├── fleet-schedule/page.tsx # 기단 스케줄
    ├── crew-schedule/page.tsx  # 승무원 스케줄
    ├── documentation/          # 서브 레이아웃 보유
    │   ├── layout.tsx
    │   ├── daily-flight-log/page.tsx
    │   ├── operational-fpl/page.tsx
    │   ├── wb/page.tsx
    │   ├── briefing/page.tsx
    │   ├── logbook/page.tsx
    │   ├── passenger-manifest/page.tsx
    │   ├── takeoff-landing-permit/page.tsx
    │   ├── flight-experience-certificate/page.tsx
    │   ├── flight-career-certificate/page.tsx
    │   ├── flight-experience-retention/page.tsx
    │   ├── airworthiness-certificate/page.tsx
    │   └── management/page.tsx
    ├── resource/               # 서브 레이아웃 보유
    │   ├── layout.tsx
    │   ├── clients/page.tsx
    │   ├── crew/page.tsx
    │   ├── fleet/page.tsx
    │   ├── heliports/page.tsx
    │   ├── waypoints/page.tsx
    │   ├── military-permits/page.tsx
    │   ├── ops-clearances/page.tsx
    │   ├── passengers/page.tsx
    │   ├── vip-types/page.tsx
    │   └── fuel-defaults/page.tsx
    ├── event-logs/page.tsx     # 이벤트 로그
    ├── transaction-logs/page.tsx # 트랜잭션 로그
    ├── setting/                # 서브 레이아웃 보유
    │   ├── layout.tsx
    │   ├── users/page.tsx
    │   ├── roles/page.tsx
    │   ├── system/page.tsx
    │   ├── user-settings/page.tsx
    │   └── sessions/page.tsx
    └── dev/                    # 개발용 페이지 (LNB 미노출)
        └── toast-test/page.tsx
```

### 3.2 라우트 그룹 설계 원칙

| 원칙          | 설명                                                                                |
| ------------- | ----------------------------------------------------------------------------------- |
| 괄호 그룹     | `(auth)`, `(main)` — URL에 영향 없이 레이아웃 분리                                  |
| 서브 레이아웃 | 서브탭이 있는 모듈(`documentation`, `resource`, `setting`)은 자체 `layout.tsx` 보유 |
| page.tsx 역할 | 컴포넌트 조합만 담당, 비즈니스 로직은 컴포넌트로 위임                               |

---

## 4. 컴포넌트 구조

### 4.1 분류 체계

```
src/components/
├── ui/                         # shadcn/ui 기본 컴포넌트 (수정 지양)
│   └── custom/                 # shadcn/ui 확장 컴포넌트
├── common/                     # 여러 모듈에서 공유하는 공통 컴포넌트
├── layout/                     # 레이아웃 컴포넌트 (Header, LNB, Theme)
├── login/                      # 로그인 관련 컴포넌트
│
├── charter-reservation/        # 전세 예약 모듈
├── schedule/                   # 운항 스케줄 모듈
├── crew-schedule/              # 승무원 스케줄 모듈
├── documentation/              # 문서 관리 모듈
│   └── daily-flight-log/       # 일일 운항 일지 서브 모듈
├── resource/                   # 리소스 관리 모듈
│   ├── fleet/
│   ├── crew/
│   ├── clients/
│   ├── heliports/
│   └── passengers/
├── setting/                    # 설정 모듈
│   ├── users/
│   ├── roles/
│   └── system/
└── dashboard/                  # 대시보드 모듈
```

### 4.2 컴포넌트 분류 규칙

| 분류              | 위치                    | 설명                                           |
| ----------------- | ----------------------- | ---------------------------------------------- |
| shadcn/ui 원본    | `components/ui/`        | CLI로 설치한 원본 컴포넌트. 직접 수정 지양     |
| shadcn/ui 확장    | `components/ui/custom/` | shadcn/ui를 조합하거나 확장한 컴포넌트         |
| 공통 컴포넌트     | `components/common/`    | 2개 이상 모듈에서 재사용하는 비즈니스 컴포넌트 |
| 레이아웃 컴포넌트 | `components/layout/`    | Header, LNB, Theme 등 전역 레이아웃            |
| 기능 컴포넌트     | `components/<feature>/` | 특정 도메인 모듈에 속하는 컴포넌트             |

### 4.3 기능 모듈 컴포넌트 패턴

모든 CRUD 페이지는 **List-Detail 패널 패턴**을 따르며, 아래 파일 구성을 기본으로 한다.

```
components/<feature>/
├── <feature>-card.tsx              # 카드 뷰 아이템
├── <feature>-list-panel.tsx        # 좌측 목록 패널 (필터 + 목록)
├── <feature>-detail-panel.tsx      # 우측 상세/폼 패널
├── <feature>-filters.tsx           # 필터 컴포넌트 (DynamicFilters 활용)
└── <feature>-timeline-view.tsx     # 타임라인 뷰 (해당 모듈만)
```

**현재 적용 현황**:

| 모듈                            | card | list-panel | detail-panel | filters | timeline |
| ------------------------------- | ---- | ---------- | ------------ | ------- | -------- |
| charter-reservation             | O    | O          | O            | O       | -        |
| schedule                        | O    | O          | O            | O       | O        |
| crew-schedule                   | O    | O          | O            | O       | O        |
| daily-flight-log                | O    | O          | O            | O       | -        |
| resource/fleet                  | O    | O          | O            | O       | -        |
| resource/crew                   | O    | O          | O            | O       | -        |
| resource/clients                | O    | O          | O            | O       | -        |
| resource/heliports              | O    | O          | O            | O       | -        |
| resource/passengers             | O    | O          | O            | O       | -        |
| resource/waypoints              | O    | O          | O            | O       | -        |
| resource/military-permits       | O    | O          | O            | O       | -        |
| resource/ops-clearances         | O    | O          | O            | O       | -        |
| resource/vip-types              | O    | O          | O            | O       | -        |
| resource/fuel-defaults          | -    | O          | O            | -       | -        |
| setting/users                   | O    | O          | O            | O       | -        |
| setting/roles                   | O    | O          | O            | -       | -        |
| setting/user-settings           | -    | -          | O            | -       | -        |
| setting/sessions                | O    | O          | O            | -       | -        |
| event-logs                      | O    | O          | O            | O       | -        |
| transaction-logs                | O    | O          | O            | O       | -        |

#### 4.3.1 파일 분할 기준

한 파일이 **500줄**을 넘으면 아래 순서로 분리한다. 기존 파일의 선제 분할은 하지 않으며,
**그 파일을 수정할 일이 생겼을 때 함께 적용**한다 (외과적 수정 원칙).

| 분리 대상         | 옮길 곳                                              |
| ----------------- | ---------------------------------------------------- |
| 탭 콘텐츠         | `<feature>-<tab>-tab.tsx`                            |
| 리스트 행/셀 렌더 | `<feature>-row.tsx` / `<feature>-cell.tsx`           |
| 파생 계산·변환    | `lib/<domain>.ts` (React 의존 없는 순수 함수)        |
| 다이얼로그        | `<feature>-<action>-dialog.tsx`                      |

**분리하지 않는 것**: 단일 폼의 필드 나열, 한 번만 쓰는 작은 헬퍼.
파일 수를 늘리는 것 자체가 목적이 아니다.

### 4.4 공통 컴포넌트 목록

| 컴포넌트           | 파일                                    | 용도                                                                                       |
| ------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------ |
| DynamicFilters     | `common/dynamic-filters.tsx`            | 필터 UI 통합 컴포넌트 (text, select, date-range)                                           |
| PageHeader         | `common/page-header.tsx`                | 페이지 상단 헤더 (제목 + 액션 버튼)                                                        |
| StatusBadge        | `common/status-badge.tsx`               | 도메인 상태 배지 — `config` prop 으로 `@/lib/status` 상수 주입. 자세한 내용은 섹션 13 참조 |
| ConfirmDialog      | `common/confirm-dialog.tsx`             | 확인/취소 다이얼로그                                                                       |
| PromptDialog       | `common/prompt-dialog.tsx`              | 텍스트 입력 다이얼로그                                                                     |
| DataTable          | `common/data-table.tsx`                 | 데이터 테이블 (Grid 뷰)                                                                    |
| PaginatedList      | `common/paginated-list.tsx`             | 페이지네이션 목록 (리스트 항목 + 페이지네이션)                                             |
| PaginatedDataTable | `common/paginated-data-table.tsx`       | 페이지네이션 데이터 테이블                                                                 |
| SearchableCombobox | `common/searchable-combobox.tsx`        | 범용 검색 가능 콤보박스 — 마스터 PK 참조의 기반. 일반 마스터는 아래 도메인 래퍼 우선 사용  |
| 도메인 콤보박스 5종 | `common/domain-comboboxes.tsx`         | `CompanyCombobox`/`HeliportCombobox`/`AircraftCombobox`/`CrewCombobox`/`PassengerCombobox` — 마스터 PK 참조 필드 한 줄 구현. 내부에 `useXxxList` + `SearchableCombobox` 캡슐화. shadcn `Select` 의 hydration sync 이슈 회피 목적. 상세 §9-style-guide §7 참조 |
| PdfPreviewDialog    | `common/pdf-preview-dialog.tsx`         | PDF 미리보기 표준 컴포넌트 — `@react-pdf/renderer` Blob 생성기 + react-pdf 뷰어 통합. 모든 문서 타입에서 의무 사용 |
| FormGrid           | `common/form-grid.tsx`                  | 모바일 반응형 폼 그리드 — 자동 1단 / 데스크톱 2단 레이아웃                                 |
| PhotoUploader      | `common/photo-uploader.tsx`             | 사진 업로드 (드래그&드롭, 파일 선택)                                                       |
| PhotoAvatar        | `common/photo-avatar.tsx`               | 프로필 사진 아바타                                                                         |
| PhotoLightbox      | `common/photo-lightbox.tsx`             | 사진 라이트박스 뷰어                                                                       |
| ExpiryCell         | `common/expiry-cell.tsx`                | 만료일 셀 렌더 (회차 남은 날짜 표시)                                                       |
| DualUnit           | `common/dual-unit.tsx`                  | 이중 단위 표시 (예: 거리를 nm과 km으로 동시 표시)                                          |
| NationalityFlag    | `common/nationality-flag.tsx`           | 국적 플래그 아이콘                                                                         |
| RequirePermission  | `common/require-permission.tsx`         | 권한 기반 조건부 렌더 (권한 없으면 숨김)                                                   |
| WeekdayFlightTimeChart | `common/weekday-flight-time-chart.tsx` | 평일별 비행시간 차트                                                                       |
| WeekdayFlightTimeChartLazy | `common/weekday-flight-time-chart-lazy.tsx` | 비행시간 차트 Lazy 로딩 버전                                                          |
| WhatsNewDialog     | `common/whats-new-dialog.tsx`           | "What's New" 정보 다이얼로그                                                               |
| TimelinePrimitives | `common/timeline-primitives.tsx`        | 타임라인/간트 차트 기초 요소                                                               |
| BrandMark          | `common/brand-mark.tsx`                 | 로고 마크                                                                                  |
| SkeletonCard       | `common/skeleton-card.tsx`              | 카드 로딩 스켈레톤                                                                         |
| SkeletonTable      | `common/skeleton-table.tsx`             | 테이블 로딩 스켈레톤                                                                       |
| PageSkeleton       | `common/page-skeleton.tsx`              | 페이지 전체 로딩 스켈레톤                                                                  |
| PersistentToastBadge | `common/persistent-toast-badge.tsx`   | 영구 토스트 배지 (섹션 12 참조)                                                            |

### 4.5 확장 UI 컴포넌트 (`ui/custom/`)

날짜·시간 입력, 확장된 카드 등 shadcn/ui 기본 컴포넌트를 조합·확장한 변형은 모두 `src/components/ui/custom/` 아래에 모여 있다. **도메인 컴포넌트에서 `<Input type="date">`/`<Input type="time">` 같은 네이티브 입력을 직접 사용하지 말고, 아래 목록의 확장 컴포넌트를 우선 재사용**한다 (UI/키보드 동작 일관성 확보).

| 컴포넌트               | 파일                                    | 용도                                                                               | Props 핵심                                       |
| ---------------------- | --------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------ |
| `DatePickerHybrid`     | `ui/custom/date-picker-hybrid.tsx`      | Calendar + 년/월 Select + 수기 입력 혼합형 날짜 피커 (프로젝트 **기본 날짜 입력**) | `value: "YYYY-MM-DD"`, `onChange`, `placeholder` |
| `DatePickerWithSelect` | `ui/custom/date-picker-with-select.tsx` | `CalendarWithSelects` 기반 Popover 날짜 피커 (수기 입력 미지원)                    | `value: "YYYY-MM-DD"`, `onChange`                |
| `CalendarWithSelects`  | `ui/custom/calendar-with-selects.tsx`   | DayPicker + 년/월 Select 조합 캘린더. 위 두 DatePicker의 내부 캘린더로 사용        | `mode`, `selected`, `onSelect`                   |
| `TimePickerHybrid`     | `ui/custom/time-picker-hybrid.tsx`      | Popover 내 시/분 Select 조합 시간 피커                                             | `value: "HH:mm"`, `onChange`                     |
| `Card` (customized)    | `ui/custom/card-customized.tsx`         | hover 테두리·그림자 효과가 더해진 `Card` 변형 (리스트 카드용)                      | shadcn `Card` 호환 props                         |

### 4.6 UI 재사용 원칙

1. **날짜 입력**은 `DatePickerHybrid` 를 표준으로 사용. `<Input type="date">` 신규 도입 금지 (iOS/크롬 렌더 불일치).
2. **시간 입력**은 `TimePickerHybrid` 를 표준으로 사용. `<Input type="time">` 신규 도입 금지.
3. **카드형 리스트 아이템**은 `ui/custom/card-customized.tsx` 의 `Card` 를 우선 사용. 기본 `ui/card.tsx` 는 설명/정보용으로만.
4. 유사 UI가 필요하면 먼저 `ui/custom/` 을 탐색 → 신규 추가 전에 기존 확장으로 충족되는지 확인.
5. 신규 확장이 필요한 경우 `ui/custom/` 에 추가하고, 이 섹션 표에 한 줄 등록.

### 4.7 모바일 반응형 시스템

**개요**: Phase 0 ~ 4 진행 중. 모바일(`<768px`)에서 세부 페이지의 핵심 조회 기능을 지원한다.

**핵심 도구**:

| 도구                | 파일                        | 용도                                                                  |
| ------------------- | --------------------------- | --------------------------------------------------------------------- |
| `useIsMobileView`   | `src/hooks/use-mobile.tsx`  | 모바일 판정 훅 (`viewport < 768px`)                                   |
| `FormGrid`          | `common/form-grid.tsx`      | 반응형 폼 그리드 (자동 1단 모바일 / 2단 데스크톱)                     |
| `ResizablePanel`    | shadcn/ui                   | 좌우 분할 패널 (데스크톱 고정 비율, 모바일 접기 opt-in)              |

**적용 원칙**:

1. **List-Detail 분할 패널 페이지** (`Schedule`, `Crew Schedule`, 등)는 모바일에서 리스트만 표시. 상세 보기는 `ResizablePanel mobileShow` prop으로 opt-in 토글.
2. **폼 필드**는 `FormGrid` 로 감싸기. 자동으로 모바일 1단, 데스크톱 2단 레이아웃.
3. **스타일 조건**은 Tailwind `md:` breakpoint (768px) 기준. 기본값(모바일) → `md:` (데스크톱) 순서.
4. **데스크톱 기능은 불변**. 모바일 조회 기능만 제거하되, 핵심 서비스 로직 변경 금지.

**현황**: 16개 세부 페이지 단일 패널 적용 완료 (2026-06-30 기준).

---

## 5. 상태 관리

### 5.1 원칙

| 원칙               | 설명                                                |
| ------------------ | --------------------------------------------------- |
| Zustand 우선       | 전역 상태는 Zustand 스토어로 관리                   |
| Context API 지양   | 복잡한 상태에 Context API 사용 금지 (리렌더링 이슈) |
| 기능별 분리        | 각 기능 도메인마다 독립적인 스토어 생성             |
| 컴포넌트 로컬 상태 | 해당 컴포넌트에서만 쓰는 상태는 `useState` 사용     |

### 5.2 현재 스토어

| 스토어                              | 파일                                          | 역할                                                                       |
| ----------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| useBriefingStore                    | `store/use-briefing-store.ts`                 | 브리핑 시트 작성·편집 draft                                                |
| useDailyFlightLogStore              | `store/use-daily-flight-log-store.ts`         | 일일 운항 일지 CRUD 상태                                                   |
| useDocumentationStore               | `store/use-documentation-store.ts`            | Documentation 우측 패널 상태                                               |
| useFlightplanDraftStore             | `store/use-flightplan-draft-store.ts`         | FPL form 화면단 draft (scheduleId 별 격리, persist 미사용 — 세션 내 휘발) |
| useFplStore                         | `store/use-fpl-store.ts`                      | FPL 양식 상태                                                              |
| usePersistentToastStore             | `store/use-persistent-toast-store.ts`         | 영구 토스트 알림 상태                                                      |
| useWbStore                          | `store/use-wb-store.ts`                       | Weight & Balance 양식 상태                                                 |
| useTakeoffLandingPermitStore        | `store/use-takeoff-landing-permit-store.ts`   | 이착륙 허가 양식 상태                                                       |
| useFlightExperienceCertificateStore | `store/use-flight-experience-certificate-store.ts` | 비행 경험 증명 양식 상태                                                  |
| useFlightCareerCertificateStore     | `store/use-flight-career-certificate-store.ts` | 비행 경력 증명 양식 상태                                                   |
| useFlightExperienceRetentionStore   | `store/use-flight-experience-retention-store.ts` | 비행 경험 보유 양식 상태                                                   |
| useLogbookStore                     | `store/use-logbook-store.ts`                  | 로그북 상태                                                                 |
| usePassengerManifestStore           | `store/use-passenger-manifest-store.ts`       | 탑승객 명단 상태                                                            |
| useDashboardDateStore               | `store/use-dashboard-date-store.ts`           | 대시보드 날짜 필터 상태                                                     |
| useAirworthinessStore               | `store/use-airworthiness-store.ts`            | 감항증명 양식 상태                                                          |
| useToastHistoryStore                | `store/use-toast-history-store.ts`            | 토스트 히스토리 추적                                                        |
| useWhatsNewStore                    | `store/use-whats-new-store.ts`                | What's New 상태 (빌드 타임 추적)                                           |
| useManagementStore                  | `store/use-management-store.ts`               | 문서 관리 상태                                                              |

### 5.3 스토어 네이밍 규칙

```
파일명: use-<feature>-store.ts
훅 이름: use<Feature>Store

예시:
  파일: use-schedule-store.ts
  훅:  useScheduleStore
```

### 5.4 스토어 작성 패턴

```typescript
import { create } from "zustand";

interface ScheduleStore {
  items: OperationSchedule[];
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  // ...
}

export const useScheduleStore = create<ScheduleStore>((set) => ({
  items: [],
  selectedId: null,
  setSelectedId: (id) => set({ selectedId: id }),
}));
```

---

## 6. 데이터 레이어

### 6.1 현재 구조 (API 연동 완료)

```
src/
├── lib/api/
│   ├── client.ts               # API 클라이언트 (베이스 URL, 인증, 에러 처리)
│   ├── types.ts                # API 공용 타입
│   └── photo.ts                # 사진 업로드 특화
│
├── services/                   # 40+ API 서비스 레이어
│   ├── auth.ts
│   ├── schedule.ts
│   ├── ofp.ts
│   ├── crew.ts
│   ├── aircraft.ts
│   ├── passenger.ts
│   ├── heliport.ts
│   ├── waypoint.ts
│   ├── vip-type.ts
│   ├── military-permit.ts
│   ├── ops-clearance.ts
│   ├── route-segment-default.ts
│   ├── daily-flight-log.ts
│   ├── documents.ts
│   ├── file-metadata.ts
│   ├── weather.ts
│   ├── event-logs.ts
│   ├── transaction-logs.ts
│   ├── user-settings.ts
│   ├── admin-sessions.ts
│   ├── role.ts
│   └── ... (총 30+)
│
└── types/
    └── api.ts                  # swagger 자동 생성 (npm run gen:api)
```

- 모든 API 호출은 `src/services/` 를 경유
- React Query 5 로 캐싱 및 동기화
- Mock 데이터는 제거됨 (이전 `src/data/`)

### 6.2 API 클라이언트 구조

`src/lib/api/client.ts` 의 `apiClient` 인스턴스:

```typescript
- 베이스 URL: `getBaseUrl()` (`src/lib/api/base-url.ts`) — NEXT_PUBLIC_API_BASE_URL 우선, 미설정 시 window.location.origin
- 인증: HttpOnly 쿠키 자동 포함 (FE 코드 접근 불가)
- 에러 처리: HTTP 실패 시 toast.error 자동 호출 (토스트 중복 호출 금지)
- Timeout: 30초
```

### 6.3 서비스 레이어 원칙

| 원칙                    | 설명                                        |
| ----------------------- | ------------------------------------------- |
| 중앙 집중               | 모든 API 호출은 `services/` 를 통해 수행    |
| 컴포넌트 직접 호출 금지 | 컴포넌트에서 `fetch`/`axios` 직접 사용 금지 |
| 타입 안전성             | 요청/응답에 TypeScript 타입 적용            |
| 에러 처리               | 서비스 레이어에서 공통 에러 처리            |

---

## 7. 타입 정의

### 7.1 현재 구조

```
src/types/
├── api.ts                      # swagger 자동 생성 (npm run gen:api, 직접 편집 금지)
└── (도메인별 타입은 상황에 따라 필요시 생성)
```

**중요**: `src/types/api.ts` 는 **백엔드 Swagger로부터 자동 생성**되는 파일이다. 직접 편집 금지.

### 7.2 타입 배치 원칙

| 범위               | 위치                              | 예시                               |
| ------------------ | --------------------------------- | ---------------------------------- |
| API 응답 타입      | `types/api.ts` (자동 생성)        | `OperationSchedule`, `ReservationContract` |
| 도메인 보조 타입   | 서비스 파일 내부 또는 같은 폴더   | API 변환 로직 내부                 |
| 특정 컴포넌트 전용 | 컴포넌트 파일 내부 또는 같은 폴더 | Props 타입 등                      |

**타입 동기화 절차**:

1. BE 개발자가 Swagger 업데이트
2. FE 개발자가 `npm run gen:api` 실행
3. `src/types/api.ts` 자동 갱신
4. 타입 오류 반영 및 테스트

---

## 8. 정적 자산

```
src/assets/
├── fonts/
│   └── PretendardVariable.woff2    # 메인 폰트
├── images/
│   ├── backgrounds/
│   ├── logos/
│   └── placeholders/
├── icons/
└── animations/

public/                             # Next.js 정적 파일 서빙
├── file.svg
├── globe.svg
├── next.svg
├── vercel.svg
└── window.svg
```

| 디렉토리      | 용도                              | 접근 방식                     |
| ------------- | --------------------------------- | ----------------------------- |
| `src/assets/` | 빌드 시 번들링되는 자산           | `import`로 참조               |
| `public/`     | 빌드 없이 직접 서빙되는 정적 파일 | URL 경로로 접근 (`/file.svg`) |

---

## 9. 설정 파일

| 파일                                   | 역할                                            |
| -------------------------------------- | ----------------------------------------------- |
| `vite.config.ts`                       | Vite 설정 (React Compiler, env 주입, dev 프록시) |
| `index.html` / `src/main.tsx` / `src/router.tsx` | HTML 진입점 / React 진입점 / 라우트 정의 |
| `deploy/nginx.conf.template`           | 운영 이미지 nginx 설정 (정적 SPA 서빙, :3000)   |
| `tsconfig.json`                        | TypeScript 컴파일 설정 (Strict mode, 경로 별칭) |
| `postcss.config.mjs`                   | PostCSS 설정 (Tailwind CSS v4)                  |
| `eslint.config.mjs`                    | ESLint 설정 (React Compiler 플러그인)           |
| `components.json`                      | shadcn/ui CLI 설정 (스타일, 경로 매핑)          |
| `.env` / `.env.local` / `.env.example` | 환경 변수 (아래 9.1 참조)                       |

### 9.1 환경 변수

**파일 구성**

| 파일           | 역할                                                 | Git 추적 |
| -------------- | ---------------------------------------------------- | -------- |
| `.env`         | 모든 환경 공통 기본값. 실제 값 보관                  | 제외     |
| `.env.local`   | 개인 머신 전용 오버라이드. 비어 있어도 무방          | 제외     |
| `.env.example` | 템플릿. 신규 개발자는 `cp .env.example .env` 로 시작 | 추적     |

- `.gitignore` 의 `.env*` 룰로 모든 `.env*` 파일이 자동 제외되며, `!.env.example` 예외로 템플릿만 추적됩니다.
- Vite 가 dev/build 시 자동 로드하며, 같은 키가 양쪽에 있으면 `.env.local` 이 `.env` 를 덮어씁니다.
- 변수 이름은 기존 `NEXT_PUBLIC_` 접두사를 유지한다. `vite.config.ts` 의 `define` 에 등록된 변수만 `process.env.NEXT_PUBLIC_*` 로 클라이언트 번들에 치환됩니다 (새 변수는 거기에 추가).

**현재 정의된 변수**

| 키                                | 용도                                                                          | 예시 / 비고                                 |
| --------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`        | 백엔드 REST API 베이스 URL. **로컬 개발 전용** — 배포 이미지는 주입하지 않고 `window.location.origin` 으로 폴백(`src/lib/api/base-url.ts`) | `https://dev-airdeck.across-system.kr` (**dev 기본**. 운영 도메인은 특별한 사유 없으면 금지) |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Mapbox public access token (헬기장 지도 렌더링)                               | Mapbox 계정에서 발급                        |
| `NEXT_PUBLIC_APP_VERSION`         | 앱 버전 (package.json에서 자동 주입)                                          | `0.1.5` (vite.config.ts에서 설정)           |
| `NEXT_PUBLIC_BUILD_TIME`          | 빌드 시각 (ISO format, 각 배포마다 갱신)                                     | `2026-07-07T...Z` (vite.config.ts에서 설정) |

> ※ v2.2.0 에서 `keycloak-js` 가 제거되고 BE 경유 인증으로 전환되면서 `NEXT_PUBLIC_AUTH_DISABLED` · `NEXT_PUBLIC_KEYCLOAK_*` 환경변수는 모두 삭제되었다. 토큰은 HttpOnly 쿠키로 자동 관리된다.

**신규 변수 추가 절차**

① 위 표에 한 줄 추가 → ② `.env` 갱신 → ③ `.env.example` 에도 같은 키 추가(placeholder 값으로).

### 경로 별칭

```json
// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

모든 import는 `@/` 접두사를 사용한다.

```typescript
// O
import { Button } from "@/components/ui/button";
import { getStatusConfig } from "@/lib/status";

// X
import { Button } from "../../components/ui/button";
```

---

## 10. 파일 네이밍 규칙

| 대상          | 규칙                 | 예시                            |
| ------------- | -------------------- | ------------------------------- |
| 파일/폴더     | `kebab-case`         | `fleet-detail-panel.tsx`        |
| 컴포넌트 함수 | `PascalCase`         | `FleetDetailPanel`              |
| 훅 파일       | `use-` 접두사        | `use-daily-flight-log-store.ts` |
| 타입 파일     | 도메인명             | `documentation.ts`              |
| 서비스 파일   | 도메인명`.ts`        | `schedule.ts`                   |
| 테스트 파일       | `.test.ts(x)` 확장자       | `schedule-service.test.ts`      |
| 테스트 폴더       | `__test__/`               | `services/__test__/`            |
| E2E 테스트 파일   | `.spec.ts` 확장자          | `login.spec.ts`                 |
| E2E 테스트 폴더   | `e2e/<카테고리>/`         | `e2e/auth/`                     |

---

## 11. 새 기능 모듈 추가 체크리스트

새 도메인 모듈을 추가할 때 아래 순서를 따른다.

```
1. 타입 정의
   └── types/<feature>.ts

2. 컴포넌트 생성 (List-Detail 패턴)
   └── components/<feature>/
       ├── <feature>-card.tsx
       ├── <feature>-list-panel.tsx
       ├── <feature>-detail-panel.tsx
       └── <feature>-filters.tsx

3. 스토어 생성 (필요 시)
   └── store/use-<feature>-store.ts

4. 페이지 생성
   └── app/(main)/<feature>/page.tsx

5. LNB 메뉴 등록
   └── components/layout/app-lnb.tsx에 메뉴 항목 추가
```

---

## 12. 토스트 알림 (Sonner)

### 12.1 구성

| 항목        | 위치                 | 비고                                                                                    |
| ----------- | -------------------- | --------------------------------------------------------------------------------------- |
| 라이브러리  | `sonner ^2.0.7`      | `package.json`                                                                          |
| 전역 마운트 | `src/app/layout.tsx` | `<Toaster position="top-right" richColors />` — 루트 레이아웃에서 **단 한 번**만 마운트 |
| 커스텀 래퍼 | `src/lib/toast.ts`   | `persistentToast` — 수동 닫기 전용 토스트                                               |

### 12.2 두 가지 호출 방식

| 호출                                | 동작                                       | 사용 시점                                      |
| ----------------------------------- | ------------------------------------------ | ---------------------------------------------- |
| `toast.*` (sonner 기본)             | 자동 닫힘 (기본 duration)                  | 일반 성공/실패 피드백                          |
| `persistentToast.*` (`@/lib/toast`) | `duration: Infinity` + `closeButton: true` | 사용자가 반드시 확인해야 하는 경고·차단성 에러 |

`persistentToast` 는 `message / success / error / warning / info` 다섯 가지 variant 를 제공하며, sonner 기본 `toast.*` 와 동일한 네이밍을 따른다.

### 12.3 사용 예시

```typescript
// 일반 피드백: sonner 기본 사용
import { toast } from "sonner";

toast.success("예약이 생성되었습니다");
toast.error("저장에 실패했습니다");
```

```typescript
// 영구 표시: 커스텀 래퍼 사용
import { persistentToast } from "@/lib/toast";

persistentToast.error("권한이 없어 저장할 수 없습니다");
persistentToast.warning("세션이 곧 만료됩니다");
```

### 12.4 주의 사항

- `src/lib/api/client.ts` 의 `apiClient` 는 HTTP 실패 시 `toast.error(message)` 를 **자동으로 호출**한다. 호출부(서비스/컴포넌트)에서 동일 에러를 `toast.error` 로 **중복 호출 금지**.
- 도메인 맥락을 담아야 할 때는 `try/catch` 에서 `error.message` 를 가공해 `persistentToast` 로 승격하여 표시한다.
- `<Toaster />` 를 다른 레이아웃/페이지에 **중복 마운트 금지** — 루트 `layout.tsx` 에만 둔다.
- 위치/스타일(`top-right`, `richColors`)은 전역 고정. 개별 호출에서 덮어쓰지 말 것.
- 구형 shadcn toast (`components/ui/{toast,toaster}.tsx`, `use-toast.ts`) 는 제거되었음. 재도입 금지.

---

## 13. 상태 배지 (Status Badge)

도메인별 상태·옵션(분류/유형/역할/등급) 값의 색상·아이콘·라벨 매핑은 모두 `src/lib/status.ts` 한 파일에 집중 관리한다. 개별 컴포넌트에서 로컬 `statusColors`/`statusInfo`/`statusBadge`/`*_OPTIONS` 객체를 **중복 정의 금지**.

> 적용 범위 (v1.10.0): 단순 enum 키 후보 배열(예: 옛 `COMPANY_CATEGORY_OPTIONS`, `AIRCRAFT_TYPE_OPTIONS`, `GENDER_OPTIONS`, `CREW_ROLE_OPTIONS`, `RISK_LEVEL_OPTIONS`) 도 모두 status.ts 의 `Record<string, StatusConfig>` 형태로 흡수. SelectItem 등 raw 텍스트 컨텍스트에서는 `statusLabel(t, config[k].label)` 헬퍼를 사용하여 현재 언어 라벨로 풀어쓴다.

### 13.1 구성

| 항목          | 위치                                                                                      | 비고                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 상수·유틸     | `src/lib/status.ts`                                                                       | 도메인별 `*_STATUS` / `*_PURPOSE` / `*_TYPE` / `*_CATEGORY` / `*_ROLE` / `RISK_LEVEL` 등, `getStatusConfig`, `getTimelineBarClass`, `statusLabel` |
| 렌더 컴포넌트 | `src/components/common/status-badge.tsx`                                                  | `{ config, value, className? }` prop API                                                                                      |
| 단위 테스트   | `src/lib/__test__/status.test.ts`, `src/components/common/__test__/status-badge.test.tsx` |                                                                                                                               |

`StatusConfig` 타입:

```typescript
export interface StatusConfig {
  label: string | LangMap; // LangMap = { ko: string; en: string } — 다국어 라벨 (i18n 적용 완료, v1.10.0)
  color: string; // "bg-X/10 text-Y border-Z/20" 순서 유지
  icon?: ElementType; // lucide-react 아이콘 (선택)
}
```

### 13.2 도메인별 상수

**키 표기 규칙**: 모든 상수의 키는 **UPPERCASE 로 통일**한다. `getStatusConfig` / `getTimelineBarClass` 가 내부에서 `value.toUpperCase()` 로 자동 정규화하므로, 사용처는 BE 가 내려주는 원문(`confirmed`, `Confirmed`, `CONFIRMED` 등 어느 케이스든) 그대로 전달해도 매치된다.

**상태성 (`*_STATUS` / `*_SEVERITY`)** — 의미 색 부여:

| 상수                        | 값 집합                                                                                                                | 아이콘 |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------ |
| `SCHEDULE_STATUS`           | `PENDING` / `PLANNED` / `CONFIRMED` / `IN_FLIGHT` / `FINISHED` / `CANCELED`                                            | -      |
| `FLEET_STATUS`              | `AVAILABLE` / `IN_FLIGHT` / `MAINTENANCE` / `GROUNDED`                                                                 | O      |
| `RESERVATION_STATUS`        | `DRAFT` / `CONFIRMED` / `EXECUTING` / `COMPLETED` / `CANCELED`                                                         | -      |
| `PASSENGER_STATUS`          | `ACTIVE` / `INACTIVE`                                                                                                  | O      |
| `PASSENGER_BOARDING_STATUS` | `BOOKED` / `CHECKED_IN` / `BOARDED` / `NO_SHOW` / `CANCELED`                                                           | -      |
| `HELIPORT_STATUS`           | `ACTIVE` / `INACTIVE`                                                                                                  | -      |
| `CREW_STATUS`               | `ACTIVE` / `INACTIVE`                                                                                                  | O      |
| `COMPANY_STATUS`            | `ACTIVE` / `INACTIVE`                                                                                                  | -      |
| `MILITARY_PERMIT_STATUS`    | `ACTIVE` / `EXPIRED` / `REVOKED`                                                                                       | -      |
| `OPS_CLEARANCE_STATUS`      | `DRAFT` / `APPROVED` / `EXPIRED`                                                                                       | -      |
| `RISK_LEVEL`                | `LOW` / `MEDIUM` / `HIGH` / `CRITICAL`                                                                                 | -      |
| `EVENT_SEVERITY`            | `INFO` / `WARNING` / `ERROR` / `CRITICAL` / `DEBUG`                                                                    | -      |

**분류성 (`*_CATEGORY` / `*_TYPE` / `*_PURPOSE` / `*_ROLE` / `*_GENDER` / `*_ACTION`)** — 의미 색 또는 분류 톤:

| 상수                            | 값 집합                                                                                                                | 비고                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `RESERVATION_PURPOSE`           | `VIP` / `MEDICAL` / `CARGO` / `SURVEY` / `TRAINING` / `CHARTER` / `EMERGENCY`                                          | 5/30 톤 (반투명)                           |
| `COMPANY_CATEGORY`              | `CHARTER` / `MAINTENANCE` / `FUEL` / `GOVERNMENT` / `MEDICAL` / `OTHER`                                                | BE enum 미확정 — ComboboxHybrid 자유 입력  |
| `AIRCRAFT_TYPE`                 | `HELICOPTER` / `FIXED_WING` / `UAV`                                                                                    | BE enum 미확정                             |
| `PASSENGER_GENDER`              | `MALE` / `FEMALE` / `OTHER`                                                                                            | -                                          |
| `PASSENGER_INTERNAL_EXTERNAL`   | `INTERNAL` / `EXTERNAL`                                                                                                | -                                          |
| `PASSENGER_ID_TYPE`             | `RRN` / `PASSPORT` / `DRIVER_LICENSE` / `OTHER`                                                                        | -                                          |
| `CREW_ROLE`                     | `C` (Captain) / `F` (First Officer) / `DISP` (Dispatcher)                                                               | BE 허용: UPPERCASE only. 이전 `PIC`/`SIC`/`MECHANIC` 폐기. MISSION_TYPE(`S`/`T`/`H`/`O`) 와 구분. `CABIN` 사용 금지 |
| `EVENT_TYPE`                    | `SCHEDULE_STATUS_CHANGE` / `FLIGHT_HOURS_ACCRUED` / `FLIGHT_HOURS_REVERSED` / `CREW_LICENSE_EXPIRED_WARN` / `CREW_MEDICAL_EXPIRED_WARN` / `SCHEDULE_OVERDUE_WARN` | SystemEventLog audit |
| `TRANSACTION_ACTION`            | `POST` / `PUT` / `PATCH` / `DELETE`                                                                                    | TransactionLog raw HTTP                    |

> 주의: `FLEET_STATUS.IN_FLIGHT` 와 `SCHEDULE_STATUS.IN_FLIGHT` 는 키 표기가 동일하지만 별개 도메인 상수. 색상·라벨이 도메인 컨텍스트에 따라 다르므로 의도한 const 를 명시적으로 import.

### 13.3 사용 예시

**카드/그리드 배지 렌더:**

```tsx
import { StatusBadge } from "@/components/common/status-badge";
import { FLEET_STATUS } from "@/lib/status";

<StatusBadge
  config={FLEET_STATUS}
  value={(aircraft.status ?? "").toUpperCase()}
/>;
```

**타임라인 bar 색상 추출 (Schedule/Crew-schedule 전용):**

```tsx
import { getTimelineBarClass, SCHEDULE_STATUS } from "@/lib/status";

const { bg, border } = getTimelineBarClass(SCHEDULE_STATUS, schedule.status);
// <div className={cn("h-2 border", bg, border)} />
```

**SelectItem 동적 렌더 (다국어 라벨 적용):**

```tsx
import { CREW_ROLE, statusLabel } from "@/lib/status";
import { useLanguage } from "@/components/layout/language-provider";

const { t } = useLanguage();

<SelectContent>
  {Object.keys(CREW_ROLE).map((k) => (
    <SelectItem key={k} value={k}>
      {statusLabel(t, CREW_ROLE[k].label)}
    </SelectItem>
  ))}
</SelectContent>;
```

**ComboboxHybrid (BE enum 미확정 + 자유 입력 허용):**

```tsx
import { COMPANY_CATEGORY } from "@/lib/status";

<ComboboxHybrid
  value={formData.category ?? ""}
  onChange={(v) => update("category", v || undefined)}
  options={Object.keys(COMPANY_CATEGORY)}
/>;
```

### 13.4 신규 도메인 상태 추가 절차

```
1. src/lib/status.ts 하단에 `export const <DOMAIN>_STATUS = { ... } as const satisfies Record<string, StatusConfig>;` 블록 추가
2. 색상 클래스는 반드시 "bg-X/10 text-Y border-Z/20" 포맷 유지 (getTimelineBarClass 파싱 의존)
3. 아이콘 필요 시 lucide-react 에서 import 하여 `icon` 필드에 할당
4. 사용처에서 <StatusBadge config={<DOMAIN>_STATUS} value={x} /> 로 렌더
5. 필요 시 src/lib/__test__/status.test.ts 에 검증 케이스 추가
```

### 13.5 주의 사항

- **라벨은 `LangMap` (`{ ko, en }`) 사용**. raw 텍스트가 필요한 곳(SelectItem 등)에서는 `statusLabel(t, config[k].label)` 헬퍼로 풀어쓴다. `StatusBadge` 는 내부에서 자동 처리.
- **색상 팔레트는 raw Tailwind 반투명** (`bg-green-500/10` 등) 로 통일. 시맨틱 토큰(`bg-success`/`bg-destructive` solid)은 금지 — 타 도메인과 시각 불일치 발생.
- `color` 문자열 순서(`bg-` → `text-` → `border-`, 공백 분리)는 `getTimelineBarClass` 가 의존하므로 **반드시 유지**.
- 같은 값을 의미적으로 공유하더라도(예: `ACTIVE`/`INACTIVE` 가 Heliport/Passenger 공통) **도메인별 상수로 분리**. 향후 도메인별 색상·아이콘 분기가 쉬움.
- 구형 `statusColors`/`statusInfo` 로컬 매핑 패턴 및 컴포넌트 내부 `*_OPTIONS as const` 배열은 전 도메인에서 제거됨. 신규 도입 금지 — status.ts 의 `Record<string, StatusConfig>` 로만 추가한다.
- **`CREW_ROLE` 의 `CABIN` 값은 금지** — BE 는 `C` / `F` / `DISP` 만 수용. v0.104 이후 옛 `PIC`/`SIC`/`MECHANIC` 폐기. 하드코딩 SelectItem 일괄 제거. 신규 추가 금지.

---

## 14. 테스트

테스트는 두 계층으로 분리하여 작성한다.

### 14.1 단위/컴포넌트 테스트 (Jest + React Testing Library)

| 항목       | 내용                                                              |
| ---------- | ----------------------------------------------------------------- |
| 도구       | Jest (ts-jest) + React Testing Library                            |
| 파일 위치  | 컴포넌트·모듈 디렉토리 하위 `__test__/` (예: `services/__test__/auth.test.ts`) |
| 파일 확장자 | `.test.ts` / `.test.tsx`                                          |
| 실행       | `npm test`                                                        |
| 환경       | jsdom (가상 브라우저)                                             |
| 적합한 검증 | 로직, 포매팅, 상태 변환, 컴포넌트 DOM 단위, 훅 동작                |

### 14.2 E2E 테스트 (Playwright)

| 항목       | 내용                                                              |
| ---------- | ----------------------------------------------------------------- |
| 도구       | Playwright (Chromium)                                             |
| 파일 위치  | `e2e/<카테고리>/*.spec.ts` (예: `e2e/auth/login.spec.ts`)         |
| 파일 확장자 | `.spec.ts`                                                        |
| 산출물     | 실패 시 `e2e/results/<카테고리>/`, HTML 리포트 `e2e/report/<카테고리>/` (모두 gitignored) |
| 자격증명   | `.env.local` 의 `E2E_LOGIN_ID`, `E2E_LOGIN_PASSWORD` (Playwright config 가 dotenv 로 자동 로딩) |
| 환경       | 실제 Chromium 브라우저 (nginx 진입점 `https://airdeck.across-system.kr`)     |
| 적합한 검증 | 쿠키 정책(SameSite/HttpOnly), CORS, 라우팅 가드, 토스트, 카운트다운 1초 갱신, 보안 회귀 |

### 14.3 npm scripts 매핑

| 명령                              | 동작                                                  |
| --------------------------------- | ----------------------------------------------------- |
| `npm test`                        | Jest 단위/컴포넌트 테스트 전체 실행                   |
| `npm run test:e2e`                | E2E 전체 실행 (산출물·리포트는 `*/all/`)              |
| `npm run test:e2e:<카테고리>`     | 카테고리별 E2E 실행 (예: `npm run test:e2e:auth`)     |
| `npm run test:e2e:ui`             | Playwright UI 모드 (인터랙티브 디버깅)                |
| `npm run test:e2e:report`         | 직전 전체 실행 HTML 리포트 열기                       |
| `npm run test:e2e:report:<카테고리>` | 카테고리별 직전 실행 HTML 리포트 열기              |

### 14.4 카테고리 추가 절차

새 카테고리(예: `crud`, `routing`)를 추가할 때:

1. `e2e/<카테고리>/` 폴더 생성, `*.spec.ts` 작성
2. `package.json` 의 scripts 에 두 줄 추가
   ```json
   "test:e2e:<카테고리>": "cross-env E2E_CATEGORY=<카테고리> playwright test e2e/<카테고리>",
   "test:e2e:report:<카테고리>": "playwright show-report e2e/report/<카테고리>"
   ```
3. 산출물 폴더(`e2e/results/<카테고리>/`, `e2e/report/<카테고리>/`)는 자동 생성되며 `.gitignore` 의 `/e2e/results/`, `/e2e/report/` 룰에 자동 포함

---

## 15. i18n (한영 변환)

사용자에게 노출되는 모든 텍스트는 한국어/영문 이중 제공을 기본으로 한다. 인프라는 간단하고 재사용 가능한 인라인 번역 패턴을 따르며, 신규 화면·컴포넌트 추가 시 본 섹션의 체크리스트를 기본으로 적용한다.

### 15.1 인프라 구성

| 항목       | 파일                                      | 비고                                                                 |
| ---------- | ----------------------------------------- | -------------------------------------------------------------------- |
| Provider   | `src/components/layout/language-provider.tsx` | `LanguageProvider` + `useLanguage()` 훅                                |
| 토글 UI    | `src/components/layout/language-toggle.tsx`   | `LanguageToggle` (헤더 KO/EN 버튼)                                    |
| 설정       | 아래 15.2 섹션 참조                       | defaultLang `"en"`, localStorage 영속화, `document.documentElement.lang` |

**훅 인터페이스**:

```typescript
const { lang, toggleLang, t } = useLanguage();

// lang: "ko" | "en" — 현재 언어
// toggleLang(): void — 언어 전환 (localStorage 동기화)
// t(map: LangMap): string — 번역 헬퍼, map = { ko: string; en: string }
```

### 15.2 인프라 상세

**LanguageProvider**

```tsx
// src/components/layout/language-provider.tsx
export function LanguageProvider({
  children,
  defaultLang = "en",  // 기본 언어는 영문
}: LanguageProviderProps) {
  // 마운트 시 localStorage.lang 복원
  // 언어 전환 시 localStorage + document.documentElement.lang 동기화
  const t = (map: LangMap): string => map[lang];
  return <LanguageContext.Provider>{children}</LanguageContext.Provider>;
}
```

**LanguageToggle**

```tsx
// src/components/layout/language-toggle.tsx
export function LanguageToggle() {
  const { lang, toggleLang, t } = useLanguage();
  return (
    <Button
      onClick={toggleLang}
      aria-label={t({ ko: "언어 전환", en: "Toggle language" })}
    >
      <Languages /> KO/EN 라벨
    </Button>
  );
}
```

**설정 정합**

- 기본 언어: `defaultLang = "en"` (LanguageProvider)
- 루트 HTML: `<html lang="en" suppressHydrationWarning>` (app/layout.tsx)
- 영속화: `localStorage.lang` (useEffect hook)
- 접근성: `document.documentElement.lang` 동기화 (toggle 시)

### 15.3 사용 규칙

**원칙**: 사용자 노출 텍스트는 모두 `t({ ko, en })` 으로 감싼다. 한글-only 또는 영문-only 하드코딩 금지.

**적용 대상** (사용자에게 직접 노출되는 영역):

| 카테고리           | 예시                                                |
| ------------------ | --------------------------------------------------- |
| JSX 텍스트 노드    | `<p>`, `<span>`, `<h1-h6>`, `<dt>`, `<dd>`, 버튼 children |
| HTML attribute     | `placeholder`, `title`, `aria-label`, `alt`, `description`, `label` |
| Toast 메시지       | `toast.success()`, `toast.error()`, `persistentToast.*()` |
| 동적 템플릿        | `${var}건`, `${var}명` 등 문자열 템플릿 (ko/en 분리) |
| Dialog props       | `ConfirmationModal` / `PromptDialog` 의 title/description/label/confirmText/cancelText |
| 카드/테이블 라벨   | 리스트 카드 제목, 테이블 컬럼 헤더                 |
| PageHeader         | title/description (union type `string \| LangMap` 허용) |
| FilterFieldConfig  | label/placeholder (union type `string \| LangMap` 허용) |
| StatusConfig       | label (union type `string \| LangMap` 허용)       |

**제외 대상** (i18n 불필요):

| 카테고리                    | 사유                                              |
| -------------------------- | ------------------------------------------------- |
| 항공 약어                  | ETD, ETA, ATD, ATA, PIC, SIC, MTOW, AOC, FPL, W&B, IATA, ICAO, NM, ft — 양 언어 동일 |
| 코드 주석                  | //, /* */, {/* */}                               |
| 테스트 파일                | `__test__/**`, `*.test.*` — 테스트 코드 영역      |
| 로깅                       | `src/services/*` 의 console.log/error            |
| BE 응답 그대로            | status enum 라벨 등 서버 값 (별도 매핑 시는 포함) |
| 기술 aria-label           | "Card view", "Loading", "Toggle Sidebar" 등 스크린리더 표준 |
| Dev 페이지                | `src/app/(main)/dev/**` (LNB 미노출)             |

### 15.4 특수 규칙

언어별 형식이 크게 다르거나 약어 번역이 필요한 항목들:

| 항목     | 규칙                                                                       | 예시                                                  |
| -------- | -------------------------------------------------------------------------- | ----------------------------------------------------- |
| PAX      | 약어 번역 필수: 한글 "승객", 영문 "PAX" 유지                              | `t({ ko: "승객", en: "PAX" })`                        |
| PAX (수량) | 한글: "명", 영문: 숫자만                                                   | `t({ ko: \`${n}명\`, en: \`${n}\` })`                 |
| 카운트   | 한글: "~건", 영문: "~ total" 표준화                                      | `t({ ko: \`총 ${n}건\`, en: \`${n} total\` })`        |
| 동적 변수 | ko/en 양쪽에 동일한 변수 삽입 (일관성 유지)                               | `t({ ko: \`${exp.type} 삭제?\`, en: \`Delete ${exp.type}?\` })` |
| 단위     | 단위 텍스트도 모두 변환 (예: 일, 시간)                                    | `t({ ko: "하루", en: "1 day" })`                      |

### 15.5 구현 패턴

**기본 사용**:

```typescript
import { useLanguage } from "@/components/layout/language-provider";

export function MyPanel() {
  const { t } = useLanguage();
  
  return (
    <div>
      <h1>{t({ ko: "예약", en: "Reservation" })}</h1>
      <p>{t({ ko: "새로운 예약을 생성하세요.", en: "Create a new reservation." })}</p>
      <button title={t({ ko: "저장", en: "Save" })}>
        {t({ ko: "저장", en: "Save" })}
      </button>
    </div>
  );
}
```

**Placeholder/Title**:

```tsx
<Input
  placeholder={t({ ko: "예: AW139", en: "e.g., AW139" })}
  title={t({ ko: "항공기 기종", en: "Aircraft Type" })}
/>
```

**Toast**:

```typescript
import { toast } from "sonner";

// 일반 토스트
toast.success(t({ ko: "저장되었습니다.", en: "Saved successfully." }));

// 영구 토스트 (섹션 12 참조)
import { persistentToast } from "@/lib/toast";
persistentToast.error(t({ 
  ko: "권한이 없어 저장할 수 없습니다.", 
  en: "Permission denied. Cannot save." 
}));
```

**Dialog**:

```tsx
<ConfirmationModal
  title={t({ ko: "정말 삭제하시겠습니까?", en: "Delete this item?" })}
  description={t({ 
    ko: `${item.name} 항목을 영구 삭제합니다.`, 
    en: `The item "${item.name}" will be permanently deleted.` 
  })}
  confirmText={t({ ko: "삭제", en: "Delete" })}
/>
```

**동적 템플릿**:

```tsx
// ✓ 올바름 — ko/en 분리
<p>{t({ ko: `총 ${list.length}건`, en: `${list.length} total` })}</p>

// ✓ 올바름 — PAX 특수 규칙
<span>{t({ ko: `최대 ${maxPax}명`, en: `Max ${maxPax} PAX` })}</span>

// ✗ 잘못됨 — 영문-only
<p>total {list.length}</p>

// ✗ 잘못됨 — 한글-only
<p>총 {list.length}건</p>
```

**Module-scope 함정**:

```tsx
// ✗ 잘못됨 — module scope 에서 t 호출 불가
const columns = [
  { header: t({ ko: "이름", en: "Name" }), ... }  // Error: t 정의되지 않음
];

// ✓ 올바름 — 컴포넌트 내부 useMemo 로 이동
export function MyTable() {
  const { t } = useLanguage();
  const columns = useMemo(() => [
    { header: t({ ko: "이름", en: "Name" }), ... }
  ], [t]);
  return <DataTable columns={columns} />;
}
```

**Map 콜백 shadowing**:

```tsx
// ✗ 잘못됨 — 인자 t가 useLanguage의 t를 가림
list.map((t) => <div>{t.name}</div>)

// ✓ 올바름 — 다른 인자명 사용
list.map((item) => <div>{item.name}</div>)
```

**Union prop (LangMap 허용)**:

`PageHeader.title`, `FilterFieldConfig.label`, `StatusConfig.label` 등이 `string | LangMap` 을 허용하는 경우:

```tsx
// ✓ 둘 다 가능 — 호출부에서 선택
<PageHeader title="Static Title" />
<PageHeader title={{ ko: "동적 제목", en: "Dynamic Title" }} />

// 자식 컴포넌트에서 자동 처리
const displayTitle = typeof title === "string" ? title : t(title);
```

### 15.6 신규 화면/컴포넌트 체크리스트

새 기능 추가 시 i18n 을 기본으로 포함시킨다.

| 단계 | 작업                                                       | 검증                                            |
| ---- | ---------------------------------------------------------- | ----------------------------------------------- |
| 1    | 컴포넌트 함수 내부에 `const { t } = useLanguage()` 추가   | lint 에러 없음                                  |
| 2    | 모든 사용자 노출 텍스트를 `t({ ko, en })` 으로 감싸기     | jsx 텍스트 노드 모두 변환                      |
| 3    | `placeholder`, `title`, `aria-label`, `alt` 등 attribute 처리 | attribute 누락 없음                             |
| 4    | Dialog/Modal 의 title/description/confirmText/cancelText 처리 | 모든 prop 변환 완료                             |
| 5    | 동적 템플릿 리터럴은 ko/en 양쪽 분리 작성                | 변수 일치, 단위 표기 확인                      |
| 6    | 항공 약어는 그대로 두되 PAX 만 예외 처리                  | PAX → "승객" (한글), "PAX" (영문)              |
| 7    | Toast/persistentToast 메시지 변환                          | 섹션 12 reference 확인, 중복 호출 금지        |
| 8    | 코드 리뷰 시 grep 으로 잔여 한글/영문-only 확인           | 다음 15.7 점검 명령 수행                       |

### 15.7 점검(검증) 명령

변환 작업 후 grep 으로 빠진 항목을 검증한다.

```bash
# 잔여 한글 (사용자 노출 컴포넌트 영역)
grep -rn "[가-힣]" src/components --include="*.tsx" | grep -v "/__test__/"

# placeholder 의 한글
grep -rnE 'placeholder=\"[^\"]*[가-힣]' src/components

# title 의 한글
grep -rnE 'title=\"[^\"]*[가-힣]' src/components

# aria-label 의 한글
grep -rnE 'aria-label=\"[^\"]*[가-힣]' src/components

# toast 의 한글 (quote 단순 확인용)
grep -rn 'toast\.\w+\(' src --include="*.tsx" \
  | grep -E '["'\''][^"'\'']*(한|글|명|건)' \
  | head -20

# t({ 호출 건수 — 신규 파일에서 0개면 누락 가능성
grep -rn "t({" src/components/<new-feature> --include="*.tsx"
```

### 15.8 주의 사항

- **반복 호출 금지**: `t({ ko, en })` 은 매번 객체를 생성하므로, 같은 문자열을 여러 번 쓸 때는 `const msg = t(...); <span>{msg}</span> ... <span>{msg}</span>` 로 변수화.
- **useLanguage 외부 호출 금지**: Context 훅이므로 컴포넌트 내부(또는 컴포넌트를 호출하는 함수)에서만 사용. Module-scope 함수, 유틸리티는 t 를 인자로 받는 형태로 변환.
- **다국어 지원 단계적**: 현재는 한영 이중만 지원. 향후 다국어(중국어, 일본어 등) 추가 시 LangMap type 을 확장하고 t 로직만 유지하면 됨.
- **토스트 메시지 중복 제거**: `apiClient` 가 HTTP 실패 시 자동 `toast.error()` 를 호출하므로, 호출부에서 동일 에러를 다시 토스트 금지. 필요 시 `persistentToast` 로 승격 (섹션 12.4 참조).
- **테스트 내 i18n**: jest 테스트에서 `useLanguage` 를 테스트하려면 `LanguageProvider` 로 감싼 test render 필요. Mock Provider 만들기: `<LanguageProvider><Component /></LanguageProvider>` 형태로 감싸서 테스트.

### 15.9 마이그레이션 및 점진적 적용

라운드 1~5 에서 250건 이상의 텍스트 변환이 완료되었으며, 신규 화면은 본 섹션의 규칙을 default 로 적용한다. 기존 컴포넌트 중 미변환 영역은 다음 기준으로 우선순위를 정한다:

1. **높음**: 사용자 페이싱 텍스트 (타이틀, 버튼, 라벨) — 즉시 변환
2. **중간**: 동적 메시지 (toast, modal) — 다음 스프린트 변환
3. **낮음**: 에러 로그, 개발자 화면 — 필요 시 점진적 변환

---

라운드 1~5 누적 변환 약 250건+ 적용 완료. 신규 화면은 본 컨벤션을 default 로 작성한다.

---

## 16. 데이터 hydration · 표시 검증

폼/패널의 데이터 hydration, version 전환, readOnly·편집 모드 전환 같은 **데이터 표시 작업**을 작성·검토할 때는 본 절의 규칙을 적용한다.
"코드 변경 → tsc/lint 통과 → 보고" 패턴으로 끝내지 말고, 각 컨텍스트에서 **모든 표시 필드가 의도된 값** 인지 확인까지가 한 작업 단위다.

### 16.1 Spread merge 분기 매핑 (필수)

`setForm({ ...DEFAULTS, ...BE_snapshot, ...liveOverlay })` 같은 spread merge 패턴을 작성할 때, 각 source 가 **어느 컨텍스트** 에서 적용되어야 하는지 작성 시점에 명시한다.

| Spread source 예시        | 의미                                                                                     | 적용 컨텍스트                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `DEFAULTS`                | 표준값 (BE 가 echo 안 하는 enum 기본값 등)                                                | 항상                                                            |
| `BE_snapshot`             | BE 응답 그대로 (해당 version 의 historical 데이터 포함)                                   | 항상                                                            |
| `liveOverlay` (live derive) | 외부 상태(`schedule.crew`, 현재 시각, 마스터 데이터 등) 에서 derive 한 값 — BE 를 덮어씀  | **latest 편집 / 신규 작성** 한정. historical 조회·readOnly 시 제외 |

**핵심 규칙**: `liveOverlay` (또는 `derive*` / `useLive*` 류 함수의 spread 결과) 가 외부 상태에서 값을 가져와 BE 스냅샷 위에 덮어쓰는 경우, **historical version 조회 / readOnly 진입** 컨텍스트에서는 반드시 비활성화한다.

**안티패턴 (실제 사례, 2026-05-13 FPL version 전환 버그)**

```tsx
// ❌ liveCrewOverlay 가 모든 컨텍스트에 무조건 적용됨
const liveCrewOverlay = derivePilotInCommand(
  scheduleQuery.data?.crew,
  crewListQuery.data
);
setForm({
  ...FLIGHTPLAN_DEFAULTS,
  ...toFlightplanRequest(selectedFplRow),
  ...liveCrewOverlay,  // historical version 조회 시에도 현재 PIC 으로 덮어씀
});
```

→ FPL version 1/2/3/4 의 PIC 이 BE 응답에서는 각각 다른 인물인데, FE 에서 schedule 의 현재 PIC 으로 모두 덮어써져 어느 version 을 골라도 같은 이름만 표시됨.

**바른 패턴**

```tsx
// ✅ historical / readOnly 컨텍스트에서는 overlay 제외
const isHistoricalView =
  readOnly ||
  (effectiveVersion !== undefined && effectiveVersion !== latestVersion);
const liveCrewOverlay = isHistoricalView
  ? {}
  : derivePilotInCommand(scheduleQuery.data?.crew, crewListQuery.data);
setForm({
  ...FLIGHTPLAN_DEFAULTS,
  ...toFlightplanRequest(selectedFplRow),
  ...liveCrewOverlay,
});
```

### 16.2 필드-레벨 전수 검증

데이터 표시·전환 작업 후 보고 시 **단순 "tsc/lint 통과" 는 검증으로 인정하지 않는다**. 다음을 추가로 확인한다.

1. **컨텍스트 × 필드 표** 를 머릿속에라도 그린다. 각 셀에 "어떤 값이 표시되어야 하는가" 매핑.
   - 컨텍스트 예: latest 편집 / latest readOnly / historical version 조회 / 신규 작성 / FPL 미생성
   - 필드 예: PIC, 출발 비행장, 출발 시각, 비행 규칙, 등록기호 …
2. **모든 컨텍스트에서 모든 필드** 가 BE 응답 또는 derive 결과와 일치하는지 확인. 한 필드만 골라 확인하지 말 것.
3. **보고문에 검증 범위 명시**:
   - ❌ "tsc/lint 통과"
   - ✅ "version 1/2/3/4 전환 시 form 의 모든 필드(PIC/규칙/시각/공항/REG)가 BE 응답값으로 갱신됨 확인"

### 16.3 에이전트 위임 시 검증 위임

frontend-developer 등 에이전트에 hydration·표시 작업을 위임할 때 프롬프트에 다음을 **명시적으로 포함** 한다.

```
검증 요구사항:
1. tsc/lint 통과 (필수)
2. spread merge 의 각 source 가 컨텍스트별로 의도대로 적용되는지 분기 매핑
3. 필드-레벨 전수 검증 — 모든 컨텍스트에서 모든 표시 필드가 BE 응답 또는 derive 결과와 일치하는지 확인
4. 보고문에 검증 범위 명시 (어떤 필드까지 확인했는지)
```

에이전트가 단순 코드 흐름 검증으로 끝내고 "PASS" 보고하는 패턴을 차단한다.

### 16.4 점검 체크리스트

신규 hydration·표시 코드 추가, 또는 기존 코드 수정 시 다음을 확인한다.

- [ ] setForm/setState 의 spread merge 에서 각 source 의 적용 컨텍스트가 코멘트나 분기로 명시되어 있는가?
- [ ] `derive*` / `useLive*` / `compute*` 류 함수가 외부 상태를 BE 위에 덮어쓰는 경우, historical/readOnly 분기가 있는가?
- [ ] hydration useEffect 의 deps 에 컨텍스트 판별 변수(`effectiveVersion`, `latestVersion`, `readOnly` 등)가 포함되어 있는가?
- [ ] 모든 컨텍스트(latest/historical/readOnly/신규/빈 상태) 에서 모든 표시 필드를 실제로 확인했는가?
- [ ] 보고문에 검증 범위가 명시되어 있는가?

### 16.5 readOnly prop 패턴 가이드

`schedule/*-tab.tsx` 류의 편집 가능한 탭 컴포넌트를 `documentation/*/detail-panel.tsx` 에서 **`readOnly={true}` 로 wrap 하여 재사용** 하는 패턴이 있다 (예: `FplDetailPanel` → `ScheduleFplTab readOnly`). 이 경우 편집 컨텍스트 전용 로직이 readOnly 컨텍스트에 누수되지 않도록 다음 규칙을 적용한다.

> **재사용 자체는 권장 패턴**. 폼 정의(SECTIONS 배열) 중복을 피하고 단일 진실 소스를 유지하기 위해 readOnly prop 으로 분기하는 방식이 4-project-structure.md §4 의 컴포넌트 재사용 원칙에 부합. 단 누수 점검은 본 절을 의무 적용.

#### 16.5.1 누수가 자주 발생하는 위치 (실제 사례 기반)

| 위치                                         | 누수 양상                                                                                       | 해결                                                                       |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 자동 보정·overlay 함수 (`derive*` / `live*Overlay`) | 외부 상태(현재 `schedule.crew` 등) 를 BE 스냅샷 위에 spread 덮어씀 → historical PIC 등이 항상 현재값으로 표시 | `isHistoricalView` 분기 + 인라인 주석으로 `readOnly` 와 `version` 조건의 OR 의도 명시 |
| Autofill·create 전용 derive source (`useWeightBalance` 등) | readOnly=true 에서도 항상 fetch — 호출 안 되는 핸들러 위해 네트워크 낭비                            | hook 호출 시 `scheduleId` 대신 `readOnly ? undefined : scheduleId` 전달 (또는 `enabled: !readOnly`) |
| 커스텀 폼 컨트롤 (`DatePickerHybrid`, `TimePickerHybrid`, `SearchableCombobox` 등) | `disabled` prop 누락 시 readOnly 모드에서도 사용자 조작 가능 — DOF/EOBT 가 detail panel 에서 편집됨 | 모든 폼 컨트롤에 `disabled={readOnly}` 의무 전달. 컴포넌트 측은 `disabled?: boolean` 지원 필수 |
| 액션 버튼 / mutation 핸들러                    | UI 는 `{!readOnly && ...}` 로 가드되지만 mutation hook (`useUpsertX` 등) 정의 자체는 실행됨           | 기능 누수는 없으나 dead code 가능성. 250라인 이상이면 추출 고려 (그 미만이면 유지하고 본 절 점검만 수행) |

#### 16.5.2 신규 schedule 탭 추가 시 사전 점검 체크리스트

`schedule/<feature>-tab.tsx` 신규 추가, 또는 기존 탭에 새 필드/로직 추가 시 다음을 *작성 시점에* 확인한다.

- [ ] 새 폼 컨트롤(input/select/picker)에 `disabled={readOnly}` 또는 동등 가드가 적용되어 있는가? 특히 커스텀 컴포넌트(`*PickerHybrid`, `SearchableCombobox`)는 자체 disabled 지원 여부 확인.
- [ ] 새 mutation hook (`useUpsert*` / `useDelete*` / `useUpload*`) 의 호출부 UI 가 `{!readOnly && ...}` 로 가드되는가?
- [ ] 새 derive·overlay 함수가 외부 상태를 BE 스냅샷 위에 덮어쓰는가? 그렇다면 §16.1 의 spread merge 분기 매핑 적용. historical/readOnly 컨텍스트에서 overlay 비활성화.
- [ ] autofill/create 전용 source 쿼리(예: `useWeightBalance`, `useCrewList` 의 일부 용도)가 readOnly 컨텍스트에서 불필요한 fetch 를 발생시키는가? 그렇다면 조건부 호출.
- [ ] 복합 조건(`readOnly || historicalVersion`)이 있다면 각 조건이 어떤 시나리오를 커버하는지 인라인 주석으로 명시.

#### 16.5.3 documentation detail panel 측 점검

`documentation/*/detail-panel.tsx` 에서 schedule 탭을 wrap 할 때:

- [ ] 항상 `readOnly={true}` 명시 전달 (`readOnly` 단독 prop 형태 OK).
- [ ] detail panel 헤더에서 별도 액션 버튼(다운로드, 인쇄 등) 을 제공할 경우, schedule 탭 내부의 동일 기능 액션과 시각적·기능적 중복이 없는지 검토.
- [ ] PR 리뷰 시 §16.5.2 체크리스트를 schedule 탭 변경분에 대해 재확인 (탭에 추가된 새 컨트롤이 readOnly 에서 비활성화되는지).

#### 16.5.4 커스텀 폼 컨트롤 작성 규칙

`src/components/ui/custom/` 에 새 폼 컨트롤을 추가할 때:

- **`disabled?: boolean` props 의무 지원**. 기본값 `false`. 내부의 input/Button/PopoverTrigger 등 모든 인터랙티브 요소에 전파.
- **시각 피드백**: 컨테이너에 `disabled && "cursor-not-allowed opacity-50"` 등 시각 단서.
- **shadcn/ui 1차 컴포넌트는 이미 `disabled` 지원**. 커스텀 wrapper 작성 시 빠뜨리지 말 것.
