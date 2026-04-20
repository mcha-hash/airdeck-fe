# 백엔드 API 연동 체크리스트 (Backend Sync)

| 항목        | 내용                                            |
| ----------- | ----------------------------------------------- |
| 버전        | 1.0.0                                           |
| 작성일      | 2026-04-17                                      |
| 작성자      | junghoon                                        |
| 백엔드 베이스 URL | `http://192.168.0.16:8093`                |
| Swagger     | `/swagger-ui/index.html` · 스펙 `/api-docs`     |
| 인증        | Keycloak SSO (FE에서 직접 토큰 수령 → BE에 Bearer 전달) |
| 데이터 패칭 | TanStack Query                                  |
| 타입 생성   | `openapi-typescript` 자동 생성                  |

### 참조

- [PRD](./2-prd.md)
- [프로젝트 구조](./4-project-structure.md) — 환경 변수 정의는 **9.1 환경 변수** 섹션 참조
- [실행계획](./7-execution-plan.md)

---

## 사용 방법

- 작업을 시작하면 해당 항목의 `[ ]` 를 `[x]` 로 변경.
- 구현(Impl) / 테스트(Test) 항목을 분리. **둘 다 체크되어야 완료.**
- BE 스펙 변경 시 가장 먼저 `npm run gen:api` 재실행하여 `src/types/api.ts` 동기화.
- 테스트는 `Jest + React Testing Library` 사용, 컴포넌트/모듈이 위치한 디렉터리 하위 `__test__/*.test.ts(x)` 로 작성 (CLAUDE.md 지침).

---

## Phase 0 — 인프라 구축

### 0.1 의존성 설치
- [x] Impl: `@tanstack/react-query`, `@tanstack/react-query-devtools` 설치
- [x] Impl: `keycloak-js` 설치
- [x] Impl: dev 의존성으로 `openapi-typescript` 설치
- [x] Test: `npm run dev` 정상 부팅 확인

