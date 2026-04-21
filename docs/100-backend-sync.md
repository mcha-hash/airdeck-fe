# 백엔드 API 연동 체크리스트 (Backend Sync)

| 항목        | 내용                                            |
| ----------- | ----------------------------------------------- |
| 버전        | 2.1.0                                           |
| 작성일      | 2026-04-17                                      |
| 최종 수정일 | 2026-04-21                                      |
| 작성자      | junghoon                                        |
| 백엔드 베이스 URL | `http://192.168.0.16:8093`                |
| Swagger     | `/swagger-ui/index.html` · 스펙 `/api-docs`     |
| 인증        | BE 경유 (POST /auth/token), JWT access/refresh, localStorage 저장 |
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
- [x] Impl: Keycloak 실제 값(URL/realm/client-id) 수령 후 `.env` 갱신 (2026-04-21: `http://192.168.0.20:8080`, realm=`master`, clientId=`k-aviation`, `NEXT_PUBLIC_AUTH_DISABLED=false`)
- [x] Test: `process.env.NEXT_PUBLIC_API_BASE_URL` 값이 빌드 시 주입되는지 console 확인

### 0.3 OpenAPI 타입 자동 생성
- [x] Impl: `package.json` scripts 추가 — `"gen:api": "openapi-typescript http://192.168.0.16:8093/api-docs -o src/types/api.ts"`
- [x] Impl: 실행하여 `src/types/api.ts` 재생성 (2026-04-20, 6,323 라인 — BE 응답 래퍼 제거 반영)
  > 주의: 2026-04-20 스키마 개편(snake_case, 도메인 분리) 반영 필요. 엔티티명/타입명 동기화 후 재실행.
- [x] Impl: BE 응답 구조 단순화 반영 — `ApiResponse<T>`/`PageResponse<T>` 래퍼 제거, 목록은 `T[]` 로 직접 반환. `src/lib/api/client.ts` 에서 unwrap 로직 제거(`request` 만 유지, `requestPage`·`getPage` 삭제). 서비스(aircraft/heliport/crew/passenger/company) list 시그니처를 `Promise<T[]>` 로 변경, `page/size/sort/direction` 파라미터 제거. 리소스 페이지 5종에서 pagination state/UI 제거.
- [x] Test: `import type { components } from "@/types/api"` 컴파일 통과 확인 (`npx tsc --noEmit`)

### 0.4 Keycloak 클라이언트 (`src/lib/keycloak.ts`)
- [x] Impl: 싱글턴 인스턴스 export, SSR 가드 처리 (브라우저에서만 init)
- [x] Impl: `init({ onLoad: 'check-sso', pkceMethod: 'S256', silentCheckSsoRedirectUri })`
- [x] Impl: `public/silent-check-sso.html` 추가
- [x] Impl: `getToken()`, `ensureFreshToken(minValidity=30)` 헬퍼
- [x] Test: `__test__/keycloak.test.ts` — `ensureFreshToken` 만료 임박 시 `updateToken` 호출 mock 검증
- **v2.2.0: BE 경유로 전환, keycloak-js 제거** — `src/lib/keycloak.ts` 삭제, `public/silent-check-sso.html` 삭제, `keycloak-js` 패키지 제거, 토큰 저장소 `src/lib/auth/token-storage.ts` 신설, `src/services/auth.ts` 신설 (login/refresh/logout/fetchMe/changePassword + TanStack Query 훅)

### 0.5 Auth Provider (`src/components/providers/auth-provider.tsx`)
- [x] Impl: 앱 부팅 시 Keycloak init, 미인증이면 `keycloak.login()` 강제 리다이렉트
- [x] Impl: `useAuth()` 훅 — `{ user, token, logout }` 반환
- [x] Impl: `/api/v1/auth/me` 로 사용자 정보 조회하여 컨텍스트에 저장
- [x] Test: `__test__/auth-provider.test.tsx` — 인증 상태별 렌더링 분기
- **v2.2.0: BE 경유로 전환** — Keycloak 의존 제거. 토큰 있으면 `fetchMe()` 호출, 없으면 `/login` 리다이렉트 (단 `/login` 페이지에서는 리다이렉트 생략). `NEXT_PUBLIC_AUTH_DISABLED` 플래그 제거. `user` 타입을 `UserInfoResponse` (`fullName`, `loginId`, `roles` 등) 기반으로 교체.

