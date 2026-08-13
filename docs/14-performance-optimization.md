# AirDeck 성능 최적화 분석 보고서 (저사양 PC 대응)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.2.0      |
| 작성일      | 2026-07-01 |
| 최종 수정일 | 2026-08-13 |
| 작성자      | junghoon (멀티에이전트 분석 종합) |
| 목적        | 저사양 PC / 저대역폭 환경에서의 초기 로드·런타임 성능 개선안 카탈로그 |

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용 |
| ----- | ---------- | -------- | --------- |
| 1.0.0 | 2026-07-01 | junghoon | 최초 작성 — 5축 전수 분석, A~R 18개 개선안 + P0~P2 우선순위 로드맵 |
| 1.1.0 | 2026-08-13 | junghoon | **이행 상태 반영** — 문서가 "진단만 완료, 구현 미착수"로 오인돼 온 것을 정정. 18개 항목 중 10개 완료·1개 조치 중·7개 미착수를 §3 표에 상태 열로 명시. 항목 D 의 전제("`schedule-list-panel` 은 `todayStr` 만 쓴다") 를 실측으로 정정 |
| 1.2.0 | 2026-08-13 | junghoon | §2 에 "정적 import 존재 = 코드 분할 미착수" 오전제 행 추가 — 소비처 `next/dynamic`·`import type`·모듈 내부 `await import` 3가지 경우를 역추적해야 판정 가능. `docs/archive/16-refactoring.md` §7(재작업 금지 기록)의 내용을 흡수하고 상호참조를 §2 로 대체(해당 문서는 전 항목 완료 후 archive 로 이동) |

## 0. 이 문서의 위치

- **무엇을 담는가**: 저사양 PC 대응 성능 개선안을 5개 축(번들·런타임렌더·네트워크·상세페이지/PDF·SSR/CSR)으로 전수 분석한 결과와 우선순위 로드맵, 그리고 **각 항목의 이행 상태**(§3).
- **언제 보나**: 성능 관련 작업 착수 시, "왜 특정 페이지가 무거운지" 원인 추적 시, 리팩토링 우선순위 판단 시, **"이건 이미 고쳤나?" 확인 시**.
- 분석은 5개 전문 에이전트 병렬 수행 → 팀장(코디네이터) 교차 검증·중복 제거로 종합. 각 항목은 `file:line` 근거를 명시한다. 원래는 진단 카탈로그로 작성됐으나 **상당수가 이미 구현됐다** — 어떤 항목이 남아 있는지는 반드시 §3 의 상태 열을 먼저 볼 것. 적용 시 `docs/4-project-structure.md`·`docs/9-style-guide.md` 컨벤션과 "오버엔지니어링 금지" 원칙을 병행 준수한다.
- **§4~§8 본문의 [High]/[Med]/[Low] 서술은 2026-07-01 진단 시점의 상태**다. 완료된 항목의 본문은 "당시 무엇이 문제였고 어떻게 고쳤는지"의 기록으로 읽어야 하며, 현재 코드 상태로 읽으면 안 된다.

---

## 1. 요약 (TL;DR)

저사양 PC 성능 병목은 **두 갈래**로 명확히 수렴한다.

1. **초기 로드(번들)**: 무거운 라이브러리(mapbox-gl, three.js, @react-pdf/renderer 생성기, recharts)가 대부분 정적 import 되어, 해당 기능을 쓰지 않는 사용자도 파싱·컴파일 비용을 지불한다. → **`next/dynamic` 코드 분할**이 핵심 처방.
2. **런타임(리렌더)**: `useNow`/`setInterval` 기반 60초·1초 tick이 컴포넌트 **최상위 state**에 걸려, "현재 시각 세로선" 하나 때문에 비가상화 그리드/타임라인 전체가 주기적으로 리렌더된다. dev 모드(React Compiler OFF)에서 특히 심각. → **tick을 리프 컴포넌트로 격리**가 핵심 처방.

부차적으로 **네트워크**(마스터 데이터 staleTime 부재 + crew/reservation N+1)와 **SSR/CSR 경계**(AuthGate 전면 차단 워터폴)가 저대역폭·고지연 환경 체감을 좌우한다.

**이미 잘 되어 있는 부분**: `@react-pdf/renderer` **뷰어**(react-pdf)와 대부분의 PDF 파이프라인은 lazy 패턴 준수, 30초 폴러 3종은 백그라운드 정지 설계, 페이지네이션 리스트는 DOM 노드 제한. (§7 참조)

---

## 2. 분석 전 정정된 전제 (중요)

분석 착수 시 가정했던 3가지가 사실과 달라 정정한다. 향후 설계 시 잘못 전제하지 말 것.

| 가정 | 실제 | 근거 |
|---|---|---|
| three.js가 transaction-logs에서 사용됨 | **오직 `route-map.tsx` 1곳**에서만 사용(3D 노선 아크). transaction-logs의 "Globe"는 lucide 아이콘. **제거 대상 아님**, 지연 로딩만 적용 | `src/components/schedule/route-map.tsx:6` (유일 import) |
| 인증은 localStorage 토큰(`token-storage.ts`) | **HttpOnly Cookie 기반**. `token-storage.ts`는 존재하지 않음(있는 것은 `token-expiry.ts`). BE가 `Set-Cookie`로 access/refresh 발급, 응답 바디 토큰은 FE가 무시 | `src/services/auth.ts:1-2,34`. `docs/4-project-structure.md §9.1`의 "localStorage 관리" 서술은 **outdated → 정정 필요** |
| lucide-react/date-fns barrel import 비용 큼 | Next.js 16 `optimizePackageImports` **기본 목록에 이미 포함**(lucide-react·date-fns·recharts). 추가 설정 실익 낮음. `@radix-ui/*`는 컴포넌트별 개별 패키지라 애초 해당 없음 | Next.js 기본 config |
| 정적 `import` 문이 남아 있으면 코드 분할 미착수 | **틀렸다.** 아래 3가지는 정적 import 가 보여도 초기 번들에 없다 — ① **소비처가 이미 `next/dynamic` 뒤**(`route-map.tsx` 는 mapbox+three 를 정적 import 하지만 소비처 4곳 전부 `dynamic({ssr:false})`) ② **`import type`**(컴파일 시 소거 — `heliports`·`waypoints` detail-panel) ③ **모듈 내부 `await import`**(`lib/*-pdf.ts` 9개가 `import type { DocumentProps }` + 함수 안에서 동적 로드). **grep 결과를 소비처와 모듈 내부까지 역추적한 뒤 판정할 것** | 2026-08-13 전면 재검증 — mapbox·three·recharts·@react-pdf/renderer 4종 모두 완료 상태로 확인(§3 표 A·F·G·H·J 및 아래 §4 각 절). 이 함정으로 §4-G 진단이 실제로 틀렸다 |

