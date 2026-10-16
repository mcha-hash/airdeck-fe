# AirDeck 실행계획 (Execution Plan)

| 항목              | 내용                                                                     |
| ----------------- | ------------------------------------------------------------------------ |
| 버전              | 2.8.0                                                                    |
| 작성일            | 2026-04-16                                                               |
| 최종 수정일       | 2026-07-30                                                               |
| 작성자            | junghoon                                                                 |
| 백엔드 베이스 URL | `https://airdeck-be.across-system.kr`                                         |
| Swagger           | `/swagger-ui/index.html` · 스펙 `/api-docs`                              |
| 인증              | BE 경유 (POST /api/v1/auth/login), HttpOnly Cookie 기반                 |
| 데이터 패칭       | TanStack Query                                                           |
| 타입 생성         | `openapi-typescript` 자동 생성 (`src/types/api.ts`)                      |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [프로젝트 구조](./4-project-structure.md) — 환경 변수는 **9.1**, Status 배지 컨벤션은 **13**
- [ERD](./6-erd.md)
- [도메인 관계 가이드](./10-domain-relations.md) — FE 상세 폼 구현 시 관계·상태 전환·UX 체크포인트 요약본

---

## 0. 문서 변경 배경

v2.0.0 부터 기존 `docs/100-backend-sync.md` (백엔드 API 연동 체크리스트) 가 본 문서로 통합되었다. 초기에는 백엔드 스펙 확정과 프런트 기반 구축을 먼저 진행하기 위해 별도 체크리스트를 운영했으나, Phase 진행 기준이 backend-sync 의 도메인 중심 Phase 0~5 구조로 실질 정착되어 실행계획과 단일화한다.

- **backend-sync Phase 0~5** → 본 문서 Phase 0~5 (그대로)
- **기존 execution-plan Phase 4 (공통 UX)** → Phase 6 으로 재번호
- **기존 execution-plan Phase 5 (테스트·안정화)** → Phase 7 으로 재번호
- **기존 execution-plan Phase 1~3 (인프라/핵심/미구현)** → backend-sync Phase 0~5 에 이미 분산 수렴되었으므로 삭제

---

## 1. 실행 전략 개요

### 1.1 프로젝트 현황 (2026-07-07 기준)

- 프론트엔드 UI/UX 90% 이상 완성 (shadcn/ui + Tailwind).
- 백엔드 Swagger 제공됨, 베이스 URL `https://airdeck-be.across-system.kr`.
- **Phase 0~5 완료** — 인프라/자원/예약/운항스케줄/문서(5종)/설정/대시보드/세션모니터링 API 연동 완료
- **Phase 5.5 (운항이력)** 미구현 — `services/history.ts` 부재
- AWS EC2 배포 구축 완료 (Podman rootless + nginx + GitHub Actions CI/CD)

### 1.2 실행 원칙

**프로그래시브 딜리버리**

- 각 Phase 는 독립 검증 가능한 완결 기능 단위
- mock → API 점진 전환, P0 우선

**품질**

- 매 Phase 종료 시 해당 모듈 CRUD 회귀
- BE 스펙 변경 시 `npm run gen:api` 우선 실행
- 테스트
  - 단위/컴포넌트: `Jest + React Testing Library`, 컴포넌트/모듈 디렉토리 하위 `__test__/*.test.ts(x)` (CLAUDE.md 지침)
  - E2E: `Playwright (Chromium)`, `e2e/<카테고리>/*.spec.ts` (예: `e2e/auth/login.spec.ts`). 실패 산출물·HTML 리포트는 `e2e/results/<카테고리>/`, `e2e/report/<카테고리>/` 에 자동 생성 (gitignored). 자격증명은 `.env.local` 의 `E2E_LOGIN_ID/PASSWORD`.

**협업**

- 백엔드 API 스펙 조기 확정 (Swagger)
- 주 2회 백엔드 팀 동기화 (월·목 10시)

### 1.3 제약 조건

| 제약사항              | 영향도 | 대응 방안                                                       |
| --------------------- | ------ | --------------------------------------------------------------- |
| 백엔드 API 일정       | 높음   | Phase 병렬 개발, Mock API(msw) 선 구축                          |
| 엔티티 구조 변경      | 중간   | `openapi-typescript` 자동 생성, 주 2회 동기화                   |
| 기상/NOTAM API 미확정 | 낮음   | 초기 수동 텍스트 입력, 추후 연동 (Phase 4.6)                    |
| 디자인 시안 미확보    | 낮음   | shadcn/ui + Tailwind 기본 유지                                  |
| 다국어 미구현         | 낮음   | P2 범위, Status 라벨 영문 원문 유지 (project-structure 13 참조) |

### 1.4 사용 방법 (체크리스트 규칙)

- 작업 시작 시 해당 항목 `[ ]` → `[x]`
- Impl(구현) / Test(테스트) 분리 — **둘 다 체크되어야 완료**
- BE 스펙 변경 시 가장 먼저 `npm run gen:api` 실행하여 `src/types/api.ts` 동기화

---

## 2. Phase 구조 개요

| Phase | 주제                                           | 상태      | 비고                                                                |
| ----- | ---------------------------------------------- | --------- | ------------------------------------------------------------------- |
| 0     | 인프라 구축                                    | **완료**  | 의존성·환경변수·OpenAPI·API 클라이언트·Auth Provider·TanStack Query |
| 1     | 자원(마스터데이터)                             | **완료**  | 기체/헬기장/승무원(currency/duty-limits)/탑승객/거래처              |
| 2     | 예약 (`reservation-controller`)                | **완료**  | 예약 본체 + 예약-스케줄 서브리소스                                  |
| 3     | 운항스케줄 (`schedule-controller`)             | **완료**  | 슬림 응답 기준 안정화                                               |
| 4     | 문서 (5종: 일일로그/브리핑/FPL/W&B/OFP)        | **완료**  | 파일/외부데이터 포함, 서버 렌더 PDF 시스템 완성                     |
| 5     | 설정 / 대시보드 / 인증 / 마무리                | **완료**  | 사용자/역할/시스템설정/대시보드/세션모니터링 완료, 운항이력 미구현   |
| 6     | 공통 기능 & UX 개선                            | 예정      | 폼 유효성/페이지네이션/정렬/로딩 상태/비즈니스 규칙 완전 구현       |
| 7     | 통합 테스트 & 안정화                           | 예정      | E2E / 회귀 / 성능 / 배포                                            |

---

## Phase 0 — 인프라 구축 [완료]

### 0.1 의존성 설치

- [x] Impl: `@tanstack/react-query`, `@tanstack/react-query-devtools` 설치
- [x] Impl: `keycloak-js` 설치 (v2.2.0 이후 제거됨)
- [x] Impl: dev 의존성 `openapi-typescript` 설치
- [x] Test: `npm run dev` 정상 부팅 확인

### 0.2 환경변수