### 0.6 API 클라이언트 (`src/lib/api/client.ts`)
- [x] Impl: fetch 래퍼 — `baseURL` 주입, 매 요청 전 `await ensureFreshToken()` → `Authorization: Bearer` 자동 부착
- [x] Impl: 응답은 BE 가 래핑 없이 데이터 본문을 직접 반환하므로 언래핑 로직 없이 `request` 만 제공
- [x] Impl: 에러 처리 — 4xx/5xx 토스트(`sonner`), 401 → `keycloak.login()` 재호출
- [x] Impl: 공용 타입 `src/lib/api/types.ts` (`ApiError` 만)
- [x] Test: `__test__/client.test.ts` — Bearer 헤더 부착, JSON/배열 반환, 401 분기, 쿼리 파라미터
- **v2.2.0: BE 경유로 전환** — `ensureFreshToken` 제거. `getAccessToken()` 으로 헤더 부착. 401 시 `refreshAccessToken()` 내부 직접 fetch(순환 import 방지) 후 1회 재시도, 실패 시 `/login` 이동.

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

### 1.1 기체 (`aircraft-controller`, 5 EP) — `/api/v1/aircrafts` (BE 실경로)
- [x] Impl: `src/services/aircraft.ts` — list/detail/create/update/delete + 키 팩토리 (list 는 `Promise<AircraftInfo[]>`)
- [x] Impl: `src/app/(main)/resource/fleet/page.tsx` mock import 제거 → `useAircraftList`
- [x] Impl: 카드/필터/상세 컴포넌트 데이터 소스 교체 (`AircraftInfoResponse`/`AircraftInfoRequest` 기반)
- [x] Impl: 생성/수정 폼 mutation 연결 + `aircraftKeys.lists()` invalidate
- [x] Impl: 로딩/에러/빈 상태 표시 (`data-testid` 로 검증 가능)
- [x] Test: `services/__test__/aircraft.test.ts` — 응답 매핑, 키 팩토리 (6건)
- [x] Test: `resource/fleet/__test__/page.test.tsx` — 목록 렌더, 에러, mutation 후 refetch (3건)

### 1.2 헬기장 (`heliport-controller`, 10 EP) — `/api/v1/heliports` (내부 heliport_info)
- [x] Impl: `src/services/heliport.ts` — list/detail/search/CRUD + clearance 서브리소스 (+ 키 팩토리)
- [x] Impl: 페이지/카드/필터/상세 mock → API 교체 (`HeliportInfoResponse` 기반)
- [x] Impl: 검색 자동완성(`/heliports/search`) 훅 — `useHeliportSearch`
- [x] Impl: 인가(clearance) 추가/삭제 mutation — `HeliportClearanceResponse` 타입 사용
- [x] Test: `services/__test__/heliport.test.ts` (6건)
- [x] Test: 페이지 골든패스 + 에러 상태 (2건)

### 1.3 승무원 (`crew-controller`, 8 EP) — `/api/v1/crew-members` (내부 crew_member + crew_experience)
- [x] Impl: `src/services/crew.ts` — list/detail/CRUD/availability/flight-hours/deactivate + 키 팩토리
- [x] Impl: 자원 페이지 mock → API (`CrewMemberResponse` 기반, crew_experience 배열 포함)
- [x] Impl: 비활성화(`PATCH /deactivate`) mutation — `useDeactivateCrew`
- [x] Impl: **list 응답 특이사항** — `{ kpi, content: [...] }` 형태로 반환되어 `fetchCrewList` 에서 `content` 만 추출. crew_experience는 목록에서 축약/상세에서 확대.
- [x] Test: `services/__test__/crew.test.ts` — deactivate reason 쿼리, `{ content }` 언래핑, crew_experience 포함 검증
- [x] Test: 페이지 목록 로드 + empty 상태