> 인증이 HttpOnly 쿠키라는 사실은 **미들웨어/서버 컴포넌트가 요청 Cookie 헤더를 읽을 수 있음**을 의미한다(§6의 AuthGate 개선안 성립 근거). "클라이언트 전용이라 서버 활용 불가"는 틀린 전제.

---

## 3. 우선순위 통합 로드맵 · 이행 상태

영향도 × 구현 비용 기준. **P0 = 저비용·고효과(먼저)**, P1 = 고효과·중비용, P2 = 저우선/측정 선행.

**이행 현황 (2026-08-13 코드 실측)**: 18개 항목 중 **완료 10 · 조치 중 1 · 미착수 7**. 이 문서가 오랫동안 "진단만 완료, 구현 미착수"로 인용돼 왔으나 사실이 아니다.

| # | 우선순위 | 상태 | 개선안 | 축 | 예상 효과 | 비용 | 이행 근거 / 비고 |
|---|---|---|---|---|---|---|---|
| A | **P0** | ✅ 완료 | `RouteMap`(mapbox-gl+three) `next/dynamic({ssr:false})` — 3개 에이전트 공통 지목 | 번들 | 지도 미표시 페이지에서 ~350KB gzip 파싱 제거 | 소 | `schedule-basic-tab.tsx:29`, `military-permits-detail-panel.tsx:36` 둘 다 `dynamic(...)` |
| B | **P0** | ✅ 완료 | crew/fleet-schedule 타임라인 60초 tick을 `NowIndicatorLine`으로 격리 | 렌더 | O(크루×일수) 그리드 매분 리렌더 근본 차단 | 소~중 | `common/timeline-primitives.tsx` 에 `NowIndicatorLine` 신설, crew/fleet 타임라인 뷰가 사용 |
| C | **P0** | ✅ 완료 | 마스터 데이터 리스트 훅에 `staleTime 5~10분` 부여 | 네트워크 | 40+ 호출부 페이지이동 중복 왕복 제거 | 소 | aircraft·crew·passenger·company·heliport·waypoint·vip-type·route-segment-default 8종 전부 `staleTime: 10 * 60_000` |
| D | **P0** | ❌ 미착수 | `schedule-list-panel`의 `useNow()` tick 격리 (**전제 정정** — §5-D) | 렌더 | 비가상화 그리드 매분 재평가 제거 | ~~소~~ 중 | `schedule-list-panel.tsx:506` `useNow()` 그대로. 원안("자정 setTimeout 1회로 교체")은 **전제가 틀렸다** — `now` 는 `todayStr` 외에 경과 판정 3종에도 쓰인다 |
| E | **P0** | ✅ 완료 | `dashboard-refresh-bar`의 표시에 안 쓰는 1초 tick 제거 | 렌더 | 대시보드 상주 1Hz 리렌더 삭제 | 소 | `dashboard-refresh-bar.tsx` 에 `useNow` 호출 없음 |
| F | **P1** | ✅ 완료 | schedule 상세 탭 `next/dynamic` 지연 로딩 | 번들 | recharts+pdf 초기 청크 분리 | 중 | `schedule-detail-panel.tsx:115-130` — 무거운 **4탭(Fpl·Ofp·Wb·Briefing)** 만 dynamic. Basic/Ops/Crew/Pax 는 "패널 오픈 시 스켈레톤 4개 동시 깜빡임" 때문에 정적 유지(코드 주석에 근거 명시) |
| G | ~~P1~~ | ✅ 완료 (효과는 당초 진단보다 작음) | PDF `generateBlob` 콜백 내부 동적 `import()` | 번들 | **래퍼 모듈만 분리** — @react-pdf/renderer 자체는 애초에 초기 번들에 없었음 | 소 | wb·fpl·pax(2곳)·briefing·daily-flight-log·logbook·인증서 2종 = 8개 호출부가 `await import("@/lib/*-pdf")` 패턴. OFP 는 BE 서버 렌더로 전환돼 대상에서 빠짐. **당초 진단 오류는 아래 G 절 참조** |
| H | **P1** | ✅ 완료 | `WeekdayFlightTimeChart`(recharts) 대시보드 `next/dynamic` | 번들 | 랜딩 페이지 초기 청크에서 recharts 분리 | 소 | `common/weekday-flight-time-chart-lazy.tsx` 래퍼 신설, `dashboard/page.tsx:5` 가 이를 import |
| I | **P1** | ❌ 미착수 | AuthGate 전면 차단 → `middleware.ts` 1차 방어 + 낙관적 렌더 | SSR/CSR | 전 라우트 공통 순차 워터폴 제거 | 중~대 | `middleware.ts` 부존재(루트·`src/` 둘 다). ROI 는 여전히 최상 |
| J | **P1** | ✅ 완료 | `mapbox-gl.css` 전역 import 제거 → 지도 컴포넌트 로컬 이동 | 번들 | 지도 없는 페이지 critical CSS 경감 | 소 | `globals.css` 에서 제거됨. `route-map.tsx:5`·`heliports-detail-panel.tsx:45`·`waypoints-detail-panel.tsx:19` 로컬 import. **덤으로** heliports/waypoints 는 `import type mapboxgl` + `await import("mapbox-gl")` 런타임 지연까지 적용돼 §4 의 [Med] 항목도 해소 |
| K | **P1** | 🔶 조치 중 | duty-limits fan-out → BE 일괄 endpoint(임시: visibleCrew만) | 네트워크 | crew-schedule 진입 시 N콜 → 1콜 | 중(BE 필요) | `crew.ts:273` 주석대로 여전히 `useQueries` fan-out. `staleTime: 5 * 60_000` 로 재방문 비용만 완화된 상태. BE 일괄 endpoint 대기 |
| L | **P1** | ❌ 미착수 | charter-reservation 예약별 스케줄 N+1 → BE 집계 필드 | 네트워크 | 목록 첫 페인트 대량 병렬요청 제거 | 중(BE 필요) | `charter-reservation/page.tsx:97-98` 예약별 `fetchScheduleList` 그대로 |
| M | **P2** | ❌ 미착수 | detail-panel 29종 page.tsx에서 `next/dynamic` 전환 | 번들 | 리스트만 보는 사용자 초기 로드 경감 | 중 | `dynamic(.*detail-panel)` grep 여전히 0건 |
| N | **P2** | ❌ 미착수 | Pretendard 가변(2MB) → 실사용 4-weight static (**측정 선행**) | 번들 | preload 리소스 크기 축소 | 중 | `layout.tsx:17` `weight: "45 920"` 가변 유지. 측정 선행 조건도 미충족 |
| O | **P2** | ✅ 완료 | 대시보드 60초 invalidate 슬림화 + `visibilityState` 가드 | 네트워크 | 숨은 탭 폴링 차단, 마스터 무효화 제외 | 소 | `dashboard-refresh-bar.tsx` — 자동 invalidate 는 `scheduleKeys.all` 만, `visibilityState === "hidden"` skip + 복귀 시 1회 갱신. 수동 새로고침 버튼만 마스터 4종 전량 무효화 |
| P | **P2** | ❌ 미착수 | today-timeline-widget / ScheduleCard tick 격리·공유 | 렌더 | 위젯 파생계산·타이머 N+1 예방 | 소~중 | `today-timeline-widget.tsx:104` `useTimelineHeaderProps` 최상위 호출 유지, `schedule-card.tsx:78` 카드별 `useNow(60_000)` 유지 |
| Q | **P2** | ❌ 미착수 | resource/* prefetch-on-hover(LNB) + 서버 셸 패턴 일관화 | SSR/CSR | 마스터 페이지 진입 체감 지연 완화 | 중 | `app-lnb.tsx` 에 `prefetchQuery`/`onMouseEnter` 없음. 단 C(staleTime)로 재방문 비용은 이미 크게 줄어 우선도 하락 |
| R | **P2** | ✅ 완료 | `@next/bundle-analyzer` 도입(측정 인프라) | 측정 | 라우트별 실측 트리맵 확보 | 소 | `package.json` 의존성 + `next.config.ts:48-51` `ANALYZE=true` 게이트 |

> **남은 착수 순서 권고**: I(middleware — 미완 항목 중 ROI 최상) → D(전제 재설계 필요, 아래 §5-D 참조) → P → M → L·K(BE 의존) → Q → N(측정 선행). R 이 이미 도입됐으므로 **다음 작업은 `ANALYZE=true npm run build` 로 실측 기준선을 먼저 뽑고** 남은 번들 항목(M·N)의 실제 기여도를 확인한 뒤 판단하는 것이 맞다.

---

## 4. 번들 · 코드 분할 (초기 로드)

### ✅ [High] A. `RouteMap`(mapbox-gl + three.js) 정적 번들 — 3개 에이전트 공통 지목 (완료)
- **근거**: `route-map.tsx:4-6`(`import mapboxgl`, `import * as THREE`) → `schedule-basic-tab.tsx:16`(정적) → `schedule-detail-panel.tsx:70`(정적) → `schedule/page.tsx:9`. 동일하게 `military-permits-detail-panel.tsx:25-26`도 정적.
- **영향**: mapbox-gl(~150-200KB gzip) + three(`import * as THREE`라 트리쉐이킹 불가, 전체 코어) + WebGL 초기화 비용이 `/schedule`·`/resource/military-permits` 진입만으로 발생. 지도를 한 번도 안 봐도 지불. 저사양 CPU에서 파싱/JIT 웜업 부담 큼.
- **수정안**: 프로젝트에 이미 있는 `FplPdfViewer` 패턴 재사용.
  ```tsx
  // schedule-basic-tab.tsx / military-permits-detail-panel.tsx
  const RouteMap = dynamic(() => import("./route-map").then(m => m.RouteMap), {
    ssr: false,
    loading: () => <div className="h-[452px] animate-pulse bg-muted" />,
  });
  ```
  three.js는 named import 전환도 여지 있으나 `three` 패키지가 서브모듈로 잘 안 쪼개져 효과 제한적 — **dynamic이 핵심**.

### ✅ [High] F. schedule 상세 6개 탭이 무거운 라이브러리 5종을 한 청크에 응집 (완료 — 무거운 4탭 dynamic)
- **근거**: `schedule-detail-panel.tsx:67-73`이 Basic/Ops/Crew/Pax/Fpl/Wb/Briefing 탭 전부 정적 import. 각 탭이 route-map(A) / recharts(`schedule-wb-tab.tsx:45-50`) / @react-pdf/renderer 생성기(fpl·pax·briefing·wb)를 끌어옴.
- **영향**: 목록에서 아이템 1개 클릭 시 6개 탭 중 1개, PDF는 버튼 클릭 시에만 필요한데 전부가 `/schedule` 청크에 합류.
- **수정안**: 각 탭을 `next/dynamic({ ssr:false, loading: <TabSkeleton/> })`로. Radix `Tabs`의 `forceMount` 미사용 확인 시 비활성 탭 미마운트 보장.

### ✅ [High] G. PDF Blob **생성기**(@react-pdf/renderer) 9개 호출부 정적 import (이번 정리에서 조치)
- **근거**: `generateWbManifestPdfBlob`(schedule-wb-tab.tsx:50), `generateFlightplanPdfBlob`(schedule-fpl-tab.tsx:75), `generatePaxManifestPdfBlob`(schedule-pax-tab.tsx:68), `generateBriefingPdfBlob`(schedule-briefing-tab.tsx:59), `generateOfpPdfBlob`(ofp-overlay.tsx:31), `generateDailyFlightLogPdfBlob`(daily-flight-log-overlay.tsx:63), `generateAircraftLogbookPdfBlob`(fleet-schedule-detail-panel.tsx:47), 인증서 2종(crew-schedule-detail-panel.tsx:67-73).
- **대조**: "PDF를 **보는**" react-pdf 뷰어는 13개 detail-panel에서 이미 `next/dynamic` 분리됨. "PDF를 **만드는**" @react-pdf/renderer(fontkit+yoga 내장, 무거움)만 정적으로 남음.

> **⚠️ 위 진단은 틀렸다 (2026-08-13 정정).** 호출부가 정적 import 하던 것은 `@react-pdf/renderer` 가 아니라
> `lib/*-pdf.ts` 라는 **25~30줄짜리 얇은 래퍼 모듈**이다. 그 래퍼는 이미 함수 내부에서
> `Promise.all([import("@react-pdf/renderer"), import(".../document")])` 로 무거운 것을 전부 지연 로드하고 있었다(§7 참조).
> 즉 **@react-pdf/renderer 는 애초에 초기 번들에 없었고**, 이번 조치의 실제 효과는 래퍼 모듈과 그 타입 참조를 청크에서 빼는 정도다.
> 정적 `import` 문 존재만으로 "코드 분할 미착수" 를 판정하면 안 된다 — 소비처와 모듈 내부까지 역추적해야 한다.
> 같은 함정의 일반형과 전면 재검증 결과는 **§2 "분석 전 정정된 전제"** 마지막 행 참조.
> 조치 자체는 나머지 8개 호출부와 패턴을 통일하는 의미가 있어 되돌리지 않는다.

- **수정안**: `generateBlob` prop을 async로 감싸 내부 동적 import. `lib/*-pdf.ts`는 이미 `type` import로 타입 분리돼 있어 런타임 import만 지연하면 타입 안전 유지.
  ```tsx
  generateBlob={async () => {
    const { generateWbManifestPdfBlob } = await import("@/lib/wb-manifest-pdf");
    return generateWbManifestPdfBlob(previewData);
  }}
  ```

### ✅ [High] H. `WeekdayFlightTimeChart`(recharts)가 대시보드(랜딩) 초기 번들에 포함 (완료)
- **근거**: `dashboard/page.tsx:5,52` 정적 import → `weekday-flight-time-chart.tsx:4-13` recharts 정적. crew/fleet-schedule 상세에서도 정적 사용.
- **수정안**: `dynamic(..., { loading: <Skeleton/> })`. recharts는 window 접근 없어 `ssr:false` 불필요.

### ✅ [Med] J. `mapbox-gl.css` 전역 import — 지도 없는 페이지도 critical CSS 부담 (완료)
- **근거**: `globals.css:3` `@import "mapbox-gl/dist/mapbox-gl.css";` (전 라우트). `route-map.tsx:5`에서 컴포넌트 레벨 중복 import도 존재.
- **영향**: CSS는 렌더 블로킹. 로그인/설정/문서 목록 등 지도 없는 페이지 첫 페인트 지연.
- **수정안**: globals.css 3행 제거, 지도 컴포넌트(route-map, heliports/waypoints detail)에만 로컬 import. dynamic 컴포넌트로 지연되면 CSS도 해당 청크와 함께 지연.

### ✅ [Med] resource/heliports·waypoints detail-panel mapbox-gl 정적 import (완료 — `await import("mapbox-gl")` 런타임 지연 적용)
- **근거**: `heliports-detail-panel.tsx:43`, `waypoints-detail-panel.tsx:18` 정적. 목록 진입만으로 mapbox 로드(지도는 항목 선택 후 표시).
- **수정안**: 지도 렌더부를 `*-map.tsx`로 추출 후 `next/dynamic({ssr:false})`.

### ❌ [Med] M. detail-panel 29종 전량 page.tsx 정적 import (구조적) — 미착수
- **근거**: 전 모듈 `dynamic(.*detail-panel)` grep 0건. 예: `resource/fleet/page.tsx:10`, `schedule/page.tsx:9`.
- **영향**: List-Detail 패턴에서 상세는 "선택 시에만" 필요한데 리스트와 같은 청크에 번들.
- **수정안**: 각 page.tsx에서 `dynamic(() => import(...).then(m => m.XxxDetailPanel), { ssr:false, loading: <Skeleton/> })`. 조건부 렌더(`selectedItem || isCreating`)와 자연 결합. schedule/heliports/waypoints/military-permits 등 무거운 하위 트리 우선.

### ❌ [Med] N. Pretendard 가변 폰트 2MB, 실사용 weight 4종 (측정 선행) — 미착수
- **근거**: `layout.tsx:13-18` `localFont({ weight: "45 920" })`, 실측 2,057,688 bytes. 코드 스캔상 사용은 400/500/600/700 4종에 집중(font-black 3회·font-light 1회 예외).
- **영향**: `next/font/local`이 2MB를 최우선 preload → JS 청크·API와 대역폭 경쟁. display:swap이라 blocking은 아니나 FOUT 재레이아웃 비용.
- **수정안**: static 4-weight 파일로 교체 검토. **단, 가변 2MB vs static 4종 합산 용량을 실측 비교하고 font-black/light 폴백 확인 후 결정. 측정 없이 적용 금지.**

### [Low] optimizePackageImports / removeConsole — 실익 낮음
- lucide-react·date-fns·recharts는 Next 기본 처리(§2). `compiler.removeConsole`는 console 사용 5건뿐이라 번들 기여 무시 수준(위생 목적만).

### [Low] PDF용 TTF 폰트(5.3MB) 캐시 — 인프라 점검
- `public/fonts/Pretendard-*.ttf`(합 5.3MB)는 이미 PDF 렌더 시점 지연 fetch. 코드 아닌 **nginx `Cache-Control: public, max-age=31536000, immutable`** 설정 확인 항목.

---

## 5. 런타임 렌더링 (리렌더 · 폴링)

> 전제: React Compiler는 **prod 빌드에서만** 활성. 아래는 컴파일러가 못 잡는 **구조적** 문제이며, dev 모드에서는 메모화 자체가 없어 그대로 발생한다.

### ✅ [High] B. crew/fleet-schedule 타임라인 60초 tick이 O(크루×일수) 그리드 전체 리렌더 (완료)
- **근거**: `crew-schedule-timeline-view.tsx:232-236`, `fleet-schedule-timeline-view.tsx:434-438` — `setInterval(() => setNow(new Date()), 60_000)`을 최상위 state로. 30일 모드 기준 크루/기체 수 × 30일 셀 전체가 이 컴포넌트 안에서 인라인 빌드(`schedulesByCrew` 재구성, `sortedCrew` 재정렬, 셀마다 `computeConnectedFlights` 재호출).
- **영향**: `now`는 "오늘 칸 현재시각 세로선"에만 필요한데 전체 그리드가 매분 재평가. 조직이 클수록 프레임 드랍.
- **수정안**: `now` tick을 오늘 컬럼에 절대배치되는 소형 `NowIndicatorLine` 컴포넌트로 격리, 부모 `now` state 제거. 컴파일러 유무와 무관하게 구조적으로 안전.

### [High] D. `schedule-list-panel`의 `useNow()`가 비가상화 그리드 매분 재평가 — **미착수, 전제 정정됨**
- **근거**: `schedule-list-panel.tsx:506` `const now = useNow();`(60초)가 최상위 state. 그리드/데이트 뷰는 `group.schedules.map()` 3중 중첩 **전건 비가상화 렌더**(카드뷰만 페이지네이션). 여기까지는 여전히 유효하다.
- **정정 (2026-08-13)**: 원문의 "`now` 가 `todayStr`(하루 1회 변경)에만 쓰인다"는 **사실이 아니다**. 실측하면 `now` 는 네 곳에서 쓰인다:
  - `:508` `todayStr` 산출 (하루 1회 변경)
  - `:768`·`:1010` `isDepartureOverdue(schedule, now)` — 출발 경과 판정
  - `:769`·`:1011` `isArrivalOverdue(schedule, now)` — 도착 경과 판정
  - `:771`·`:1178` `isConfirmationOverdue(schedule, now)` — 확정 지연 판정

  이 셋은 **분 단위로 실제 값이 바뀌는 판정**이므로, "자정 setTimeout 1회로 교체"하면 경과·지연 배지가 최대 24시간 동안 갱신되지 않는 **기능 회귀**가 된다.
- **수정안(재설계)**: 최상위 tick 자체를 없애는 대신 **판정을 리프로 내린다** — `todayStr` 은 자정 setTimeout 으로 분리하고, 세 개의 `isXxxOverdue` 판정은 각 행(또는 배지) 리프 컴포넌트가 자체 tick 을 구독해 계산하도록 옮긴다. 다만 이는 P-2(`ScheduleCard` 카드별 타이머 N+1)와 정면으로 충돌하므로, **tick 을 공급하는 경량 Context 를 먼저 만들고 D 와 P 를 한 번에 처리**하는 것이 맞다. 비용은 원안의 "소"가 아니라 "중".

### ✅ [Med] E. `dashboard-refresh-bar` 표시에 안 쓰는 1초 tick (완료)
- **근거**: `dashboard-refresh-bar.tsx:28` `useNow(1_000)` 후 `void now;` — 표시 문자열은 `lastRefreshed` 기준이라 `now`는 화면에 무영향인데 초당 setState+리렌더. document.hidden 가드 없음.
- **수정안**: `useNow(1_000)` 제거.

### ❌ [Med] P-1. `today-timeline-widget` 60초 tick이 위젯 전체(쿼리 파생값) 리렌더 — 미착수
- **근거**: `today-timeline-widget.tsx:104-107`가 `useTimelineHeaderProps` 호출 → 내부 `today-timeline-view.tsx:31-57` `useNowMinutesInRange`의 60초 interval 흡수. `dayFlights`/`nightCount`/`companyLookup`/`crewLookup` 파생값(119-125행)까지 매분 재실행.
- **수정안**: `useTimelineHeaderProps`를 `TimelineHeaderBar` 감싸는 헤더 전용 소형 컴포넌트로 이동해 tick 격리.

### ❌ [Med] P-2. `ScheduleCard` 카드마다 독립 `useNow(60_000)` (타이머 N+1) — 미착수
- **근거**: `schedule-card.tsx:66` — 카드 1개당 별도 setInterval+state. 부모(list-panel)도 자체 tick → 부모 1 + 카드 N개 총 N+1 타이머.
- **수정안**: 부모 `now`를 prop으로 전달, 카드 자체 타이머 제거. (D 수정과 병행해야 "부모 통째 리렌더"까지 해소. 이상적으로는 배지 필요 카드에만 tick 공급하는 경량 Context.)

### [Low] SessionCountdown 앱 전역 1초 tick
- **근거**: `session-countdown.tsx:65` `setInterval(tick, 1000)` — 헤더 상시 마운트, document.hidden 가드 없음. 비용 자체는 낮음.
- **수정안(선택)**: 만료 5분 이내만 1초, 그 외 분 단위 계단식.

### [양호] 폴링 3종은 안전
- `admin-sessions.ts:24`, `event-logs.ts:40`, `transaction-logs.ts:93` 모두 `refetchIntervalInBackground:false`(탭 비활성 자동 정지). `PaginatedList`/`PaginatedDataTable`(pageSize 20) 슬라이스 페이지네이션이라 DOM 노드 제한 — 별도 가상화 불필요.

---

## 6. 네트워크 · 데이터 페칭

### ✅ [High] C. 마스터 데이터 리스트 staleTime 부재 (전역 30초로 방치) (완료)
- **근거**: `aircraft.ts:73`, `crew.ts:138`, `passenger.ts:65`, `company.ts:52`, `heliport.ts:97`, `waypoint.ts:51`, `vip-type.ts:45`, `route-segment-default.ts:55` — 모두 staleTime 미지정(전역 30s 상속). 유일하게 `enums.ts:25`만 `Infinity`.
- **영향**: 이 목록들은 도메인 콤보박스·모든 documentation·schedule 탭 등 40+ 지점에서 재사용되는 준정적 데이터인데 30초마다 stale → 페이지 이동·리마운트마다 재요청. 테더링에서 중복 왕복 누적.
- **수정안**: 훅 내부 기본값에 `staleTime: 5~10 * 60_000`, `gcTime: 30 * 60_000`. 훅당 한 줄로 전 호출부 수혜. (enums처럼 완전정적 아니므로 Infinity 대신 5~10분)

### 🔶 [High] K. 승무원 근무한도 fan-out — crew 수만큼 병렬 N콜 (이번 정리에서 조치 중)
- **근거**: `crew.ts:249` `useCrewDutyLimitsSummary`가 `useQueries`로 `ids.map(id => fetch)`. `crew-schedule-timeline-view.tsx:1092-1095`에서 전체 crew.employeeNo fan-out → 크루 30명=30개 병렬 GET. 네트워크 동시성 + N번 setState 커밋이 메인 스레드 점유.
- **수정안**: BE 일괄 endpoint `GET /crew-members/duty-limits-summary`(코드 주석에 이미 계획됨 — `report-be` 정식화). 임시로는 **가시 크루(visibleCrew)만** fan-out하거나 응답 도착 후 단일 state 배치 merge로 커밋 횟수 축소.

### ❌ [High] L. charter-reservation 예약별 스케줄 N+1 — 미착수
- **근거**: `charter-reservation/page.tsx:95-101` — 예약 목록 수신 후 예약 1건당 `fetchScheduleList({reservationContractId})` 병렬 발사(BE `{}` 목록이 페이지네이션에 잘려 부득이). 예약 50건=50요청.
- **수정안**: reservation 목록 응답에 "스케줄 카운트/요약 필드" 포함을 BE에 요청. 임시로 보이는 페이지 분량만 fan-out.

### ✅ [Med] O. 대시보드 60초 invalidate가 마스터까지 갱신 + 백그라운드 미정지 (완료)
- **근거**: `dashboard-refresh-bar.tsx:30-47` — `window.setInterval(invalidate, 60_000)`이 schedule/aircraft/crew/heliport `.all` 전부 무효화. `setInterval`이라 RQ의 `refetchIntervalInBackground:false` 안전장치를 안 탐 → 숨은 탭도 계속 요청.
- **수정안**: (a) invalidate 대상을 실제 변하는 `scheduleKeys.all`로 한정(aircraft/crew 제외), (b) `document.visibilityState==='hidden'` 시 skip.

### [Med] backend-status 전역 상시 폴링
- **근거**: `backend-status.tsx:48-51` — `refetchInterval:30_000`, `refetchOnWindowFocus:true`, `staleTime:0`. 레이아웃 상주라 전 페이지에서 분당 2회 `/systeminfo`(포커스 복귀 시 추가). 상시 트래픽 중 유일하게 전역.
- **수정안**: 주기 60s로 완화, 오프라인 감지 시에만 짧게.

### [Med] 브리핑 조회 2단 워터폴
- **근거**: `schedule.ts:649-658` `useBriefing` — scheduleDetail 응답의 `briefingSheetId`를 얻어야 브리핑 GET 발사(직렬). 저대역폭에서 RTT 2배. (FPL·W&B는 scheduleId 직접 조회라 워터폴 없음)
- **수정안**: BriefingSheet를 scheduleId 직접 조회로 전환(BE `GET /briefing-sheets?scheduleId=` 지원 시).

### [Med] 승무원 시간 집계 3분할 병렬
- **근거**: `crew.ts:202-214` `useFlightHoursWindowed`가 WEEK/MONTH/YEAR 3콜. crew 상세는 여기에 airborne·duty·photo·list 더해 크루 1명 선택 시 6~7요청.
- **수정안**: BE window 파라미터로 3구간 일괄 반환.

### [Low] 페이지네이션 미사용 전량 수신
- **근거**: 대부분 `useXxxList({})` 전량 수신. `fetchScheduleList`는 page/size 지원(schedule.ts:115)하나 호출부 `{}`. 현재 데이터량엔 경미하나 누적 시 payload 선형 증가.
- **수정안**: 콤보박스·그리드 표시분에 `size` 지정 + 서버 검색(`useHeliportSearch` 패턴). 단기 우선순위 낮음.

### [양호] 중복 요청 방지·lookup 재설계
- 동일 파라미터 `useAircraftList({})` 등은 queryKey 일치로 RQ 자동 중복 제거. `useRouteSegmentDefaultLookup`(route-segment-default.ts:74)이 404 유발 `/lookup` 대신 목록 캐시 공유로 재설계된 것도 양호.

---

## 7. 상세 페이지 · PDF (29개 detail-panel 전수 점검)

> 전수 점검 완료: documentation 12 + resource 10 + schedule/crew-schedule/fleet-schedule/charter-reservation/event-logs/transaction-logs/setting(users·roles) = **29개**. (setting sessions/system/user-settings는 detail-panel 없는 단일 폼 — 코드 확인으로 제외 재확인)

핵심 발견은 §4(번들)와 중복 수렴한다:
- **지도(mapbox+three) 정적 번들링** = §4-A, J, resource 항목. schedule-basic-tab / military-permits / heliports / waypoints 4곳.
- **detail-panel 29종 정적 import** = §4-M.
- **PDF 생성기 정적 import** = §4-G.

### [양호] PDF **뷰어**·**대부분의 생성 파이프라인**은 이미 lazy
- react-pdf 뷰어(`FplPdfViewer`)는 13개 detail-panel에서 `next/dynamic({ssr:false})` 분리(예: `fpl-detail-panel.tsx:26`). `PdfPreviewDialog` 내부 pdfjs-dist도 지연.
- `lib/*-pdf.ts` 8종은 `Promise.all([import("@react-pdf/renderer"), import(".../document")])` 구조로 다이얼로그 open 시점에만 fetch. **지침 `docs/9-style-guide.md §7`이 잘 지켜짐.**
- 결론: **PDF 자체는 병목 아님**. 마지막으로 남았던 §4-G(생성기 호출부 정적 import)도 이번 정리에서 조치돼 **PDF 축은 전부 lazy** 가 됐다.

### [Low] FplPdfViewer dynamic 래퍼가 13개 파일에 중복 선언
- 동일 보일러플레이트 복붙. webpack이 같은 청크로 병합하므로 **번들 중복 없음**(런타임 영향 미미). 유지보수 관점에서만 `common/lazy-fpl-pdf-viewer.tsx`로 공통화 권장(오버엔지니어링 방지상 필수 아님, 관련 작업 시 정리).

### [Low] SearchableCombobox 가상화 없음
- `searchable-combobox.tsx:103` 전량 렌더(`max-h-60` CSS 스크롤). Radix Popover는 open 시에만 마운트, 현재 마스터 규모(수백 이하)라 체감 저하 낮음. **수천 건 규모 도달 시** `react-window` 재검토(현재는 미리 도입 금지).

### [양호] W&B 계산 무겁지 않음
- `wb-calculator.ts:128` `calculateWb`는 고정 10행 O(1) 산술 + 수십 점 point-in-polygon. 조치 불필요.

---

## 8. SSR / CSR 경계 · 하이드레이션

### 페이지별 현황·권장

| 라우트 | 현재 | 권장 | 근거 |
|---|---|---|---|
| `/dashboard` | page는 서버 컴포넌트(양호), 위젯은 client+useQuery | 구조 유지 + AuthGate 완화 | 실시간 KPI라 CSR 타당, 병목은 인증 게이트 |
| `/schedule` | 전체 client | 유지 + RouteMap dynamic(§4-A) | 리스트-디테일 인터랙션이 페이지 전반 |
| `/crew-schedule`·`/fleet-schedule` | 전체 client, 쿼리 병렬 | 유지 | 타임라인 인터랙션, 워터폴 없음 |
| `documentation/*` | layout client(zustand), page client | 유지 | 상세패널이 zustand로 layout과 결합 |
| `resource/*` | layout 서버(양호), page client fetch | prefetch-on-hover 검토(§Q) | 준정적 마스터, 전면 RSC는 과설계 |
| `setting/users`·`event-logs`·`transaction-logs` | 서버 셸 + RequirePermission + `-page-client` | **이 패턴을 타 도메인에 표준화** | 이미 절반 적용된 좋은 분리 |
| `/login` | 서버 셸 + LoginForm client 격리 | 유지(모범) | 유일한 "정적 셸 + 좁은 client" |

### ❌ [High] I. AuthGate가 인증 확정 전 전체 트리를 스피너 뒤로 차단 — 미착수 (남은 항목 중 ROI 최상)
- **근거**: `auth-gate.tsx:15-21` — `!isReady || !isAuthenticated`면 children 미렌더. `auth-provider.tsx:72-101` — `fetchMe()` 완료 후에만 `isReady=true`.
- **영향**: (main) 전체가 이 게이트 아래 → **하이드레이션 → fetchMe 왕복 → 페이지 마운트 → 페이지 useQuery 시작**의 순차 2단 워터폴이 모든 페이지에서 반복. 저사양 CPU(느린 파싱) + 고지연 네트워크에서 곱으로 증가. dashboard가 서버 컴포넌트여도 이 이점이 무효화.
- **수정안**: (§2 정정대로 인증이 HttpOnly 쿠키라 성립)
  1. `middleware.ts` 신설 — **쿠키 존재 여부만**으로 미인증 요청을 edge에서 `/login` 즉시 redirect(`request.cookies.get("access_token")` 존재 확인만, 값 검증은 BE `/auth/me` 유지). 완전 비로그인은 클라 JS 실행 없이 리다이렉트 → 스피너 소멸.
  2. 로그인 사용자는 AuthGate 유지하되 **children 낙관적 선렌더** 후 `fetchMe` 실패 시에만 되돌림 → 각 페이지 useQuery가 AuthGate 완료를 안 기다리고 병렬 시작.
- **ROI 최상의 단일 변경**. 단 미들웨어 인증은 보안 회귀 위험이 있으니 E2E(쿠키/가드) 통과 검증 병행.

### [Med] 루트 layout `cookies()` 호출로 전체 앱 동적 렌더링 강제
- **근거**: `layout.tsx:36` `(await cookies()).get("lang")` — 트리 전체가 매 요청 동적 렌더(정적 프리렌더/Full Route Cache 불가).
- **판단**: 언어 FOUC 방지라는 목적이 타당하므로 **제거 비권장**(의도적 트레이드오프). 향후 정적 페이지 추가 시 별도 route group 분리 필요함만 인지.

### ❌ [Med] Q. resource/* 마스터 데이터 매 진입 client fetch (서버 프리페치 가능하나 미적용) — 미착수
- **근거**: `resource/*/page.tsx` 전부 `useXxxList()` client mount 후 fetch. layout은 서버지만 children은 client, prefetch 없음.
- **현실적 대안**(전면 RSC prefetch는 BE origin·쿠키 포워딩 래퍼 필요 → 현재 없음, 과설계): (1) LNB Link `onMouseEnter`에 `queryClient.prefetchQuery` **prefetch-on-hover**, 또는 (2) AuthGate 완화(§I) 이후 각 리스트 쿼리 조기 시작만으로도 체감 개선.

### [Low] PageHeader가 정적 텍스트인데 client (`useLanguage()` 때문)
- 대부분 페이지가 이미 client라 절감 미미. layout이 서버인 resource/setting에서만 약간 여지 있으나 즉시 토글 요구사항상 정당한 트레이드오프. 개선 불필요.

### [양호] `force-dynamic` 오용 없음
- 유일 사용처 `app/api/[...path]/route.ts:18`은 BE 프록시 catch-all이라 정당.

---

## 9. 측정 인프라 — ✅ 도입 완료 (R)

`@next/bundle-analyzer` 는 **설치·배선 완료**다(`package.json` devDependency, `next.config.ts:48-51` 에서 `ANALYZE === "true"` 일 때만 활성).

```bash
ANALYZE=true npm run build   # Next 16 기본 빌드는 webpack이라 analyzer 그대로 호환
```
**아직 안 한 것은 "실행"이다** — 라우트별 실측 트리맵을 뽑은 기록이 없다. §3 의 남은 번들 항목(M·N)은 이 실측 없이는 우선순위를 확정할 수 없으므로, `/schedule`·`/dashboard`·`/documentation/*` 라우트별 client 청크 gzip 기여도를 먼저 확인하고 §4 우선순위를 재조정한다.

**측정 없이 추정한 라우트별 상위 기여 라이브러리**(정성적):

| 순위 | 라이브러리 | 핵심 라우트 |
|---|---|---|
| 1 | mapbox-gl | /schedule, /resource/heliports, /resource/waypoints |
| 2 | three (`import * as`) | /schedule |
| 3 | @react-pdf/renderer(생성기) | /schedule(4종), /crew-schedule(2종), /fleet-schedule |
| 4 | pdfjs-dist(react-pdf) | 13개 문서(이미 dynamic, 영향 낮음) |
| 5 | recharts | /dashboard, /schedule(W&B), crew/fleet-schedule |

---

## 10. BE 협조 필요 항목 (`report-be` 정식화 대상)

| 항목 | 요청 내용 | 관련 |
|---|---|---|
| duty-limits 일괄 | `GET /crew-members/duty-limits-summary` (전체/범위 크루 일괄) | §6-K |
| reservation 집계 | reservation 목록 응답에 스케줄 카운트/요약 필드 포함 | §6-L |
| briefing 직접 조회 | `GET /briefing-sheets?scheduleId=` (detail 선행 제거) | §6 워터폴 |
| flight-hours 일괄 | window 파라미터로 WEEK/MONTH/YEAR 일괄 반환 | §6 3분할 |

---

## 11. 문서 정정 필요

- ✅ **해소됨 (2026-08-13 확인)**: `docs/4-project-structure.md` 의 "토큰은 `src/lib/auth/token-storage.ts`가 localStorage로 관리한다" 서술은 v2.0.0 개정에서 정정됐다 — 현재는 `:435` "인증: HttpOnly 쿠키 자동 포함 (FE 코드 접근 불가)", `:542` "토큰은 HttpOnly 쿠키로 자동 관리된다" 로 실제와 일치한다.

---

## 부록: 분석 방법

5개 전문 서브에이전트 병렬 분석 → 팀장 교차 검증 종합:

| 에이전트 | 담당 축 | 주요 산출 |
|---|---|---|
| nextjs-developer | 번들·코드 분할 | §4, §9 |
| frontend-developer | 런타임 렌더링·폴링 | §5 |
| general-purpose | 네트워크·페칭 | §6, §10 |
| frontend-developer | 상세 페이지·PDF 전수 | §7 |
| nextjs-developer | SSR/CSR 경계 | §8 |

교차 검증으로 확정한 사실: (1) RouteMap 지연로딩은 3개 에이전트 독립 지목 → 최우선. (2) duty-limits N+1은 네트워크·렌더 양쪽에서 지목. (3) 인증 HttpOnly 쿠키는 코드 직접 확인으로 정정. (4) three.js transaction-logs 사용설은 오류로 정정.