> 변수 정의·관리 정책은 [프로젝트 구조 9.1](./4-project-structure.md#91-환경-변수) 참조.

- [x] Impl: 루트 `.env`, `.env.local`, `.env.example` 생성 및 `.gitignore` 예외 추가
- [x] Impl: Keycloak 실제 값 수령 및 적용 (2026-04-21: `http://192.168.0.20:8080`, realm=`master`, clientId=`k-aviation`)
- [x] Test: `process.env.NEXT_PUBLIC_API_BASE_URL` 빌드 주입 확인

### 0.3 OpenAPI 타입 자동 생성

- [x] Impl: `package.json` scripts `"gen:api": "openapi-typescript https://airdeck-be.pullsky.com/api-docs -o src/types/api.ts"`
- [x] Impl: `src/types/api.ts` 재생성 (2026-04-20, 6,323 라인 — BE 응답 래퍼 제거 반영)
- [x] Impl: 응답 구조 단순화 반영 — `ApiResponse<T>`/`PageResponse<T>` 래퍼 제거, 목록 `T[]` 직접 반환. `src/lib/api/client.ts` 언래핑 제거, 서비스 list 시그니처 `Promise<T[]>` 통일
- [x] Test: `npx tsc --noEmit` 통과

### 0.4 Keycloak 클라이언트 → BE 경유 전환 (v2.2.0)

- [x] Impl: `src/lib/keycloak.ts` · `public/silent-check-sso.html` · `keycloak-js` 패키지 제거
- [x] Impl: `src/services/auth.ts` 신설 — login/refresh/logout/fetchMe/changePassword + TanStack Query 훅
- [x] Impl: HttpOnly Cookie 기반 인증 — BE 가 `Set-Cookie` 로 access/refresh 쿠키 발급, 브라우저 자동 저장·전송

### 0.5 Auth Provider

- [x] Impl: `src/components/providers/auth-provider.tsx` 토큰 기반 재작성 — `fetchMe()` 호출, 미인증 시 `/login` 리다이렉트 (login 페이지 자체는 제외)
- [x] Impl: `useAuth()` → `{ user, token, logout }`, user 타입 `UserInfoResponse`(`fullName/loginId/roles`) 기반
- [x] Test: `__test__/auth-provider.test.tsx` 인증 상태별 렌더링 분기

### 0.6 API 클라이언트 (`src/lib/api/client.ts`)

- [x] Impl: fetch 래퍼 — baseURL 주입, `getAccessToken()` 으로 Bearer 자동 부착
- [x] Impl: 401 시 refresh 내부 직접 fetch(순환 import 방지) 후 1회 재시도, 실패 시 `/login` 이동
- [x] Impl: 4xx/5xx 에러 토스트 (`sonner`) 자동 호출
- [x] Impl: 공용 타입 `src/lib/api/types.ts` (`ApiError` 만)
- [x] Test: `__test__/client.test.ts` — Bearer 헤더, JSON/배열, 401 분기, 쿼리 파라미터

### 0.7 TanStack Query Provider

- [x] Impl: `QueryClient` 기본 옵션 — staleTime 30s, retry 1, refetchOnWindowFocus false
- [x] Impl: Devtools 개발 모드 마운트
- [x] Impl: `src/app/layout.tsx` 에서 `AuthProvider` → `QueryProvider` 순 감싸기
- [x] Test: `__test__/query-provider.test.tsx`

### 0.8 Services 디렉터리 규칙

- [x] Impl: `src/services/<domain>.ts` 패턴 정립 — query/mutation 함수 + 키 팩토리
- [x] Impl: 키 팩토리 컨벤션 문서화 (예: `aircraftKeys.list(params)`, `aircraftKeys.detail(id)`) — `src/services/README.md`

---

## Phase 1 — 자원(마스터 데이터) [완료]

### 1.1 기체 (`aircraft-controller`, 5 EP) — `/api/v1/aircrafts`

- [x] Impl: `src/services/aircraft.ts` — list/detail/create/update/delete + 키 팩토리 (`Promise<AircraftInfo[]>`)
- [x] Impl: `src/app/(main)/resource/fleet/page.tsx` mock 제거 → `useAircraftList`
- [x] Impl: 카드/필터/상세 컴포넌트 `AircraftInfoResponse`/`AircraftInfoRequest` 기반
- [x] Impl: 생성/수정 mutation + `aircraftKeys.lists()` invalidate
- [x] Impl: 로딩/에러/빈 상태 (`data-testid` 검증 가능)
- [x] Test: `services/__test__/aircraft.test.ts` (6건)
- [x] Test: `resource/fleet/__test__/page.test.tsx` (3건)

### 1.2 헬기장 (`heliport-controller`, 10 EP) — `/api/v1/heliports`

- [x] Impl: `src/services/heliport.ts` — list/detail/search/CRUD + clearance 서브리소스
- [x] Impl: 페이지/카드/필터/상세 mock → API (`HeliportInfoResponse`)
- [x] Impl: 검색 자동완성(`/heliports/search`) — `useHeliportSearch`
- [x] Impl: 인가(clearance) 추가/삭제 mutation — `HeliportClearanceResponse`
- [x] Test: `services/__test__/heliport.test.ts` (6건) + 페이지 골든패스/에러 (2건)

### 1.3 승무원 (`crew-controller`, 8 EP) — `/api/v1/crew-members`

- [x] Impl: `src/services/crew.ts` — list/detail/CRUD/availability/flight-hours/deactivate/activate + 키 팩토리
- [x] Impl: 페이지 mock → API (`CrewMemberResponse`, crew_experience 배열 포함)
- [x] Impl: 비활성화(`PATCH /deactivate`) + 재활성화(`PATCH /activate`) mutation — `useDeactivateCrew` / `useActivateCrew`
- [x] Impl: **list 응답 특이사항** — `{ kpi, content: [...] }` 형태로 `fetchCrewList` 에서 `content` 만 추출
- [x] Impl: **법정 자격유지 (Currency)** — `GET /crew-members/{id}/currency` (3요건 판정: 야간/계기/IFR 실적)
- [x] Impl: **근무 한도 (Duty Limits, FOM 2.8.1)** — `GET /crew-members/{id}/duty-limits` (카테고리×시간창 누적·한도·초과 산출)
- [x] Test: `services/__test__/crew.test.ts` — deactivate reason 쿼리, `{ content }` 언래핑, crew_experience 포함
- [x] Test: 페이지 목록 로드 + empty 상태

### 1.4 탑승객 (`passenger-controller`, 5 EP) — `/api/v1/customer-passengers`

- [x] Impl: `src/services/passenger.ts` — list/detail/CRUD + 키 팩토리
- [x] Impl: 페이지/카드/필터/상세 mock → API (`CustomerPassengerResponse`, companyId/companyName 제거됨)
- [x] Test: `services/__test__/passenger.test.ts` (3건) + 페이지 골든패스 (1건)

### 1.5 거래처 (`company-controller`, 5 EP) — `/api/v1/customer-companies`

- [x] Impl: `src/services/company.ts` — list/detail/CRUD + 키 팩토리
- [x] Impl: 페이지/카드/필터/상세 mock → API (`CustomerCompanyResponse`)
- [x] Test: `services/__test__/company.test.ts` (3건) + 페이지 골든패스 (1건)

### Phase 1 마무리

- [x] Impl: `src/data/mock-data.ts` 에서 자원 5종 변수 제거
- [x] Impl: `crew-schedule/page.tsx` 의 `mockCrew` 의존 임시 빈 배열로 대체 (Phase 3 연동 시 실데이터)
- [x] Impl: 자원 5개 페이지/컴포넌트 `@/types/mock-types` 의존 제거 (services 에서 API 타입 재 export)
- [x] Test: 회귀 Jest 45건 통과
- [x] Test: `Grep: from "@/data/mock-data"` 자원 도메인 0건 · `mockAircraft|mockHeliports|mockCrew|mockPassengers|mockClients` 0건

---

## Phase 2 — 예약 (`reservation-controller`, 10 EP) [완료]

> **경로 주의**: 문서 `/charter-reservation` 은 FE 라우트, BE 실제는 `/api/v1/reservation-contracts`.

### 2.1 예약 본체 — `/api/v1/reservation-contracts`

- [x] Impl: `src/services/reservation.ts` — list/detail/create/update/delete + 상태 전이 단일 함수 `setReservationStatus` + 키 팩토리
- [x] Impl: 페이지/카드/필터/status-cards mock → API (`ReservationContractResponse`/`...DetailResponse`)
- [x] Impl: 상태 전이 mutation — `useSetReservationStatus({ id, target, reason? })` 단일 훅이 `POST /reservation-contracts/{id}/status/{draft|confirmed|executing|completed|canceled}` 5종 전용 endpoint 호출. CANCELED 만 `?reason` 쿼리 지원. BE sync 2026-05-15(2차): `/confirm`·`/complete`·`/cancel` deprecated, 상태별 endpoint 로 통일 — `/status/confirmed` 가 진짜 CONFIRMED 로 전환되어 이전 `/confirm` 의 EXECUTING 혼동 해결
- [x] Impl(N/A): 페이지네이션 — BE list 가 `page/size` 를 받지 않음. 서버 필터(status/companyId/startDate/endDate)만 연결

### 2.2 예약-스케줄 서브리소스 — ⚠️ **SUPERSEDED (v2.4.0)**

> **이 단계는 폐기되었습니다.** v2.4.0 sync-api 에서 `reservation_schedule` 테이블·엔드포인트가 제거되고 `operation_schedule` 단일 테이블로 통합됨. v2.7.0 에서 `ScheduleResponse/Create/Update` 에 `reservationContractId` 필드가 추가되어 reservation-detail-panel Schedules 탭에서 클라이언트 사이드 필터링 + 생성 시 자동 세팅으로 동작.

- [x] ~~Impl: `/reservation-contracts/{id}/schedules` GET/POST/PUT/DELETE~~ → 폐기. `useReservationSchedules` / `useAddReservationSchedule` / `useUpdateReservationSchedule` / `useDeleteReservationSchedule` 훅은 `operation_schedule` API 기반으로 교체됨.
- [x] Impl: 일정 CRUD mutation + 상위 예약 캐시 invalidate (현재 OperationSchedule 기반)

### Phase 2 검증

- [x] Test: `services/__test__/reservation.test.ts` — 키 팩토리/CRUD + 상태 전이 5종 endpoint (table.each 4건) + CANCELED reason 쿼리 유무 2건 (총 9건)
- [x] Test: status-cards 카운트 검증 (page.test.tsx)
- [x] Test: 페이지 골든패스(목록/빈/에러) (4건)
- [x] Test: `mockReservations`/`permitStatuses`/`flightPurposes` 제거 후 Jest 17 스위트 56건 통과

### 2.3 후속작업 (이월)

- 회사/헬기장/기체 Selector 공통 Picker: 현재 UUID 직접 입력 — **Phase 6** UI 정비 시 추출
- 예약 하위 탑승객 명단: BE 스펙 상 `/schedules/{id}/passengers` → **Phase 3**
- 첨부파일: `file-controller` — **Phase 4.5**

---

## Phase 3 — 운항스케줄 (`schedule-controller`, 15 EP)

### 3.1 운항스케줄 — `/api/v1/operational-schedules`

- [x] Impl: `src/services/schedule.ts` — list/detail/CRUD + 키 팩토리 (LocalTime 변환 헬퍼 `formatLocalTime`/`parseLocalTime`)
- [x] Impl: 카드/리스트/필터 mock → API (`OperationScheduleResponse`/`...DetailResponse`, Status 필터 `pending/planned/confirmed/in_flight/finished/canceled`)
- [x] Impl: 상태 변경(`PATCH /operation-schedules/{id}/status`) — `useChangeScheduleStatus`, Ops 탭에서 cancelReason 포함
- [x] Impl: 실제 운항시간 기록(`PATCH /operation-schedules/{id}/times`) UI — `LocalTime` 포맷

### 3.2 캘린더 / 타임라인

- [x] Impl: `/operation-schedules/timeline` 훅 `useTimeline` — list 기반 aircraftId 그룹핑은 현행 유지, `useTimeline` 은 대시보드/운항이력에서 활용 예정
- [x] Impl: `/operation-schedules/calendar` 훅 `useCalendar` — Phase 5.2 대시보드에서 사용

### 3.3 승무원 배정 — `/crew-schedule`

- [x] Impl: `/operation-schedules/{id}/crew` GET/POST, `DELETE /crew/{crewId}` — `useScheduleCrews`, `useAssignCrew`, `useRemoveCrew`
- [x] Impl: `/operation-schedules/{id}/passengers` GET/POST, `DELETE /passengers/{pid}` — `useSchedulePassengers`, `useAddSchedulePassenger`, `useRemoveSchedulePassenger`
- [x] Impl: 배정 에러 — `apiClient` 공용 에러 토스트 경로. BE 구조화된 에러 코드 제공 시 UI 확장

### Phase 3 검증

- [x] Test: `services/__test__/schedule.test.ts` — 키 팩토리/LocalTime/CRUD/status·times PATCH/calendar·timeline/crew·passengers (10건)
- [x] Test: 스케줄 페이지 골든패스 (3건) + 승무원 스케줄 (2건)
- [x] Test: Jest 20 스위트 71건 통과

### 3.4 후속작업 (Phase 5/6 이월)

- 대시보드 타임라인/캘린더 합류 — **Phase 5.2**
- 배정 충돌 UI — BE 구조화 에러 코드 제공 후
- 기체/헬기장 Selector — **Phase 6**

---

## Phase 4 — 문서 [완료]

### 4.1 일일운항로그 — `/documentation/daily-flight-log`

- [x] Impl: `src/services/daily-flight-log.ts` — list/detail/CRUD + standbyCrew/dispatcherShifts/flightCrewRoster 직렬화 헬퍼
- [x] Impl: `src/app/(main)/documentation/daily-flight-log/page.tsx` 페이지 구현
- [x] Impl: 근무 인원 폼 필드 + 노선별 승무원(행 편집기) + 기상·NOTAM·운항 성과 영역
- [x] Test: services 단위 테스트 + 폼 검증

### 4.2 브리핑 시트 — `/documentation/briefing`

- [x] Impl: `src/services/briefing.ts` (또는 documents 통합) — GET/POST/PUT/DELETE + confirm-pic
- [x] Impl: `src/app/(main)/documentation/briefing/page.tsx` 페이지 구현
- [x] Impl: BriefingListPanel / BriefingDetailPanel 컴포넌트
- [x] Impl: 브리핑 PDF 미리보기·다운로드·확정 워크플로우
- [x] Test: 브리핑 생성 후 상태 반영

### 4.3 비행계획서(FPL) — `/documentation/operational-fpl`

- [x] Impl: `src/services/flightplan.ts` — GET/POST/PUT + version 관리 + `/external/fpl/submit`
- [x] Impl: `src/app/(main)/documentation/operational-fpl/page.tsx` 페이지 구현
- [x] Impl: FPL 초안 → 확정 상태 전환 + 외부 제출 버튼
- [x] Impl: 이력 조회 (`versionNo` 기반)
- [x] Test: 상태 전환 + 데이터 영속화

### 4.4 중량배분(W&B) — `/documentation/wb`

- [x] Impl: `src/services/weight-balance.ts` — `/api/v1/weight-balances/{scheduleId}` GET/POST/PUT
- [x] Impl: `src/app/(main)/documentation/wb/page.tsx` 페이지 구현
- [x] Impl: 자동계산 `totalWeight = basicWeight + payload + fuel` + 한도 위반 경고
- [x] Impl: 이력 조회 (`versionNo` 기반)
- [x] Test: 한도 위반 시 에러 + 이력 조회

### 4.5 운항계획서(OFP) — `/documentation/ofp` [신규]

- [x] Impl: `src/services/ofp.ts` — `/api/v1/ofps` list/detail/CRUD + previewOfpPdf/confirmOfpPdf/rejectOfp
- [x] Impl: 운항스케줄 다중선택 → OFP 1건 생성 (schedule 모듈 통합, 별도 페이지 아님)
- [x] Impl: OFP PDF 미리보기(temp 저장) → 확정(문서 저장) → 반려 워크플로우
- [x] Impl: `useConfirmOfpPdf()` / `useRejectOfp()` 훅
- [x] Test: 미리보기·확정·반려 시나리오

### 4.6 첨부파일 — 도메인 공통

- [x] Impl: `src/services/file-metadata.ts` — list/by-entity/upload/download/delete
- [x] Impl: 도메인 상세 화면 첨부 패널 통합
- [x] Test: 업로드/다운로드 blob

### 4.7 외부 데이터 — 브리핑 보조

- [x] Impl: `src/services/weather.ts` — weather/NOTAM 캐시 조회 (Open-Meteo 기반)
- [x] Impl: 브리핑 화면 기상·NOTAM 패널 통합
- [x] Test: 외부 API 실패 시 폴백

### Phase 4 마무리 (신규 문서 7종 포함)

- [x] Impl: 신규 문서 페이지 구현 — takeoff-landing-permit, flight-experience-certificate, flight-career-certificate, flight-experience-retention, logbook, passenger-manifest, airworthiness-certificate, management
- [x] Impl: mock 데이터 제거, 서버 데이터 기반 운영
- [x] Test: 12여 개 문서 화면 동작 확인

### Phase 4 추가 (문서 5종 — sync-api 2026-07-30)

- [x] Impl: 마스터 PK 단위 문서 공용 패널 (`components/documentation/generic/`) — list/detail/card/filters 1벌 + 타입별 config
- [x] Impl: 기단(registrationNo) 문서 4종 — operating-limitations, noise-certificate, registration-certificate, radio-station-license
- [x] Impl: 헬리포트(heliportCode) 문서 1종 — off-airport-landing-permit (`getDocumentKeyField` 신규 PK 축)
- [x] Impl: 서브내비·사이드바 링크 5종 반영
- [x] Test: PK 축 매핑·업로드 query param·공용 패널 렌더/선택/삭제 (21건 추가)
- [x] Impl: 업로드 진입점 — 기단 4종은 기단 상세 "서류" 탭(접이식 5행), 장외 허가 1종은 헬리포트 상세 "허가" 탭 상단 행. documentation 탭 화면 자체는 조회·삭제 전용 유지(기존 12종과 동일)
- [x] Impl: `HELIPORT_LANDING_PERMIT` → `OFF_AIRPORT_LANDING_PERMIT` rename 반영 (sync-api 2026-07-30 2차, path·enum·라우트 전수 치환)

### Phase 4 추가 (AIP 진단 — sync-api 2026-07-30)

- [x] Impl: `/aip/sources` 수집원 상태(UP/DOWN/UNKNOWN) — METAR/TAF 팝오버 진단 블록
- [x] Impl: METAR/TAF 503(AIP_503) 사유 표시 — "정보 없음" 에 실패 사유 병기

---

## Phase 5 — 설정 / 대시보드 / 인증 / 마무리

### 5.1 사용자 관리 (`user-controller`) — `/setting/users` [완료]

- [x] Impl: `src/services/user.ts` — 키 팩토리 + list/detail/CRUD/resetPassword + 훅
- [x] Impl: `UserResponse` 기반 리팩토링 — user-card/list-panel/filters/detail-panel (`fullName`, `organization`, `roles[]`, `enabled`, `createdTimestamp`)
- [x] Impl: user-filters Role 옵션 `useRoleList()` 동적 로드
- [x] Impl: 생성 시 password/temporaryPassword 필드, Reset Password 버튼 (`window.prompt` → `PUT /users/{id}/password`)
- [x] Test: `services/__test__/user.test.ts` (6건) + 페이지 (3건)

### 5.2 역할/권한 (`role-controller`) — `/setting/roles` [완료]

- [x] Impl: `src/services/role.ts` — 키 팩토리 + CRUD (`name` 기반 경로)
- [x] Impl: `RoleResponse` 기반 리팩토링 — role-card/list-panel/detail-panel (`displayName`, `permissionLevel`, `builtIn`)
- [x] Impl: Permission 체크박스 그리드 제거 → `permissionLevel` Select(0~10)
- [x] Impl: `builtIn: true` 역할 Delete 비활성 + "Built-in" 뱃지, 수정 시 `name` 불변
- [x] Test: `services/__test__/role.test.ts` (5건) + 페이지 (3건)

### 5.3 시스템 설정 (`app-setting-controller`, 5 EP) — `/setting/system` (`app_setting`) [완료]

- [x] Impl: `src/services/settings.ts` — list/detail/update (BE EP: GET 목록, GET/PUT `{key}`). grouped/batch/reset/export/import/restart-pending 은 BE 미제공으로 생략
- [x] Impl: `category` 기반 동적 그룹 폼 (`AppSettingResponse`), placeholder 제거, `settingType` 별 Input/Switch/number 분기
- [N/A] Impl: 재시작 대기 배너 — BE 스키마에 `requiresRestart` 필드 없음, 생략
- [x] Test: 서비스 4건 (key factory / list / detail / update) + 페이지 4건 (정상/에러/빈/Save PUT 호출)

### 5.4 대시보드 (`dashboard-controller`, 5 EP) — `/dashboard` [완료]

- [x] Impl: `src/app/(main)/dashboard/page.tsx` — KPI 카드, 금일 운항 타임라인, 기체 현황, 빠른 작업 패널, 대응 필요 항목
- [x] Impl: KpiRow / TodayTimelineWidget / DispatchSummaryCard / QuickActionPanel / ActionRequiredPanel 컴포넌트
- [x] Impl: 자동 새로고침(DashboardRefreshBar) — 30초 폴링 기반
- [x] Impl: 모바일 반응형 (단일 스크롤 vs 2-pane 고정 높이)
- [x] Test: 초기 로드 + 새로고침 동작

### 5.5 운항이력 (`history-controller`, 4 EP) — `/history` 신규

- [ ] Impl: `src/app/(main)/history/page.tsx` 신규
- [ ] Impl: `src/services/history.ts` — flights list/detail/statistics/export
- [ ] Impl: Excel export 다운로드 버튼
- [ ] Test: 통계 차트 렌더, export 동작

### 5.6 인증/내정보 (`auth-controller`)

- [x] Impl: `/api/v1/auth/me` Auth Provider 통합 (Phase 0.5 완료)
- [x] Impl: `/api/v1/auth/logout` 로그아웃 호출 (v2.2.0 Header dropdown)
- [ ] Test: 로그아웃 후 보호 라우트 접근 시 재로그인 리다이렉트

### 5.7 감사 로그 (선택)

- [ ] Impl(선택): `/api/v1/system-event-logs` 조회 화면 (`system_event_log`)
- [ ] Impl(선택): 관리자 대시보드에 최근 이벤트 로그 패널
- [ ] Test: 로그 필터/조회

### 5.8 mock 잔여 정리

- [x] Impl: `src/data/mock-data.ts` 완전 삭제
- [x] Impl: `src/data/mock-daily-flight-log.ts` 완전 삭제
- [ ] Impl: `src/types/mock-types.ts` 삭제 또는 `api.ts` 재 export 로 대체
- [ ] Test: `Grep: from "@/data/mock` 0건
- [ ] Test: `npx tsc --noEmit` 통과
- [ ] Test: `npm run lint` 통과

### 5.9 관리자 세션 모니터링 [완료]

- [x] Impl: `src/services/admin-sessions.ts` — `GET /admin/sessions` + `DELETE /{sessionId}` (강제 로그아웃)
- [x] Impl: `src/app/(main)/setting/sessions/page.tsx` — 활성 세션 목록 + 강제 로그아웃 버튼
- [x] Impl: `useActiveSessions()` 30초 폴링 + `useForceLogout()` mutation
- [x] Test: 세션 조회·강제 로그아웃 동작

---

## Phase 6 — 공통 기능 & UX 개선

**완료 기준**: 모든 폼 필드 유효성 검증, 모든 CRUD 토스트, 대형 목록 페이지네이션, 테이블 정렬, Skeleton/Spinner 로딩, 비즈니스 규칙 전면 반영.

### 6.1 폼 유효성 검증

- [ ] Impl: `lib/form-validation.ts` — Zod 스키마 모듈별 정의 (Reservation/Schedule/Crew/DailyFlightLog 등)
- [ ] Impl: 커스텀 검증 (예: `eta > etd`, 과거 날짜 불가)
- [ ] Impl: 모든 DetailPanel 에 검증 적용 — 필수 표시 `*`, 인라인 에러, 저장 버튼 활성 조건, 원본 비교 변경 감지
- [ ] Test: 스키마 별 테스트 5건 이상

### 6.2 토스트 알림 전사 적용

- [x] Impl: `src/lib/toast.ts` `persistentToast` 래퍼 (project-structure 12 참조)
- [x] Impl: `apiClient` HTTP 실패 시 `toast.error` 자동 호출
- [ ] Impl: CRUD 성공 토스트 통일 ("생성되었습니다" / "수정되었습니다" / "삭제되었습니다")
- [ ] Impl: 도메인 맥락 필요 시 `persistentToast` 승격

### 6.3 페이지네이션

- [ ] Impl: `components/common/paginated-list.tsx` 래퍼 (pageSize 기본 20)
- [ ] Impl: 대형 목록 ListPanel 에 적용 (BE 가 `page/size` 받는 엔드포인트 한정)
- [ ] Impl: 페이지 변경 시 스크롤 복귀, 정렬/필터 유지
- [ ] Test: 래퍼 로직 테스트

### 6.4 정렬 기능

- [ ] Impl: 테이블/그리드 컬럼 헤더 클릭 정렬 토글
- [ ] Impl: API 요청에 `sort=-createdAt` 류 파라미터 (BE 지원 엔드포인트 한정)
- [ ] Impl: 기본 정렬 생성일 내림차순

### 6.5 로딩 상태 UI

- [ ] Impl: `components/common/skeleton-card.tsx`, `skeleton-table.tsx`
- [ ] Impl: ListPanel 로딩 시 Skeleton 표시 (현재 `data-testid` 로딩 스핀 구조 유지)
- [ ] Impl: TanStack Query `isLoading/isFetching` 일관 매핑

### 6.6 비즈니스 규칙 완전 구현

- [ ] **B-001 (승무원 한정 검증)** — 항공기 선택 시 기장/부기장 드롭다운 자동 필터, 기존 선택이 자격 미달이면 경고 + 해제
- [ ] **B-002 (승무원 중복 배정 방지)** — 저장 시 최종 검증, 시간 충돌 → 에러 토스트 + 저장 차단
- [ ] **B-004 (항공기 상태 기반 배정)** — `maintenance`/`grounded` 항공기 비활성 표시
- [ ] **B-005 (항공기 중복 배정 방지)** — 시간 충돌 저장 차단
- [ ] **B-010~B-014 (상태 전환)** — 자동 전환은 BE 책임, FE 는 현재 상태 기반 버튼 노출·알림
- [ ] **B-017 (비활성 헬기장 차단)** — origin/destination 선택 시 `INACTIVE` 헬기장 비활성
- [ ] Impl: `lib/validation.ts` — `validateCrewAvailability`, `validateAircraftAvailability`, `validateCrewQualification`, `canChangeFlightStatus`
- [ ] 권한 기반 UI 제어 — `hooks/use-permissions.ts`, LNB 메뉴/CRUD 버튼/읽기전용 폼 처리
- [ ] Test: 검증 함수 단위 테스트 8건 이상

---

## Phase 7 — 통합 테스트 & 안정화

**완료 기준**: E2E 5개 시나리오, 회귀 테스트 통과, Lighthouse 75+, 크로스 브라우저·모바일 검증, 배포 자동화.

### 7.1 E2E 테스트

- [ ] Impl: Cypress 또는 Playwright 설정
- [ ] S1: 예약 생성 → 상태 변경(Confirmed) → 스케줄 생성 → 승무원 배정 → 실시간 기록
- [ ] S2: 스케줄 조회 → 필터 → 상태 변경 → 삭제
- [ ] S3: Daily Flight Log 생성 → 근무 인원 → 노선별 승무원 → 저장
- [ ] S4: 권한별 접근 제어 (Pilot 로그인 → 조회만 가능)
- [ ] S5: 로그인 → 토큰 만료 시뮬레이션 → 자동 갱신 → 재로그인

### 7.2 회귀 테스트

- [ ] Impl: 서비스 함수 Unit 테스트 보완 (현재 Jest 26 스위트 109건 통과 기준)
- [ ] Impl: 주요 컴포넌트 렌더 테스트 (ListPanel/DetailPanel 10개 이상)
- [ ] Impl: 검증 함수 테스트 (Phase 6.6)
- [ ] 목표: 커버리지 60% 이상

### 7.3 성능 최적화

- [ ] Lighthouse 75+ 목표
- [ ] webpack-bundle-analyzer 로 번들 사이즈 분석
- [ ] 큰 라이브러리 lazy loading (Mapbox GL 등)
- [ ] Next.js Image 컴포넌트 적용
- [ ] TanStack Query 캐싱 정책 재검토

### 7.4 크로스 브라우저

- [ ] Chrome/Edge/Safari/Firefox 최신 2개 버전 수동 테스트
- [ ] 범위: 로그인, CRUD, 필터, 상태 전환, 토스트

### 7.5 모바일 반응형

- [ ] 모바일(<768px), 태블릿(768~1279px), 데스크톱(≥1280px)
- [ ] LNB 드로어 동작, 터치 크기 44px+, 입력 키보드 시 레이아웃

### 7.6 배포 준비

**2026-06-24: AWS 클라우드 배포 완료.** FE·BE·Keycloak 모두 AWS 로 이전, 도메인 `airdeck.pullsky.com`(FE)·`airdeck-be.pullsky.com`(BE)·`keycloak.pullsky.com`. 이전 Vercel + Cloudflare Tunnel 구성은 폐기. 상세는 `deploy/README.md` 및 PRD §2.4 참조.

- [x] ~~빌드타임 환경변수 주입 (`NEXT_PUBLIC_API_BASE_URL`, GitHub Actions secret)~~ → **2026-08-10 폐기.** 도메인이 번들에 박혀 dev·ops 가 다른 아티팩트가 되는 문제로 `window.location.origin` 폴백(`src/lib/api/base-url.ts`)으로 전환. CI 는 이 값을 더 이상 주입하지 않는다
- [x] `npm run build` (Docker `output: standalone`) 검증
- [x] https 엔드포인트(nginx 443) — FE↔BE same-origin 이라 CORS 불필요
- [x] CI/CD — GitHub Actions(build) → GHCR → self-hosted runner(Podman, `--network host`)
- [ ] 버전 태그, CHANGELOG.md

### 7.7 문서화

- [ ] API 통합 가이드 (mock → API 전환 예시)
- [ ] 배포 가이드 (환경변수, 백엔드 인증 API 설정, DB 마이그레이션)
- [ ] 운영 가이드 (일일 작업 절차, 트러블슈팅)
- [ ] 개발자 README 확장 (로컬 구성, 테스트 실행, 코드 리뷰 체크리스트)

---

## 3. 전역 검증 체크 (Phase 종료 시마다)

- [ ] `npm run gen:api` — 타입 동기화 (BE 스키마 변경 시 필수)
- [ ] `npx tsc --noEmit` — 컴파일 통과 (기존 shadcn 선택 모듈 에러는 변경 무관)
- [ ] `npm run lint` — 통과
- [ ] `npm test` — 해당 도메인 `__test__` 및 전역 회귀 통과
- [ ] 네트워크 탭 — `Authorization: Bearer` 헤더, 직렬화된 응답, 필터 파라미터
- [ ] 401 강제 시 silent refresh 또는 재로그인 흐름

---

## 4. 일정 및 마일스톤

### 4.1 일정 개요

| Phase | 주제                      | 상태                 | 비고                                |
| ----- | ------------------------- | -------------------- | ----------------------------------- |
| 0     | 인프라 구축               | **완료** 4/21        | HttpOnly Cookie 인증 전환 완료       |
| 1     | 자원(마스터데이터)        | **완료** 4/20        | 자격유지/근무한도 추가 완료          |
| 2     | 예약                      | **완료** 4/21        | 예약-스케줄 통합 완료                |
| 3     | 운항스케줄                | **완료** 4/21        | 슬림 응답 기준 안정화                |
| 4     | 문서(5종+OFP)             | **완료** 6/18        | 서버 렌더 PDF, 미리보기·확정·반려    |
| 5     | 설정/대시보드/세션        | **완료** 7/07        | 운항이력만 미구현                   |
| 6     | 공통 기능 & UX            | 예정                 | 검증/페이지네이션/비즈니스 규칙      |
| 7     | 통합 테스트 & 안정화      | 예정                 | E2E/회귀/성능/배포                  |

### 4.2 주간 마일스톤 (2026)

| Week            | 주요 마일스톤                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 4/16 (W1)       | Phase 0 완료, Keycloak init·API client·QueryProvider                                                                                   |
| 4/20~21 (W1)    | Phase 1~2 완료, v2.0~2.3 스키마 개편 수용                                                                                              |
| 4/21 (W1)       | Phase 3 기본 완료, Phase 5 사용자/역할 완료, Status 배지 공통화                                                                        |
| 4/22~5/7 (W2~3) | Phase 6 공통 UX 선행 (form-validation/paginated-list/validation/use-permissions) 완료, Phase 5.3 시스템 설정 BE 연동 완료 (2026-04-22) |
| 5/8~28          | Phase 4 문서 도메인 전체 (Daily Flight Log/Briefing/FPL/WB/File)                                                                       |
| 5/29~6/18       | Phase 5 나머지 (Dashboard/History/감사로그), mock 잔여 정리                                                                            |
| 6/19~7/2        | Phase 6 공통 UX                                                                                                                        |
| 7/3~7/18        | Phase 7 E2E·회귀·성능·배포                                                                                                             |

---

## 5. 리스크 관리

| ID  | 리스크                        | 영향 | 확률 | 대응                                                                     | 상태    |
| --- | ----------------------------- | ---- | ---- | ------------------------------------------------------------------------ | ------- |
| R1  | 백엔드 API 일정 지연 (1주+)   | 높음 | 높음 | Phase 병렬 개발, msw 선 구축, 주 2회 BE 동기화                           | 활성    |
| R2  | 엔티티 구조 빈번 변경         | 중간 | 높음 | `openapi-typescript` 자동 생성, 주 2회 동기화, 타입 유연성(`Partial<T>`) | 활성    |
| R3  | 백엔드 인증 API 가용성        | 높음 | 낮음 | BE 경유 전환 완료 (v2.2.0), 로컬 mock 인증 대안, 401 refresh 자동 재시도 | 완화    |
| R4  | 페이지 로딩 > 3초             | 중간 | 중간 | Phase 7 조기 Lighthouse, 번들 분석, lazy loading                         | Phase 7 |
| R5  | 크로스 브라우저 호환성        | 낮음 | 중간 | Phase 7 수동 테스트, polyfill                                            | Phase 7 |
| R6  | 테스트 커버리지 부족          | 중간 | 중간 | Phase 6~7 집중, 60% 목표                                                 | 진행 중 |
| R7  | settings-controller BE 미구현 | 중간 | 중간 | BE `app-setting-controller` 배포(2026-04-22) 후 Phase 5.3 연동 완료      | 해소    |

---

## 6. 역할 및 책임

| 역할         | 담당자                 | 책임                                  | Phase |
| ------------ | ---------------------- | ------------------------------------- | ----- |
| PM           | 김정훈                 | 일정, 이슈, 스테이크홀더 소통         | 전체  |
| Dev Lead     | 김정훈, 정석호         | 아키텍처, 코드 리뷰                   | 전체  |
| FE Developer | 김정훈                 | 프런트 전체 구현 (인증/API/UI/테스트) | 0~7   |
| QA/Tester    | 김정훈, 정석호, 김규현 | 테스트 계획, E2E, 회귀                | 6, 7  |
| DevOps       | 김규현                 | 배포 자동화, 인프라                   | 7     |
| Backend Lead | 정석호                 | API 스펙, 진행 공유                   | 0~7   |

---

## 7. 성공 기준 (Definition of Done)

### 7.1 전체 프로젝트

- [ ] 7개 모듈(Dashboard/Reservation/Schedule/Crew Schedule/Documentation/Resource/Setting) API 연동 완료
- [x] 상태 전환 로직 완전 구현 (`ReservationContract.status` 5단계, `OperationSchedule.status` 6단계)
- [ ] 비즈니스 규칙 8개 구현 + 테스트
- [ ] BE 경유 인증 & 권한 기반 UI 완료
- [ ] 페이지 초기 로딩 3초 이내 (Lighthouse 75+)
- [ ] 테스트 커버리지 60% 이상
- [ ] 크로스 브라우저 & 모바일 반응형 검증
- [ ] GitHub Actions 배포 자동화
- [ ] 운영/API 통합 가이드 작성

### 7.2 Phase 별 DoD

| Phase | DoD 핵심                                                          |
| ----- | ----------------------------------------------------------------- |
| 0     | 로그인/로그아웃, API 클라이언트 Unit, Query Provider, 토스트 통합 |
| 1     | 자원(10여 종) API 연동 + 테스트, mock 제거                        |
| 2     | 예약 CRUD + 확정 + 스케줄 서브리소스                              |
| 3     | 스케줄 CRUD + 상태·시간 PATCH + 승무원/탑승객 배정                |
| 4     | 문서(12여 종) 화면 + 파일/외부데이터, OFP 5번째 문서              |
| 5     | 사용자/역할/설정/대시보드/세션모니터링, 운항이력/감사로그 미구현   |
| 6     | 검증/페이지네이션/정렬/Skeleton/비즈니스 규칙 완전 구현           |
| 7     | E2E 5개, 커버리지 60%, Lighthouse 75+, 배포 자동화, 문서 세트     |

---

## 8. 성과 지표 (KPI)

| KPI               | 목표        | 측정             | 주기       |
| ----------------- | ----------- | ---------------- | ---------- |
| 기능 완성도       | 95%+        | Phase 체크리스트 | Phase 종료 |
| 일정 달성도       | 90%+        | 실제 vs 계획     | 주간       |
| 테스트 커버리지   | 60%+        | Jest 리포트      | Phase 6~7  |
| 성능 (Lighthouse) | 75+         | Lighthouse 점수  | Phase 6, 7 |
| 버그 발견률       | Phase 당 <5 | 이슈 트래킹      | 주간       |
| 팀 만족도         | 4/5+        | 2주 회고         | 격주       |

---

## 9. 변경 관리

### 9.1 프로세스

1. 식별 (BE 엔티티 변경·비즈니스 규칙 변경 등)
2. 영향도 분석 (모듈·일정)
3. PM/Dev Lead 검토
4. 반영 (Phase 내 조정 or 차기 Phase 연기)
5. 이력 기록 (섹션 11)

### 9.2 예상 변경

- BE 응답 스키마 변경 → `npm run gen:api` 재실행, 타입 동기화
- 권한 모델 변경 → Permission/Role 정의 수정
- 신규 비즈니스 규칙 → Phase 6 편입
- 디자인 시안 추가 → Phase 6 UX 개선 단계 반영

---

## 10. 미정 / 협의 필요

- [x] Keycloak realm/client/url 실제 값 수령 및 `.env` 적용 (2026-04-21 완료)
- [ ] Dashboard SSE 인증 방식 (`Authorization` 헤더 불가 → 쿼리 토큰 / fetch-stream 중 택일) — BE 협의
- [ ] 신규 엔티티(briefing_packet, operation_flightplan, weight_balance 등) API 경로 최종 확정 (제안: REST 리소스명 snake_case, 예: `/api/v1/briefing-packets`)
- [x] `system_event_log` 감사 로그 API 노출 정책 — BE 가 wide schema(audit + notification 통합) 로 결정, FE `event-logs` 페이지에서 조회 + 읽음 처리 배선 완료. ERD/도메인 정의 정합 갱신 완료 (2026-05-21)
- [x] `settings-controller` 백엔드 구현 완료 — `app-setting-controller` 5 EP (CRUD) 배포, FE 연동 완료 (2026-04-22)
- [x] `src/lib/status.ts` 를 docs 확정 포맷과 동기화 — `SCHEDULE_STATUS.IN-FLIGHT` → `IN_FLIGHT` (하이픈→언더스코어), `RESERVATION_STATUS` 7단계(`REQUESTED/QUOTING/QUOTED/HOLDING` 등) → 5단계(`DRAFT/CONFIRMED/EXECUTING/COMPLETED/CANCELED`) 재정렬 **(2026-04-21 완료)**

---

## 11. 변경 이력

| 버전  | 날짜       | 수정자   | 변경 내용                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----- | ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0.0 | 2026-04-16 | junghoon | (구 execution-plan) 초안                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 1.1.0 | 2026-04-17 | junghoon | (구 execution-plan) 일정 재조정, 리스크 보강, 기술 스택 태스크 추가                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| —     | 2026-04-17 | junghoon | (구 backend-sync v1.0.0) 초판                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| —     | 2026-04-20 | junghoon | (구 backend-sync v2.0.0) snake_case 스키마 개편, 신규 엔티티 추가, Keycloak 기반 인증 정리                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| —     | 2026-04-21 | junghoon | (구 backend-sync v2.0.1) Phase 0 재검증, Keycloak 실값 `.env` 적용, `/login` 모킹 제거, Header Logout 연결                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| —     | 2026-04-21 | junghoon | (구 backend-sync v2.1.0) `gen:api` 재실행, 경로 및 응답 슬림화 반영 (`/aircrafts`, `/customer-*`, `/reservation-contracts`, `/operational-schedules`), `ScheduleFullResponse` 분리                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| —     | 2026-04-21 | junghoon | (구 backend-sync v2.2.0) 인증 BE 경유 전환, `keycloak-js` 제거, `src/lib/auth/token-storage.ts` · `src/services/auth.ts` 신설                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| —     | 2026-04-21 | junghoon | (구 backend-sync v2.3.0) 설정 화면 user/role API 연동, system settings placeholder 전환, Jest 24 스위트 97건                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2.0.0 | 2026-04-21 | junghoon | **backend-sync 통합**. Phase 구조를 backend-sync 기준(0~5)으로 정비, 기존 Phase 4/5(공통 UX/통합 테스트)를 Phase 6/7로 재번호. 100-backend-sync.md 는 이관 stub 으로 슬림화.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2.1.0 | 2026-04-21 | junghoon | ERD v2.0.0 기반 엔티티/필드 네이밍 정렬, 예약 5단계·운항 6단계 상태 포맷(UPPERCASE) 통일, §10 에 status.ts 동기화 후속 이슈 추가                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2.2.0 | 2026-04-22 | junghoon | Phase 3.5 (ScheduleFullResponse 재동기화) 완전 스킵 — BE `/operational-schedules/{id}/full` 엔드포인트 삭제 예정에 따라 §3.5·R7·주간 마일스톤·DoD 에서 재동기화 관련 내용 전부 제거. Phase 3 "기본 완료" → "완료" 승격.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2.3.0 | 2026-04-22 | junghoon | Phase 5.3 시스템 설정 BE 연동 완료 — `app-setting-controller` 5 EP(CRUD) 배포에 따라 `src/services/settings.ts` 신설(list/detail/update), `system-settings-form.tsx` placeholder 제거 후 `category` 기반 동적 그룹 폼으로 재작성, `settingType` 별 Input/Switch/number 분기. 재시작 배너는 BE 스키마에 `requiresRestart` 없음으로 생략. R7 해소, §10 settings-controller 항목 완료. Jest 33 스위트 169건 (+8).                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2.4.0 | 2026-04-23 | junghoon | **sync-api 실행** — BE 대규모 리팩터링 반영: ① `reservation_schedule` 테이블·엔드포인트 제거 → `operation_schedule` 단일 테이블로 통합. ② `app_setting` → `frontend_setting` + `user_setting` 분리 (BASE URL `/api/v1/frontend-settings`). ③ `/api/v1/roles` → `/api/v1/user-roles/{userId}` 재설계 (RoleResponse.name → userId). ④ UserResponse: `username` → `userId`(사번), `enabled:boolean` → `status:string` (enum 값 추후 정리). ⑤ Crew 재활성화 엔드포인트 `/activate` 추가 (#1 부분 반영). ⑥ `*Summary` 10개 타입 제거 (BE 내부용, FE 영향 없음). ⑦ Passenger.status 필드 삭제, `privacyConsent` boolean→string. Jest 33 스위트 169건 유지.                                                                                                                                                                        |
| 2.5.0 | 2026-04-23 | junghoon | **apply-ui 실행 (Option B)** — sync-api 이후 BE 신규 능력을 UI에 반영: ① Crew 재활성화 UI — `useActivateCrew` 훅 신설, `crew-detail-panel`에 `status=INACTIVE`일 때 Activate 버튼 노출(Deactivate와 대칭). ② User Settings 페이지 신설 — `/setting/user-settings` 라우트, `user-settings-form` 컴포넌트(키-값 편집 + 신규 추가 + 삭제 확인), 사이드바 Settings에 항목 추가(`UserCog` 아이콘). Jest 35 스위트 182건 (+13). System Event Logs 페이지는 별도 apply-ui 호출로 분할.                                                                                                                                                                                                                                                                                                                                                                                     |
| 2.6.0 | 2026-04-23 | junghoon | **apply-ui (System Event Logs 추가)** — `/setting/system-event-logs` 감사/이벤트 로그 페이지 신설. `src/services/system-event-logs.ts`(list/detail 훅), List-Detail 패턴 컴포넌트 4종(`event-log-card/list-panel/detail-panel/filters`), `src/lib/status.ts`에 `EVENT_SEVERITY` 상수 5단계(INFO/WARNING/ERROR/CRITICAL/DEBUG) 추가. DynamicFilters 기반 keyword/severity/category 클라이언트 사이드 필터링(BE 필터 파라미터 미지원). 최신순 정렬, unread 표시 점, oldValue/newValue JSON pretty-print. SettingSubnav·AppLNB 동시 반영(`ScrollText` 아이콘). Jest 37 스위트 191건 (+9).                                                                                                                                                                                                                                                                              |
| 2.6.1 | 2026-04-23 | junghoon | **IA 재배치** — Event Logs 는 "설정(configuration)"이 아닌 "감사/활동 이력"이라는 지적에 따라 Settings 하위에서 제외. 라우트 `/setting/system-event-logs` → `/event-logs` (최상위) 이동, `src/components/setting/system-event-logs/` → `src/components/event-logs/` 리네이밍, 서비스 `system-event-logs.ts` → `event-logs.ts`. SettingSubnav/AppLNB 에서 Event Logs 제거.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.6.2 | 2026-04-23 | junghoon | **Header Popover 로 재구성** — Dashboard 위젯이 아닌 **헤더 아이콘 + Popover** 패턴으로 변경. `src/components/layout/event-logs-popover.tsx` 신설 (`ScrollText` 아이콘 + unread 카운트 배지 + 최대 8건 preview + "View All" 링크). `app-header.tsx` 에 Languages 옆 배치. Dashboard 페이지는 원래 placeholder 로 복원. Jest 38 스위트 197건 (+6 popover 테스트).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2.7.0 | 2026-04-23 | junghoon | **sync-api 재실행** — BE 대형 변경 2건 반영: ① `user_settings` 를 key-value 구조에서 **strongly-typed 스키마**로 재설계 (columns: displayTheme, dashboardFontSizePx, dateFormat, timeFormat, timezone, notifications*, dashboard*, list\*). `/api/v1/user-settings/{key}` 단건 API 제거되고 `/api/v1/user-settings` 단일 객체 GET/PUT 만 남음. FE 서비스 전면 재작성, `src/lib/user-settings-meta.ts` 신설(필드별 label/description/input type/category 메타), `user-settings-form.tsx` 2-column(카테고리 5종: Display/Date & Time/Notifications/Dashboard/List) + strongly-typed 입력(select/switch/number/text) 로 재구성. ② `ScheduleResponse/Create/Update` 에 `reservationContractId` 필드 추가(#5 부분 반영) → `reservation-detail-panel` Schedules 탭에서 클라이언트 필터링 + 생성 시 자동 세팅. Jest 38 스위트 193건 (-4: 기존 key-value form 테스트 정리). |
| 2.7.1 | 2026-07-07 | junghoon | **Phase 상태 갱신** — Phase 4 문서(5종)·OFP·파일·외부데이터 완료 `[x]`, Phase 5.4 대시보드·5.9 세션모니터링 완료 `[x]`. 인증 헤더 HttpOnly Cookie 로 정정. 승무원 자격유지(currency)·근무한도(duty-limits) 항목 추가. BE 베이스 URL `https://airdeck-be.pullsky.com` 통일. |

---

## 12. 참고 자료

- [도메인 정의서](./1-domain-definition.md) — 비즈니스 규칙 8개
- [PRD](./2-prd.md) — 기능 요구사항, 우선순위
- [프로젝트 구조](./4-project-structure.md) — 디렉터리 구조, Status 배지(13), 토스트(12), 환경변수(9.1)
- [ERD](./6-erd.md) — 데이터 모델
- Backend Swagger: `https://airdeck-be.across-system.kr/swagger-ui/index.html`