### 1.4 탑승객 (`passenger-controller`, 5 EP) — `/api/v1/customer-passengers` (내부 customer_passenger, PassengerResponse 에서 companyId/companyName 제거됨)
- [x] Impl: `src/services/passenger.ts` — list/detail/CRUD + 키 팩토리
- [x] Impl: 페이지/카드/필터/상세 mock → API (`CustomerPassengerResponse` 기반)
- [x] Test: `services/__test__/passenger.test.ts` (3건)
- [x] Test: 페이지 골든패스 (1건)

### 1.5 거래처 (`company-controller`, 5 EP) — `/api/v1/customer-companies` (내부 customer_company)
- [x] Impl: `src/services/company.ts` — list/detail/CRUD + 키 팩토리
- [x] Impl: 페이지/카드/필터/상세 mock → API (`CustomerCompanyResponse` 기반)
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

> **BE 경로 주의**: 문서 섹션 제목의 `/charter-reservation` 은 프런트 라우트이며, BE 실제 경로는 `/api/v1/reservation-contracts` 이다.

### 2.1 예약 본체 — `/api/v1/reservation-contracts` (내부 reservation_contract)
- [x] Impl: `src/services/reservation.ts` — list/detail/create/update/delete/confirm (+ 키 팩토리)
- [x] Impl: 페이지/카드/필터/status-cards mock → API 교체 (`ReservationContractResponse`/`ReservationContractDetailResponse` 기반)
- [x] Impl: 확정(`POST /reservations/{id}/confirm`) mutation + 상태 갱신 (`useConfirmReservation`)
- [x] Impl(N/A): 페이지네이션 — BE list가 `page/size` 를 받지 않음 → 서버 필터(status/companyId/startDate/endDate)만 연결. Phase 1 과 동일하게 UI 페이지네이션 생략.

### 2.2 예약-스케줄 서브리소스
- [x] Impl: `/reservation-contracts/{id}/schedules` GET/POST/PUT/DELETE — detail panel Schedules 탭에 연결 (`useReservationSchedules`, `useAddReservationSchedule`, `useUpdateReservationSchedule`, `useDeleteReservationSchedule`)
- [x] Impl: 일정 추가/수정/삭제 mutation + 상위 예약 캐시 invalidate (`reservationKeys.schedules(id)` + `reservationKeys.detail(id)`)

### Phase 2 검증
- [x] Test: `services/__test__/reservation.test.ts` — 키 팩토리/CRUD/confirm/schedules 서브리소스 (6건)
- [x] Test: status-cards 카운트가 응답 `status` 별로 집계되는지 검증 (page.test.tsx)
- [x] Test: 페이지 골든패스(목록 로드 + 카드 렌더) / 빈 상태 / 에러 상태 (page.test.tsx, 4건)
- [x] Test: `mockReservations`, `permitStatuses`, `flightPurposes` 제거 후 회귀 — Jest 17 스위트 56건 통과

### 2.3 남은 후속작업 (Phase 3·4 로 이월)
- 회사/헬기장/기체 Selector: 현재는 UUID 직접 입력. Phase 3 스케줄 페이지 구현 시 공통 Picker 추출.
- 예약 하위 탑승객 명단: BE 스펙에 직접 연관 없음(`/schedules/{id}/passengers` 로 존재). Phase 3 에서 처리.
- 첨부파일: `file-controller` 미연동 — Phase 4.5 에서 도메인 공통으로 처리.

---

## Phase 3 — 운항스케줄 (`schedule-controller`, 15 EP)