### 0.2 환경변수
> 변수 정의·관리 정책은 [프로젝트 구조 9.1](./4-project-structure.md#91-환경-변수) 참조.

- [x] Impl: 루트에 `.env` 생성 (변수 표의 모든 키 포함)
- [x] Impl: 루트에 `.env.local` 생성 (개인 머신 오버라이드용, 비어 있어도 무방)
- [x] Impl: 루트에 `.env.example` 생성 (git 커밋용 템플릿)
- [x] Impl: `.gitignore` 에 `!.env.example` 예외 추가 — `.env`/`.env.local` 만 추적 제외, 템플릿은 추적
- [ ] Impl: Keycloak 실제 값(URL/realm/client-id) 수령 후 `.env` 갱신
- [x] Test: `process.env.NEXT_PUBLIC_API_BASE_URL` 값이 빌드 시 주입되는지 console 확인

### 0.3 OpenAPI 타입 자동 생성
- [x] Impl: `package.json` scripts 추가 — `"gen:api": "openapi-typescript http://192.168.0.16:8093/api-docs -o src/types/api.ts"`
- [x] Impl: 실행하여 `src/types/api.ts` 재생성 (2026-04-20, 6,323 라인 — BE 응답 래퍼 제거 반영)
- [x] Impl: BE 응답 구조 단순화 반영 — `ApiResponse<T>`/`PageResponse<T>` 래퍼 제거, 목록은 `T[]` 로 직접 반환. `src/lib/api/client.ts` 에서 unwrap 로직 제거(`request` 만 유지, `requestPage`·`getPage` 삭제). 서비스(aircraft/heliport/crew/passenger/company) list 시그니처를 `Promise<T[]>` 로 변경, `page/size/sort/direction` 파라미터 제거. 리소스 페이지 5종에서 pagination state/UI 제거.
- [x] Test: `import type { components } from "@/types/api"` 컴파일 통과 확인 (`npx tsc --noEmit`)

### 0.4 Keycloak 클라이언트 (`src/lib/keycloak.ts`)
- [x] Impl: 싱글턴 인스턴스 export, SSR 가드 처리 (브라우저에서만 init)
- [x] Impl: `init({ onLoad: 'check-sso', pkceMethod: 'S256', silentCheckSsoRedirectUri })`
- [x] Impl: `public/silent-check-sso.html` 추가
- [x] Impl: `getToken()`, `ensureFreshToken(minValidity=30)` 헬퍼
- [x] Test: `__test__/keycloak.test.ts` — `ensureFreshToken` 만료 임박 시 `updateToken` 호출 mock 검증

### 0.5 Auth Provider (`src/components/providers/auth-provider.tsx`)
- [x] Impl: 앱 부팅 시 Keycloak init, 미인증이면 `keycloak.login()` 강제 리다이렉트
- [x] Impl: `useAuth()` 훅 — `{ user, token, logout }` 반환
- [x] Impl: `/api/v1/auth/me` 로 사용자 정보 조회하여 컨텍스트에 저장
- [x] Test: `__test__/auth-provider.test.tsx` — 인증 상태별 렌더링 분기

### 0.6 API 클라이언트 (`src/lib/api/client.ts`)
- [x] Impl: fetch 래퍼 — `baseURL` 주입, 매 요청 전 `await ensureFreshToken()` → `Authorization: Bearer` 자동 부착
- [x] Impl: 응답은 BE 가 래핑 없이 데이터 본문을 직접 반환하므로 언래핑 로직 없이 `request` 만 제공
- [x] Impl: 에러 처리 — 4xx/5xx 토스트(`sonner`), 401 → `keycloak.login()` 재호출
- [x] Impl: 공용 타입 `src/lib/api/types.ts` (`ApiError` 만)
- [x] Test: `__test__/client.test.ts` — Bearer 헤더 부착, JSON/배열 반환, 401 분기, 쿼리 파라미터

### 0.7 TanStack Query Provider (`src/components/providers/query-provider.tsx`)
- [x] Impl: `QueryClient` 기본 옵션 — staleTime 30s, retry 1, refetchOnWindowFocus false
- [x] Impl: Devtools 마운트 (개발 모드에서만)
- [x] Impl: `src/app/layout.tsx` 에서 `AuthProvider` → `QueryProvider` 순으로 감싸기
- [x] Test: `__test__/query-provider.test.tsx` — 자식 컴포넌트에서 `useQuery` 동작 확인

### 0.8 Services 디렉터리 규칙
- [x] Impl: `src/services/<domain>.ts` 패턴 정립 (query/mutation 함수 + 키 팩토리) — `src/services/README.md` 참조
- [x] Impl: 키 팩토리 컨벤션 문서화 (예: `aircraftKeys.list(params)`, `aircraftKeys.detail(id)`)

---

## Phase 1 — 자원(마스터데이터)

### 1.1 기체 (`aircraft-controller`, 5 EP) — `/api/v1/aircraft` (BE 실경로)
- [x] Impl: `src/services/aircraft.ts` — list/detail/create/update/delete + 키 팩토리 (list 는 `Promise<Aircraft[]>`)
- [x] Impl: `src/app/(main)/resource/fleet/page.tsx` mock import 제거 → `useAircraftList`
- [x] Impl: 카드/필터/상세 컴포넌트 데이터 소스 교체 (`AircraftResponse`/`AircraftRequest` 기반)
- [x] Impl: 생성/수정 폼 mutation 연결 + `aircraftKeys.lists()` invalidate
- [x] Impl: 로딩/에러/빈 상태 표시 (`data-testid` 로 검증 가능)
- [x] Test: `services/__test__/aircraft.test.ts` — 응답 매핑, 키 팩토리 (6건)
- [x] Test: `resource/fleet/__test__/page.test.tsx` — 목록 렌더, 에러, mutation 후 refetch (3건)

### 1.2 헬기장 (`heliport-controller`, 10 EP) — `/api/v1/heliports`
- [x] Impl: `src/services/heliport.ts` — list/detail/search/CRUD/clearance 서브리소스 (+ 키 팩토리)
- [x] Impl: 페이지/카드/필터/상세 mock → API 교체 (`HeliportResponse` 기반)
- [x] Impl: 검색 자동완성(`/heliports/search`) 훅 — `useHeliportSearch`
- [x] Impl: 인가(clearance) 추가/삭제 mutation (업데이트 서비스도 제공)
- [x] Test: `services/__test__/heliport.test.ts` (6건)
- [x] Test: 페이지 골든패스 + 에러 상태 (2건)

### 1.3 승무원 (`crew-controller`, 8 EP) — `/api/v1/crew-members`
- [x] Impl: `src/services/crew.ts` — list/detail/CRUD/availability/flight-hours/deactivate + 키 팩토리
- [x] Impl: 자원 페이지 mock → API (`CrewMemberResponse` 기반)
- [x] Impl: 비활성화(`PATCH /deactivate`) mutation — `useDeactivateCrew`
- [x] Test: `services/__test__/crew.test.ts` (5건) — deactivate reason 쿼리 검증 포함
- [x] Test: 페이지 목록 로드 + empty 상태 (2건)

### 1.4 탑승객 (`passenger-controller`, 5 EP) — `/api/v1/passengers`
- [x] Impl: `src/services/passenger.ts` — list/detail/CRUD + 키 팩토리
- [x] Impl: 페이지/카드/필터/상세 mock → API (`PassengerResponse` 기반)
- [x] Test: `services/__test__/passenger.test.ts` (3건)
- [x] Test: 페이지 골든패스 (1건)

### 1.5 거래처 (`company-controller`, 5 EP) — `/api/v1/companies`
- [x] Impl: `src/services/company.ts` — list/detail/CRUD + 키 팩토리
- [x] Impl: 페이지/카드/필터/상세 mock → API (`CompanyResponse` 기반)
- [x] Test: `services/__test__/company.test.ts` (3건)
- [x] Test: 페이지 골든패스 (1건)

### Phase 1 마무리
- [x] Impl: `src/data/mock-data.ts` 에서 `mockAircraft`, `mockHeliports`, `mockCrew`, `mockPassengers`, `mockClients` 변수 제거
- [x] Impl: `crew-schedule/page.tsx` 의 `mockCrew` 의존 임시 빈 배열로 대체 (Phase 3 crew-schedule-controller 연동 시 실데이터로 교체)
- [x] Impl: 자원 5개 페이지/컴포넌트에서 `@/types/mock-types` 의존 제거 (services 에서 API 타입 재 export)
- [x] Test: 회귀 — Jest 45건 통과 (Phase 0 9건 + 1.1 9건 + 1.2 8건 + 1.3 7건 + 1.4 4건 + 1.5 4건 + client/keycloak/query-provider/auth-provider 등)
- [x] Test: `Grep: from "@/data/mock-data"` 자원 도메인 0건 확인
- [x] Test: `Grep: mockAircraft|mockHeliports|mockCrew|mockPassengers|mockClients` 0건 확인

---

## Phase 2 — 예약 (`reservation-controller`, 10 EP)

### 2.1 예약 본체 — `/charter-reservation`
- [ ] Impl: `src/services/reservation.ts` — list/detail/create/update/delete/confirm
- [ ] Impl: 페이지/카드/필터/status-cards mock → API 교체
- [ ] Impl: 확정(`POST /reservations/{id}/confirm`) mutation + 상태 갱신
- [ ] Impl: 페이지네이션 컨트롤 연결

### 2.2 예약-스케줄 서브리소스
- [ ] Impl: `/reservations/{id}/schedules` GET/POST/PUT/DELETE — segments 컴포넌트 연결
- [ ] Impl: 일정 추가/수정/삭제 mutation + 상위 예약 캐시 invalidate

### Phase 2 검증
- [ ] Test: `services/__test__/reservation.test.ts`
- [ ] Test: status-cards 카운트가 API 통계와 일치하는지 검증
- [ ] Test: 예약 → 스케줄 추가 → 확정 골든패스 수동 검증
- [ ] Test: `mockReservations`, `permitStatuses` 제거 후 회귀

---

## Phase 3 — 운항스케줄 (`schedule-controller`, 15 EP)

### 3.1 운항스케줄 — `/schedule`
- [ ] Impl: `src/services/schedule.ts` — list(`/schedules`)/detail/create/update/delete
- [ ] Impl: 카드/리스트/필터 mock → API
- [ ] Impl: 상태 변경(`PATCH /status`) mutation
- [ ] Impl: 실제 운항시간 기록(`PATCH /times`, ATD/ATA) UI

### 3.2 캘린더 / 타임라인
- [ ] Impl: `/schedules/calendar` 연동 — 캘린더 뷰
- [ ] Impl: `/schedules/timeline` 연동 — 타임라인 뷰

### 3.3 승무원 배정 — `/crew-schedule`
- [ ] Impl: `/schedules/{id}/crew` GET/POST, `DELETE /crew/{crewId}` 연동
- [ ] Impl: 탑승객 추가/제거(`/passengers`) 연동
- [ ] Impl: 배정 시 충돌/가용성 검증 메시지 표시 (BE 응답 활용)

### Phase 3 검증
- [ ] Test: `services/__test__/schedule.test.ts`
- [ ] Test: 캘린더/타임라인 데이터 매핑 단위 테스트
- [ ] Test: 스케줄 생성 → 배정 → 상태 변경 → 시간 기록 골든패스
- [ ] Test: `mockFlightSchedules` 제거 후 회귀

---

## Phase 4 — 문서

### 4.1 일일운항로그 — `/documentation/daily-flight-log`
- [ ] Impl: `src/services/document.ts` 의 daily-log 섹션 — list/detail/create/update/delete
- [ ] Impl: 페이지/리스트 mock(`mockDailyFlightLogs`) → API
- [ ] Impl: zustand store(`use-daily-flight-log-store`)는 폼 입력 상태 전용으로 축소, 서버 데이터는 React Query 캐시로
- [ ] Test: services 단위 테스트, 폼 검증 테스트

### 4.2 브리핑 — `/documentation/briefing`
- [ ] Impl: `/schedules/{id}/briefing` GET/POST, `PATCH /briefing/confirm` 연동
- [ ] Impl: 브리핑 PDF 다운로드(`/briefing/pdf`) 버튼
- [ ] Impl: 화면 골격 신규 구현 (UI 미존재)
- [ ] Test: PIC 확인 mutation 후 상태 반영 확인

### 4.3 비행계획서(FPL) — `/documentation/operational-fpl`
- [ ] Impl: `/schedules/{id}/flightplan` GET/POST/PUT, `PATCH /flightplan/status`
- [ ] Impl: 외부 제출(`POST /external/fpl/submit`) 버튼
- [ ] Impl: 화면 골격 신규 구현
- [ ] Test: 상태 전환 시나리오 검증

### 4.4 중량배분(W&B) — `/documentation/wb`
- [ ] Impl: `/schedules/{id}/wb` GET/POST/PUT 연동
- [ ] Impl: 화면 골격 신규 구현
- [ ] Test: 무게 한도 위반 시 에러 표시 검증

### 4.5 첨부파일 (`file-controller`, 5 EP) — 도메인 공통
- [ ] Impl: `src/services/file.ts` — list/by-entity/upload/download/delete
- [ ] Impl: 공통 훅 `useEntityFiles(entityType, entityId)`
- [ ] Impl: 도메인 상세 화면들에 첨부 패널 통합
- [ ] Test: 업로드 progress, 다운로드 blob 처리 테스트

### 4.6 외부 데이터 (`external-controller`, 4 EP) — 브리핑 보조
- [ ] Impl: `src/services/external.ts` — weather/notam/sunrise-sunset
- [ ] Impl: 브리핑 화면 보조 패널에 통합
- [ ] Test: 외부 API 실패 시 폴백 메시지 표시

### 4.7 탑승자 명단 이메일
- [ ] Impl: `POST /schedules/{id}/passenger-list/send` 연동
- [ ] Test: 발송 성공/실패 토스트 검증

### Phase 4 마무리
- [ ] Impl: `mockDailyFlightLogs` 제거, `src/types/documentation.ts` 의 mock 의존 부분 제거
- [ ] Test: 4개 문서 화면 골든패스 수동 검증

---

## Phase 5 — 설정 / 대시보드 / 마무리

### 5.1 설정 (`settings-controller`, 9 EP) — `/setting/system`
- [ ] Impl: `src/services/settings.ts` — list/grouped/update(single & batch)/reset/export/import/restart-pending
- [ ] Impl: 그룹별 폼 mock → API 교체
- [ ] Impl: 재시작 대기 배너 표시
- [ ] Test: 단일/일괄 수정 mutation 검증

### 5.2 대시보드 (`dashboard-controller`, 5 EP) — `/dashboard`
- [ ] Impl: `src/services/dashboard.ts` — summary/today/aircraft-status/alerts
- [ ] Impl: KPI 카드, 금일 운항, 기체 현황, 만료 알림 화면 신규 구현
- [ ] Impl: SSE(`/dashboard/sse`) 실시간 구독 — `EventSource` 인증 제약 검토 (쿼리 토큰 또는 fetch-stream) **※ BE 합의 필요**
- [ ] Test: SSE 메시지 수신 시 캐시 갱신 검증
- [ ] Test: 대시보드 초기 로드 골든패스

### 5.3 운항이력 (`history-controller`, 4 EP) — `/history` 신규
- [ ] Impl: `src/app/(main)/history/page.tsx` 신규
- [ ] Impl: `src/services/history.ts` — flights list/detail/statistics/export
- [ ] Impl: Excel export 다운로드 버튼
- [ ] Test: 통계 차트 렌더 테스트, export 다운로드 동작 확인

### 5.4 인증/내정보 (`auth-controller`)
- [ ] Impl: `/api/v1/auth/me` Auth Provider 통합 (Phase 0.5에서 이미 처리되었는지 확인)
- [ ] Impl: `/api/v1/auth/logout` 로그아웃 호출 후 Keycloak 로그아웃 리다이렉트
- [ ] Test: 로그아웃 후 보호 라우트 접근 시 재로그인 리다이렉트

### 5.5 사용자/역할 화면 처리
- [ ] Impl: `/setting/users`, `/setting/roles` — BE API 미제공 → Keycloak Admin Console 안내 페이지로 대체 또는 보기 전용 잠정 유지
- [ ] Test: 결정 사항에 따라 적절한 화면 검증

### 5.6 mock 잔여 정리
- [ ] Impl: `src/data/mock-data.ts` 완전 삭제
- [ ] Impl: `src/data/mock-daily-flight-log.ts` 완전 삭제
- [ ] Impl: `src/types/mock-types.ts` 삭제 또는 `api.ts` 재 export 로 대체
- [ ] Test: `Grep: from "@/data/mock`로 잔여 import 0건 확인
- [ ] Test: `npx tsc --noEmit` 통과
- [ ] Test: `npm run lint` 통과

### 5.7 후순위 (관리자/시스템)
- [ ] Impl(선택): `admin-controller` 활성 세션 모니터링 화면
- [ ] Impl(선택): `system-controller` 시스템 정보/문서 다운로드 메뉴
- [ ] Impl 제외: `database-management-controller` (개발/QA 전용 — FE 노출 안 함)

---

## 미정 / 협의 필요

- [ ] Keycloak realm/client/url 실제 값 수령 후 `.env` 적용
- [ ] Dashboard SSE 인증 방식 BE 와 합의 (`Authorization` 헤더 불가 → 쿼리 토큰 / fetch-stream)
- [ ] `/setting/users`, `/setting/roles` 운영 정책 확정 (Keycloak Console 위임 vs API 추가 요청)

---

## 전역 검증 체크 (Phase 종료 시마다)

- [ ] `npm run gen:api` 재실행으로 타입 동기화 확인
- [ ] `npx tsc --noEmit` 컴파일 통과
- [ ] `npm run lint` 통과
- [ ] `npm test` 통과 (해당 도메인의 `__test__` 테스트)
- [ ] 네트워크 탭: `Authorization: Bearer` 헤더, `ApiResponse`/`PageResponse` 언래핑, `page/size/sort` 정상 전송 확인
- [ ] 401 강제 시 silent refresh 또는 재로그인 흐름 동작 확인