### 3.1 운항스케줄 — `/api/v1/operational-schedules` (내부 operation_schedule)
- [x] Impl: `src/services/schedule.ts` — list/detail/create/update/delete + 키 팩토리 (LocalTime 변환 헬퍼 `formatLocalTime`/`parseLocalTime` 포함)
- [x] Impl: 카드/리스트/필터 mock → API 교체 (`OperationScheduleResponse`/`OperationScheduleDetailResponse` 기반, Status 필터는 `pending/planned/confirmed/in_flight/finished/canceled`)
- [x] Impl: 상태 변경(`PATCH /operation-schedules/{id}/status`) mutation — `useChangeScheduleStatus`, Ops 탭에서 cancelReason 포함 입력
- [x] Impl: 실제 운항시간 기록(`PATCH /operation-schedules/{id}/times`, actual_departure/actual_arrival) UI — Ops 탭에서 `LocalTime` 포맷으로 기록

### 3.2 캘린더 / 타임라인
- [x] Impl: `/api/v1/operation-schedules/timeline` 서비스 훅 (`useTimeline`) — Schedule 페이지 Timeline 뷰는 현재 list 응답 기반 aircraftId 그룹핑을 사용, `useTimeline` 은 후속 대시보드/운항이력 화면에서 사용 가능
- [x] Impl: `/api/v1/operation-schedules/calendar` 서비스 훅 (`useCalendar`) — Dashboard Phase 5.2 에서 사용 예정, 서비스/테스트 선 제공

### 3.3 승무원 배정 — `/crew-schedule` (프론트 라우트)
- [x] Impl: `/operation-schedules/{id}/crew` GET/POST, `DELETE /crew/{crewId}` 연동 (`useScheduleCrews`, `useAssignCrew`, `useRemoveCrew`) — Schedule detail panel Crew 탭 (내부: operation_crew)
- [x] Impl: 탑승객 추가/제거(`/operation-schedules/{id}/passengers` GET/POST, `DELETE /passengers/{pid}`) 연동 (`useSchedulePassengers`, `useAddSchedulePassenger`, `useRemoveSchedulePassenger`) — Schedule detail panel Pax 탭 (내부: flight_passenger_manifest)
- [x] Impl: 배정 시 BE 에러 메시지(충돌/가용성 위반 등)는 `apiClient` 공용 에러 토스트 경로로 노출됨. 별도 화면 구성은 BE 가 구조화된 에러 코드를 돌려줄 때 확장.

### Phase 3 검증
- [x] Test: `services/__test__/schedule.test.ts` — 키 팩토리, LocalTime 변환, CRUD, status/times PATCH, calendar/timeline, crew/passengers 서브리소스 (10건)
- [x] Test: 캘린더/타임라인 데이터 매핑 단위 테스트 — `formatLocalTime/parseLocalTime` 단위 테스트 포함
- [x] Test: 스케줄 페이지 골든패스 (목록 로드/empty/error) (`schedule/__test__/page.test.tsx`, 3건)
- [x] Test: 승무원 스케줄 페이지 골든패스 (empty/loaded) (`crew-schedule/__test__/page.test.tsx`, 2건)
- [x] Test: mock 데이터 제거 후 회귀 — Jest 20 스위트 71건 통과

### 3.4 남은 후속작업 (Phase 5 이월)
- `/operational-schedules/timeline`/`/operational-schedules/calendar` 를 활용한 Dashboard 전용 뷰 — Phase 5.2 대시보드에서 합류.
- 배정 충돌/가용성 검증 메시지 UI: BE 가 구조화된 에러 코드(`code`, `conflictType` 등)를 반환하면 상세 경고 영역 별도 구현.
- 기체/헬기장 Selector: Phase 2 와 동일하게 UUID 직접 입력 유지. 공통 Picker 컴포넌트는 Phase 5 UI 정비 단계에서 추출.

### 3.5 재동기화 필요 (v2.1.0)
- [ ] BE 응답 슬림화에 따라 Schedule UI 를 `ScheduleFullResponse`(`/api/v1/operational-schedules/{id}/full`) 기반으로 재구성
  - 현재 `services/schedule.ts` 의 `Schedule` 타입은 legacy denormalized 필드를 optional 로 확장해 컴파일만 통과시킨 임시 상태
  - 목록은 슬림 `ScheduleResponse[]` + aircraft/heliport 별도 조회(Map) 혹은 BE 에 list용 join 엔드포인트 요청
  - 영향 파일: `schedule-card.tsx`, `schedule-detail-panel.tsx`, `schedule-list-panel.tsx`, `schedule-timeline-view.tsx`, `crew-schedule-timeline-view.tsx`

---

## Phase 4 — 문서

### 4.1 일일운항로그 — `/documentation/daily-operation-log` (내부 daily_operation_log)
- [ ] Impl: `src/services/document.ts` 의 daily-log 섹션 — list/detail/create/update/delete
- [ ] Impl: 페이지/리스트 mock 제거 → API 교체 (`DailyOperationLogResponse` 기반)
- [ ] Impl: zustand store(`use-daily-flight-log-store`)는 폼 입력 상태 전용으로 축소, 서버 데이터는 React Query 캐시로
- [ ] Test: services 단위 테스트, 폼 검증 테스트

### 4.2 브리핑 — `/documentation/briefing` (내부 briefing_packet)
- [ ] Impl: `/operation-schedules/{id}/briefing` GET/POST 연동 (`BriefingPacketResponse`)
- [ ] Impl: 브리핑 PDF 다운로드 — `file_metadata` 참조
- [ ] Impl: 화면 골격 신규 구현 (UI 미존재)
- [ ] Test: 브리핑 생성 후 상태 반영 확인

### 4.3 비행계획서(FPL) — `/documentation/operational-fpl` (내부 operation_flightplan)
- [ ] Impl: `/operation-schedules/{id}/flightplan` GET/POST/PUT, `PATCH /status` 연동 (`OperationFlightplanResponse`)
- [ ] Impl: 외부 제출(`POST /external/fpl/submit`) 버튼
- [ ] Impl: 화면 골격 신규 구현
- [ ] Test: 상태 전환 시나리오 검증

### 4.4 중량배분(W&B) — `/documentation/wb` (내부 weight_balance)
- [ ] Impl: `/operation-schedules/{id}/weight-balance` GET/POST/PUT 연동 (`WeightBalanceResponse`)
- [ ] Impl: 화면 골격 신규 구현
- [ ] Test: 무게 한도 위반 시 에러 표시 검증

### 4.5 첨부파일 (`file-controller`, 5 EP) — 도메인 공통 (내부 file_metadata)
- [ ] Impl: `src/services/file.ts` — list/by-entity/upload/download/delete
- [ ] Impl: 공통 훅 `useEntityFiles(entityType, entityId)`
- [ ] Impl: 도메인 상세 화면들에 첨부 패널 통합
- [ ] Test: 업로드 progress, 다운로드 blob 처리 테스트

### 4.6 외부 데이터 (`external-controller`, 4 EP) — 브리핑 보조 (내부 weather_cache)
- [ ] Impl: `src/services/external.ts` — weather/notam/sunrise-sunset
- [ ] Impl: 기상 캐시(`weather_cache`) 활용
- [ ] Impl: 브리핑 화면 보조 패널에 통합
- [ ] Test: 외부 API 실패 시 폴백 메시지 표시

### 4.7 탑승자 명단 이메일
- [ ] Impl: `POST /operation-schedules/{id}/passenger-list/send` 연동 (flight_passenger_manifest 기반)
- [ ] Test: 발송 성공/실패 토스트 검증

### Phase 4 마무리
- [ ] Impl: mock 데이터 제거, `src/types/documentation.ts` 의 mock 의존 부분 제거
- [ ] Test: 4개 문서 화면 골든패스 수동 검증

---

## Phase 5 — 설정 / 대시보드 / 마무리

### 5.1 설정 (`settings-controller`, 9 EP) — `/setting/system` (내부 app_setting)
- [ ] Impl: `src/services/settings.ts` — list/grouped/update(single & batch)/reset/export/import/restart-pending
- [ ] Impl: 그룹별 폼 mock 제거 → API 교체 (`AppSettingResponse` 기반)
- [ ] Impl: 재시작 대기 배너 표시
- [ ] Test: 단일/일괄 수정 mutation 검증

### 5.2 대시보드 (`dashboard-controller`, 5 EP) — `/dashboard`
- [ ] Impl: `src/services/dashboard.ts` — summary/today/aircraft-status/alerts
- [ ] Impl: KPI 카드, 금일 운항(operation_schedule), 기체 현황(aircraft_info), 만료 알림 화면 신규 구현
- [ ] Impl: SSE(`/dashboard/sse`) 실시간 구독 — `EventSource` 인증 제약 검토 (쿼리 토큰 또는 fetch-stream) **※ BE 합의 필요**
- [ ] Test: SSE 메시지 수신 시 캐시 갱신 검증
- [ ] Test: 대시보드 초기 로드 골든패스

### 5.3 운항이력 (`history-controller`, 4 EP) — `/history` 신규 (operation_schedule 기반)
- [ ] Impl: `src/app/(main)/history/page.tsx` 신규
- [ ] Impl: `src/services/history.ts` — flights list/detail/statistics/export
- [ ] Impl: Excel export 다운로드 버튼
- [ ] Test: 통계 차트 렌더 테스트, export 다운로드 동작 확인

### 5.4 인증/내정보 (`auth-controller`)
- [ ] Impl: `/api/v1/auth/me` Auth Provider 통합 (Phase 0.5에서 이미 처리되었는지 확인)
- [ ] Impl: `/api/v1/auth/logout` 로그아웃 호출 후 Keycloak 로그아웃 리다이렉트
- [ ] Test: 로그아웃 후 보호 라우트 접근 시 재로그인 리다이렉트

### 5.5 감사 로그 처리 (선택)
- [ ] Impl(선택): `/api/v1/system-event-logs` 조회 화면 (내부: system_event_log)
- [ ] Impl(선택): 관리자 대시보드에 최근 이벤트 로그 패널 추가
- [ ] Test: 로그 필터/조회 검증

### 5.6 mock 잔여 정리
- [ ] Impl: `src/data/mock-data.ts` 완전 삭제
- [ ] Impl: `src/data/mock-daily-flight-log.ts` 완전 삭제
- [ ] Impl: `src/types/mock-types.ts` 삭제 또는 `api.ts` 재 export 로 대체
- [ ] Test: `Grep: from "@/data/mock`로 잔여 import 0건 확인
- [ ] Test: `npx tsc --noEmit` 통과
- [ ] Test: `npm run lint` 통과

### 5.7 후순위 (관리자/시스템)
- [ ] Impl(선택): `/api/v1/admin/sessions` 활성 세션 모니터링 화면 (keycloak 기반으로 대체 가능)
- [ ] Impl 제외: `database-management-controller` (개발/QA 전용 — FE 노출 안 함)

---

## 미정 / 협의 필요

- [x] Keycloak realm/client/url 실제 값 수령 후 `.env` 적용 (2026-04-21 완료)
- [ ] Dashboard SSE 인증 방식 BE 와 합의 (`Authorization` 헤더 불가 → 쿼리 토큰 / fetch-stream)
- [ ] 신규 엔티티(briefing_packet, operation_flightplan, weight_balance 등) API 경로 최종 확정 (제안: REST 리소스명 snake_case, 예: `/api/v1/briefing-packets`)
- [ ] system_event_log 감사 로그 API 노출 정책 (필수 vs 선택)

---

## 전역 검증 체크 (Phase 종료 시마다)

- [ ] `npm run gen:api` 재실행으로 타입 동기화 확인 (2026-04-20 스키마 변경 후 재실행 필수)
- [ ] `npx tsc --noEmit` 컴파일 통과
- [ ] `npm run lint` 통과
- [ ] `npm test` 통과 (해당 도메인의 `__test__` 테스트)
- [ ] 네트워크 탭: `Authorization: Bearer` 헤더, 직렬화된 응답(`T[]` 또는 `T`), 필터 파라미터 정상 전송 확인
- [ ] 401 강제 시 silent refresh 또는 재로그인 흐름 동작 확인

---

## 변경 이력

| 버전 | 날짜 | 변경 사항 |
| --- | --- | --- |
| 1.0.0 | 2026-04-17 | 초판 |
| 2.0.0 | 2026-04-20 | snake_case 스키마 개편 반영: 엔티티명(aircraft_info, heliport_info, crew_member, customer_company, customer_passenger, reservation_contract, operation_schedule, daily_operation_log, app_setting 등), API 응답 타입명(AircraftInfoResponse, HeliportInfoResponse 등), API 경로 업데이트. 신규 엔티티(crew_experience, operation_crew, operation_flightplan, briefing_packet, weight_balance, weather_cache, file_metadata, system_event_log, heliport_clearance, flight_passenger_manifest) 추가. Keycloak 기반 인증 정리. |
| 2.0.1 | 2026-04-21 | Phase 0 재검증 완료: Keycloak 실제 값(`192.168.0.20:8080` / realm `master` / client `k-aviation`) `.env` 적용, `NEXT_PUBLIC_AUTH_DISABLED=false` 전환. Phase 0 테스트 13건(5 suite) 통과 회귀 확인. 부속: mock `/login` 페이지(`(auth)/login`, `components/login`) 제거, `src/app/page.tsx` `/dashboard` 로 리다이렉트, Header dropdown Logout 에 `useAuth().logout` 연결. |
| 2.1.0 | 2026-04-21 | `npm run gen:api` 재실행 반영. BE 경로 및 응답 스키마 재개편: (1) 경로 변경 — `/aircraft`→`/aircrafts`, `/passengers`→`/customer-passengers`, `/companies`→`/customer-companies`, `/reservations`→`/reservation-contracts`, `/schedules`→`/operational-schedules`. (2) 응답 슬림화 — `ScheduleResponse` 가 denormalized 필드(`aircraftRegistration`, `*HeliportCode`, `etd/eta/atd/ata`, `scheduleNo`, `flightDate`, `picName`, `delayYn`, `cancelReason` 등) 제거; 조인 데이터는 `ScheduleFullResponse`(/full) 로 분리. `ReservationResponse` 에서 `companyName` 제거. `PassengerResponse` 에서 `companyId/companyName` 제거. `AircraftResponse` 에서 `baseHeliportId/Name` 제거. `CrewResponse`(schedule crew) 에서 `crewName/employeeNo` 제거. (3) Phase 0-2 반영: 서비스 5종 BASE 경로 변경, 서비스 테스트 경로 업데이트, `charter-reservation/page.tsx` 에 `useCompanyList()` 기반 `companyMap` 도입하여 card/list 에서 companyId→companyName 조회, reservation-detail-panel schedules 탭을 슬림 필드(`id/scheduleDate/passengerCount/status`) 기반으로 재구성, fleet/passengers UI 에서 제거된 denormalized 필드 컬럼 대체. (4) Phase 3 이월: schedule/crew-schedule 컴포넌트는 `Schedule` 타입 임시 확장(services/schedule.ts)으로 컴파일만 통과, `/full` 기반 조회로 재동기화 필요. Jest 20 스위트 71건 통과. |
| 2.2.0 | 2026-04-21 | 인증 흐름 BE 경유로 전환: `keycloak-js` 제거, `src/lib/keycloak.ts` 삭제, `public/silent-check-sso.html` 삭제, `NEXT_PUBLIC_AUTH_DISABLED/KEYCLOAK_*` 환경변수 제거. 신설: `src/lib/auth/token-storage.ts` (localStorage 기반 토큰 저장소), `src/services/auth.ts` (login/refresh/logout/fetchMe/changePassword + TanStack Query 훅 useMe/useLogin/useLogout). `auth-provider.tsx` 재작성 (토큰 기반 인증, `/login` 리다이렉트). `app/login/page.tsx` loginId/password 폼으로 재작성. `app-header.tsx` user.fullName/loginId 필드 적용. Jest 20 스위트 78건 통과. |
