# AirDeck 실행계획 (Execution Plan)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.1.0      |
| 작성일      | 2026-04-16 |
| 최종 수정일 | 2026-04-17 |
| 작성자      | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [사용자 시나리오](./3-user-scenario.md)
- [프로젝트 구조](./4-project-structure.md)
- [ERD](./6-erd.md)

---

## 1. 실행 전략 개요

### 1.1 프로젝트 현황

AirDeck은 **프론트엔드 UI/UX 기반이 약 70~80% 완성된 상태**이며, 현재 mock 데이터로 CRUD 동작이 확인됨. 백엔드 REST API는 약 1주일 이내 완성 예정(Swagger 문서 제공).

**핵심 과제**:

- Mock 데이터 기반 구현을 실제 API로 점진적 전환
- 비즈니스 로직(상태 전환, 자격 검증, 중복 배정 방지 등) UI에 반영
- 인증/인가(Keycloak OAuth 2.0) 통합
- 미구현 모듈(Dashboard, Documentation 서브페이지 등) 완성
- 공통 기능(유효성 검증, 토스트 알림, 페이지네이션) 전사 적용

### 1.2 실행 원칙

**프로그래시브 딜리버리**:

- 각 Phase는 독립적으로 검증 가능한 완결된 기능 단위
- mock 데이터 기반 UI가 이미 존재하므로, 점진적으로 백엔드 API 연동
- P0(필수) 우선, P1/P2 후순위 적용

**품질 관리**:

- 최소 50% 이상 기능 커버리지 유지 (mock → API 전환 시)
- 매 Phase 종료 시 관련 모듈 전체 CRUD 동작 검증
- 회귀 테스트(Regression Test) 자동화

**팀 협업**:

- 백엔드 API 스펙 조기 확정 (Swagger)
- 프론트엔드 타입 정의와 API 응답 스키마 동기화
- 주간(Weekly) 회의로 진행 상황 추적

### 1.3 제약 조건

| 제약사항              | 영향도   | 대응 방안                                               |
| --------------------- | -------- | ------------------------------------------------------- |
| 백엔드 API 1주일 일정 | **높음** | Phase 1~2에서 즉시 API 연동 추진, 병렬 개발             |
| 엔티티 구조 변경 빈도 | **중간** | 백엔드와 주 2회 동기화, 프론트엔드 타입을 유연하게 관리 |
| 기상/NOTAM API 미확정 | **낮음** | 초기 단계에서 수동 텍스트 입력 지원, 추후 연동          |
| 디자인 시안 미확보    | **낮음** | 현재 shadcn/ui + Tailwind로 기본 완성, 미세 조정 가능   |
| 다국어 미구현         | **낮음** | P2 범위, 핵심 기능 완료 후 추진                         |

---

## 2. Phase 정의

### Phase 1: 기반 인프라 구축 (3주, 4월 16일~5월 7일)

**목표**: API 클라이언트 및 인증 시스템 기반 마련, 전역 상태 관리 체계 구축

**완료 기준**:

- Keycloak 인증 통합 (Login/Logout/Token 관리)
- API 클라이언트 중앙화 (services/ 레이어)
- 핵심 모듈용 Zustand Store 3개 이상 구축
- 로딩 상태 및 에러 처리 공통화
- 토스트 알림(Sonner) 통합 및 테스트

**선행 조건**:

- 백엔드 API Swagger 문서 최소 초안 (엔드포인트, 요청/응답 스키마)
- Keycloak 서버 가용성 확인

**백엔드 동기화 체크포인트**:

- Week 1 (4월 22일): Swagger API 초안 필수 수령
- Week 2 (4월 30일): Reservation, Schedule, Crew API 스펙 우선 확정
- Week 3 (5월 7일): 전체 API 스펙 최종 확정. 미확정 시 Phase 2 일정 자동 1주 연기

#### 2.1.1 상세 태스크

**기술 스택 확정 및 설치**

- [ ] API 클라이언트 라이브러리 선정 (Fetch API 기반 + msw Mock)
- [ ] 폼 검증 라이브러리 설치 (Zod)
- [ ] 테스트 프레임워크 설치 (Jest + React Testing Library)
- [ ] Mock API 서버 구축 (msw - Mock Service Worker)
- [ ] 환경별 설정 파일 구성 (.env.local, .env.development, .env.production)

**인증 시스템 (Auth)**

- [ ] Keycloak 클라이언트 설정 (클라이언트 ID, 시크릿)
- [ ] `services/auth-service.ts` 작성 (login, refresh, logout)
- [ ] 로그인 페이지 UI 개선 (Keycloak 리다이렉트 연동)
- [ ] Access Token + Refresh Token 자동 갱신 로직
- [ ] 인증 상태 Zustand Store (`useAuthStore`) 구축
  - user (현재 사용자 정보)
  - accessToken, refreshToken
  - isAuthenticated, isLoading
  - login, logout, refresh 함수
- [ ] 보호된 라우트(ProtectedRoute) 컴포넌트 작성
- [ ] 권한 없는 페이지(401/403) 처리
- [ ] 로그인 상태 localStorage 저장

**API 클라이언트**

- [ ] `services/api-client.ts` 작성
  - Fetch API 또는 axios 기반 인스턴스
  - 베이스 URL (환경 변수 관리)
  - Authorization 헤더 자동 추가
  - 401 응답 시 token refresh 자동 재시도
  - 에러 응답 표준화 (error code, message)
- [ ] HTTP 메서드 별 헬퍼 함수 (GET, POST, PUT, DELETE)
- [ ] 요청/응답 로깅 미들웨어 (개발 환경)
- [ ] 요청 타임아웃 설정 (30초)

**전역 상태 관리**

- [ ] `store/use-auth-store.ts` (위에서 정의)
- [ ] `store/use-reservation-store.ts` (예약 목록, 선택 항목)
  - items: Reservation[]
  - selectedId, selectedItem
  - filters, setFilters
  - setSelectedId, updateItem, deleteItem 함수
- [ ] `store/use-schedule-store.ts` (스케줄 목록, 선택 항목)
  - items: FlightSchedule[]
  - selectedId, selectedItem
  - filters, setFilters
  - setSelectedId, updateItem, deleteItem 함수
- [ ] Zustand 초기화 시 localStorage에서 필터 복원

**서비스 레이어 기초**

- [ ] `services/reservation-service.ts` (기본 CRUD 시그니처)
- [ ] `services/schedule-service.ts` (기본 CRUD 시그니처)
- [ ] `services/crew-service.ts` (기본 CRUD 시그니처)
- [ ] `services/fleet-service.ts` (기본 CRUD 시그니처)
- [ ] `services/client-service.ts` (기본 CRUD 시그니처)
- [ ] `services/resource-service.ts` (Heliport, Passenger 통합)
- [ ] `services/document-service.ts` (Daily Flight Log 포함)

**에러 및 피드백 처리**

- [ ] Sonner toast 설정 확인 (이미 설치됨)
- [ ] 에러 타입별 토스트 메시지 매핑
  - success: 초록색, "작업이 완료되었습니다"
  - error: 빨강색, API 에러 메시지 표시
  - warning: 황색, "필수 정보를 입력해주세요"
  - loading: 스피너, "처리 중..."
- [ ] `hooks/use-toast.ts` 커스텀 훅 작성 (비즈니스 로직용)
- [ ] 공통 에러 핸들러 작성 (에러 타입별 처리)

**테스트 기초**

- [ ] `services/__test__/api-client.test.ts` 작성
- [ ] `store/__test__/use-auth-store.test.ts` 작성
- [ ] Zustand Store 상태 관리 테스트 커버리지 50% 이상

**산출물**:

- `services/` 디렉토리: api-client.ts, auth-service.ts, \*-service.ts (7개)
- `store/` 디렉토리: use-auth-store.ts, use-reservation-store.ts, use-schedule-store.ts
- `hooks/` 디렉토리: use-toast.ts, use-api.ts 추가
- `.env.local` 예시 파일 (API URL, Keycloak 설정)
- 테스트 파일 최소 3개

---

### Phase 2: 핵심 비즈니스 로직 및 상태 전환 (3주, 5월 8일~5월 28일)

**목표**: API 연동을 통해 실제 데이터 기반 CRUD 운영, 상태 전환 로직 구현, 비즈니스 규칙 UI 반영

**완료 기준**:

- 예약(Charter Reservation) 모듈: API 연동 CRUD 100%
- 스케줄(Schedule) 모듈: API 연동 CRUD 100%, 상태 전환 로직 구현
- 승무원 스케줄(Crew Schedule) 모듈: 타임라인 뷰 API 연동, CRUD 구현
- 비즈니스 규칙 4개 이상 UI에 반영 (승무원 한정 검증, 중복 배정 방지 등)
- 플랫폼 권한 기반 UI 제어 초안 완성

**선행 조건**:

- Phase 1 완성
- 백엔드 API Swagger 문서 확정
- 예약, 스케줄, 승무원 엔드포인트 실제 운영 가능

#### 2.2.1 상세 태스크

**예약(Charter Reservation) API 연동**

- [ ] `services/reservation-service.ts` 전체 구현
  - getReservations(filters) → 목록 조회 with 필터
  - getReservation(id) → 상세 조회
  - createReservation(data) → 신규 등록
  - updateReservation(id, data) → 수정
  - deleteReservation(id) → 삭제
  - updatePermitStatus(id, status) → 상태 변경
- [ ] `useReservationStore` 액션 추가
  - fetchReservations(filters)
  - fetchReservation(id)
  - createReservation(data)
  - updateReservation(id, data)
  - deleteReservation(id)
  - updatePermitStatus(id, status)
  - 모든 액션은 서비스 호출 + 토스트 피드백
- [ ] ReservationListPanel, ReservationDetailPanel에 API 연동
  - 컴포넌트에서 mock 데이터 제거, store 데이터 사용
  - 필터 변경 시 API 호출 (디바운싱 500ms)
  - 로딩 상태 표시 (Skeleton or Spinner)
  - 에러 상태 처리 (Retry 버튼 포함)
- [ ] 상태 변경 로직 구현
  - PermitStatus: Requested → Quoting → Quoted → Holding → Confirmed → Executed
  - 각 상태별 전환 가능 여부 검증 (UI에서 버튼 활성/비활성)
  - 상태 변경 시 연관 FlightSchedule 자동 업데이트 (백엔드 책임이나, UI 반영)
- [ ] 세그먼트 관리 UI 구현
  - 세그먼트 추가/수정/삭제 폼
  - 각 세그먼트별 탑승객 할당
  - 세그먼트 목록 테이블 표시

**스케줄(Schedule) API 연동**

- [ ] `services/schedule-service.ts` 전체 구현
  - getSchedules(filters) → 목록 조회 with 필터
  - getSchedule(id) → 상세 조회
  - createSchedule(data) → 신규 등록
  - updateSchedule(id, data) → 수정
  - deleteSchedule(id) → 삭제
  - updateFlightStatus(id, status) → 상태 변경
  - recordATA/ATD(id, time) → 실제 시간 기록
- [ ] `useScheduleStore` 액션 추가 (위와 동일 패턴)
- [ ] ScheduleListPanel, ScheduleDetailPanel에 API 연동
  - Timeline 뷰에 실제 데이터 표시
  - 필터링(상태, 기간, 항공기, 승무원) API 연동
- [ ] 상태 전환 로직 구현 (도메인 정의서 4.1절 준수)
  - pending → planned (항공기, PIC 배정 시 자동)
  - planned → confirmed (수동 전환, 버튼)
  - confirmed → in-flight (ATD 자동 기록 시 자동)
  - in-flight → finished (ATA 자동 기록 시 자동)
  - canceled (어느 상태에서든 가능, in-flight 제외)
  - UI에서 현재 상태에 맞는 버튼만 노출
- [ ] 실제 시간 기록 UI
  - ATD(실제 출발) 입력 필드 + 현재 시간 자동입력 버튼
  - ATA(실제 도착) 입력 필드 + 현재 시간 자동입력 버튼
  - 시간 입력 시 자동으로 상태 전환

**승무원 스케줄(Crew Schedule) API 연동 및 CRUD**

- [ ] `services/crew-schedule-service.ts` 작성
  - getCrewSchedules(crewId, dateRange) → 개별 승무원 근무 일정 조회
  - getCrewSchedulesByDate(date) → 특정 날짜 전체 승무원 근무 조회
  - createCrewScheduleEntry(data) → 근무 배정 생성
  - updateCrewScheduleEntry(id, data) → 근무 배정 수정
  - deleteCrewScheduleEntry(id) → 근무 배정 삭제
- [ ] `store/use-crew-schedule-store.ts` 작성
  - items: CrewScheduleEntry[]
  - selectedDate, selectedCrewId
  - 필터: dutyType, crewMemberId, dateRange
- [ ] CrewScheduleTimelineView 컴포넌트 API 연동
  - 날짜 및 승무원 선택 UI
  - 일별/주별/월별 뷰 전환 기능 구현
  - 각 근무 유형 색상 구분 유지
- [ ] 근무 배정 추가/수정 폼 구현
  - 근무 유형 선택 (flight, standby, off, training, leave)
  - 비행 근무 시 FlightSchedule 선택 UI
  - 시간 범위 입력 (startTime, endTime)

**비즈니스 규칙 UI 반영**

- [ ] **B-001 (승무원 한정 검증)**:
  - 스케줄 생성/수정 시 기장 선택 드롭다운에서 항공기 기종에 맞지 않는 승무원 비활성화
  - 부기장 선택도 동일 규칙 적용
  - API: aircraft.model과 crewMember.qualifications 비교
- [ ] **B-002 (승무원 중복 배정 방지)**:
  - 같은 시간대에 배정된 승무원 선택 시 경고 표시
  - "해당 승무원은 {시간}~{시간}에 이미 배정되어 있습니다" 메시지
  - 저장 버튼 비활성화 또는 확인 다이얼로그
- [ ] **B-004 (항공기 상태 기반 배정)**:
  - 스케줄 생성 시 항공기 선택 드롭다운에서 non-available 항공기 비활성화
  - 상태: maintenance, grounded 인 항공기는 회색 처리
- [ ] **B-005 (항공기 중복 배정 방지)**:
  - 같은 시간대에 배정된 항공기 선택 시 경고 표시
  - 저장 차단 또는 확인 다이얼로그
- [ ] 실시간 검증 함수 작성 (`lib/validation.ts`)
  - `validateCrewAvailability(crewId, startTime, endTime)`
  - `validateAircraftAvailability(aircraftId, startTime, endTime)`
  - `validateCrewQualification(crewId, aircraftModel)`
  - `canChangeFlightStatus(currentStatus, targetStatus)`

**권한 기반 UI 제어 (초안)**

- [ ] `hooks/use-permissions.ts` 커스텀 훅 작성
  - useAuthStore에서 currentUser.role.permissions 조회
  - `hasPermission(permissionId)` 함수
  - `canCreate()`, `canUpdate()`, `canDelete()` 헬퍼
- [ ] 메뉴 접근 제어 (LNB)
  - `components/layout/app-lnb.tsx` 수정
  - 권한 없는 메뉴 숨기기
  - 예: Pilot 역할은 Dashboard, Schedule(읽기만), Documentation만 표시
- [ ] 버튼 제어
  - CRUD 버튼 (생성, 수정, 삭제)을 권한에 따라 표시/숨김
  - 권한 없음 시 Tooltip: "이 작업을 수행할 권한이 없습니다"
- [ ] 읽기 전용 모드
  - 조회 권한만 있는 경우 폼 전체 disabled 처리
  - 저장 버튼 숨김

**산출물**:

- `services/`: reservation-service.ts, schedule-service.ts, crew-schedule-service.ts (완전 구현)
- `store/`: use-reservation-store.ts, use-schedule-store.ts, use-crew-schedule-store.ts (완전 구현)
- `lib/validation.ts` (비즈니스 규칙 함수)
- `hooks/use-permissions.ts` (권한 검증 훅)
- 컴포넌트 수정: _-list-panel.tsx, _-detail-panel.tsx (API 연동)
- 테스트: 비즈니스 규칙 함수 테스트 5개 이상

---

### Phase 3: 미구현 모듈 완성 (3주, 5월 29일~6월 18일)

**목표**: Dashboard, Documentation 서브페이지(Briefing, Management, Operational FPL, W&B), Setting/System 구현

**완료 기준**:

- Dashboard: 4개 위젯 모두 구현, 실시간 업데이트 기능
- Daily Flight Log: 전체 필드 CRUD 완성 (근무 인원, 노선별 승무원, 기상, NOTAM)
- Documentation 서브페이지: 4개 모듈 최소 List-Detail 구조 완성
- Setting/System: 시스템 설정 CRUD 완성

**선행 조건**:

- Phase 2 완성
- 백엔드 Dashboard, Document API 엔드포인트 확인

#### 2.3.1 상세 태스크

**Dashboard 구현**

- [ ] `services/dashboard-service.ts` 작성
  - getTodayFlights() → 당일 운항 스케줄 목록
  - getFlightStats() → 상태별 집계 (당일, in-flight, finished, canceled)
  - getReservationStats() → 예약 상태별 집계
  - getAircraftStats() → 항공기 상태별 집계
- [ ] `store/use-dashboard-store.ts` 작성
  - todayFlights, flightStats, reservationStats, aircraftStats
  - autoRefresh (5분 간격 자동 새로고침) 기능
- [ ] Dashboard 페이지 컴포넌트 구현
  - DashboardHeader (제목 + 새로고침 버튼 + 시간 표시)
  - DashboardTodayFlightsCard (당일 스케줄 요약, 상태별 색상 구분)
  - DashboardInFlightCard (진행 중인 비행편 수, 큰 숫자 강조)
  - DashboardReservationWaitingCard (대기 중인 예약 건수)
  - DashboardAircraftStatusCard (항공기 상태 분포, 도넛 차트)
  - DashboardCompletedCanceledCard (완료/취소 운항 집계)
- [ ] 실시간 업데이트
  - 5분마다 자동 새로고침 (선택 가능)
  - 수동 새로고침 버튼
  - 마지막 업데이트 시간 표시

**Daily Flight Log 완성**

- [ ] `services/daily-flight-log-service.ts` 확장
  - getDailyFlightLogs(dateRange) → 목록 조회
  - getDailyFlightLog(date) → 상세 조회
  - updateDailyFlightLog(date, data) → 수정 (날짜별 유일)
  - createDailyFlightLog(date) → 신규 생성
- [ ] `useDailyFlightLogStore` 확장
  - 기존: 기본 CRUD 상태만 있음
  - 추가: 당일 FlightSchedule 자동 로드, flightCrews 자동 매핑
- [ ] DailyFlightLogDetailPanel 필드 전체 구현
  - **근무 인원 (Duty Personnel)**: morningDuty, dayDuty, eveningDuty, nightDuty
    - 텍스트 입력 필드 4개 (이름, 수 또는 role별 기록)
  - **노선별 승무원 (Flight Crew Routes)**:
    - 테이블: route, PIC, SIC, Mechanic, Dispatcher 각 행
    - 당일 FlightSchedule 목록에서 자동 생성
    - PIC/SIC는 CrewMember 선택 드롭다운
    - Mechanic은 텍스트 입력 (정비사 외부인)
    - Dispatcher는 User 선택 드롭다운
  - **기상 정보 (Weather)**:
    - 텍스트 영역 (METAR 정보 수동 기록)
    - 향후 기상 API 연동 예정
  - **NOTAM 기록**:
    - 텍스트 영역 (공지사항 수동 기록)
    - 향후 NOTAM API 연동 예정
  - **운항 성과 (Performance)**:
    - 텍스트 영역 (일일 특이사항, 훈련 현황 등)
- [ ] 저장 및 검증
  - date 필드는 읽기 전용 (중복 방지)
  - 필드별 필수/선택 구분
  - 저장 시 FlightCrewRoute 배열 동시 저장
  - 성공 토스트: "일일 운항 일지가 저장되었습니다"

**Documentation 서브페이지: Briefing**

- [ ] `services/briefing-service.ts` 작성
  - getBriefings(flightScheduleId) → 해당 운항편 브리핑 자료
  - createBriefing(data) → 새로 작성
  - updateBriefing(id, data) → 수정
- [ ] Briefing 컴포넌트 구조
  - BriefingListPanel: 운항편 선택 (FlightSchedule 기반 필터)
  - BriefingDetailPanel: 브리핑 내용 폼
    - 필드: flightScheduleId, weather (기상), notam (공지사항), flightPlan (운항계획)
    - 각 필드는 텍스트 영역
    - 저장 버튼
- [ ] 향후 기상/NOTAM API 연동 시 필드 자동 채우기 예정

**Documentation 서브페이지: Management (문서 관리)**

- [ ] `services/document-service.ts` 작성
  - getDocuments(filters) → 문서 목록 (유형별, 기간별)
  - uploadDocument(file, metadata) → 파일 업로드
  - downloadDocument(id) → 파일 다운로드
  - deleteDocument(id) → 문서 삭제
- [ ] Management 컴포넌트 구조
  - ManagementListPanel: 문서 목록 (테이블 또는 카드)
    - 컬럼: 문서명, 유형, 생성일, 크기, 작업(다운로드/삭제)
  - ManagementDetailPanel: 문서 상세 + 업로드 폼
    - 파일 드래그&드롭 또는 클릭 업로드
    - 메타데이터 입력 (문서명, 유형, 설명)
    - 저장 버튼
- [ ] 파일 업로드 처리
  - 최대 파일 크기: 10MB
  - 허용 유형: PDF, Word, Excel, Image
  - 백엔드로 FormData 전송

**Documentation 서브페이지: Operational FPL**

- [ ] `services/fpl-service.ts` 작성
  - getFPLs(flightScheduleId) → 해당 운항편 비행계획서 목록
  - createFPL(data) → 새로 작성
  - updateFPL(id, data) → 수정
- [ ] FPL 컴포넌트 구조
  - FPLListPanel: FPL 목록 (FlightSchedule 기반 필터)
  - FPLDetailPanel: FPL 작성 폼
    - 필드: flightScheduleId, route (항로), altitude (고도), ete (예상 시간), remarks (비고)
    - 자동계산: route는 FlightSchedule의 origin→destination으로 자동 채우기
    - 저장 버튼

**Documentation 서브페이지: Weight & Balance (중량 및 균형)**

- [ ] `services/wb-service.ts` 작성
  - getWBs(flightScheduleId) → 해당 운항편 중량 균형 기록
  - createWB(data) → 새로 작성
  - updateWB(id, data) → 수정
- [ ] W&B 컴포넌트 구조
  - WBListPanel: W&B 목록 (FlightSchedule 기반 필터)
  - WBDetailPanel: W&B 계산 폼
    - 필드: flightScheduleId, basicWeight (기본 중량), payload (탑하중), fuel (연료량), totalWeight (합계)
    - 자동계산: totalWeight = basicWeight + payload + fuel
    - 안전성 검증 (UI): totalWeight > aircraft.maxTakeoffWeight 시 경고
    - 저장 버튼

**Setting/System 구현**

- [ ] `services/system-settings-service.ts` 작성
  - getSystemSettings() → 시스템 설정 조회
  - updateSystemSettings(data) → 설정 업데이트
- [ ] SystemSettingsForm 기존 컴포넌트 활용
  - 필드: siteTitle, maintenanceMode, allowPublicSignup, timezone, dateFormat, notificationEmail
  - 저장 버튼 + 성공 토스트
  - 설정 변경 후 필요 시 새로고침 안내

**산출물**:

- `services/`: dashboard-service.ts, briefing-service.ts, document-service.ts, fpl-service.ts, wb-service.ts, system-settings-service.ts
- `store/`: use-dashboard-store.ts (확장), use-daily-flight-log-store.ts (확장)
- Dashboard 컴포넌트: 5개 위젯
- Daily Flight Log: DetailPanel 전체 필드 구현
- Documentation 서브페이지: 4개 모듈 List-Detail 구조
- Setting/System: 설정 폼 완성

---

### Phase 4: 공통 기능 및 UX 개선 (2주, 6월 19일~7월 2일)

**목표**: 유효성 검증, 토스트 알림, 페이지네이션, 정렬, 로딩 상태, 비즈니스 규칙 완전 반영

**완료 기준**:

- 모든 폼에 필드별 유효성 검증 (인라인 에러 표시)
- 모든 CRUD 작업에 토스트 알림 (성공/실패/로딩)
- 100개 이상 데이터셋에 페이지네이션 적용 (20개/페이지)
- 주요 테이블에 정렬 기능 (컬럼 클릭)
- API 로딩 시 Skeleton/Spinner 표시
- 비즈니스 규칙 8개 완전 구현

**선행 조건**:

- Phase 2, 3 완성

#### 2.4.1 상세 태스크

**폼 유효성 검증**

- [ ] `lib/form-validation.ts` 작성 (Zod 또는 Yup 활용)
  - 각 모듈별 스키마 정의 (Reservation, FlightSchedule, CrewMember, DailyFlightLog 등)
  - 필수 필드 검증, 형식 검증 (이메일, 날짜, 시간 등)
  - 커스텀 검증 (예: ETA > ETD)
- [ ] react-hook-form 또는 기본 useState 기반 폼 라이브러리 선택
- [ ] 모든 DetailPanel 폼에 검증 적용
  - 필수 필드 시각적 표시 (빨강색 \* 또는 "필수")
  - 필드별 에러 메시지 인라인 표시
  - 저장 버튼 활성화 조건 (폼 유효성)
  - 수정 시 원본값과 비교하여 변경 여부 감지
- [ ] 필드별 검증 예시
  - Reservation: clientId (필수), flightPurpose (필수), permitStatus (필수)
  - FlightSchedule: aircraft (필수), picId (필수), etd (필수), eta (필수), eta > etd (커스텀)
  - DailyFlightLog: date (필수, 과거 날짜 불가)

**토스트 알림 전사 적용**

- [ ] `hooks/use-toast.ts` 확장
  - showSuccess(message, duration = 3000)
  - showError(message, duration = 5000)
  - showWarning(message, duration = 4000)
  - showLoading(message) → dismiss 가능
  - 기본 메시지 템플릿 정의
- [ ] 모든 API 호출에 토스트 적용
  - 생성 성공: "새로운 {모듈명}이 생성되었습니다"
  - 수정 성공: "{모듈명}이 수정되었습니다"
  - 삭제 성공: "{모듈명}이 삭제되었습니다"
  - 작업 실패: "작업에 실패했습니다: {에러 메시지}"
  - 로딩: "처리 중..." (요청 중만 표시)
- [ ] 토스트 위치: 우상단 (기본 Sonner 설정)

**페이지네이션**

- [ ] shadcn/ui Pagination 컴포넌트 활용
- [ ] `components/common/paginated-list.tsx` 래퍼 컴포넌트 작성
  - props: items, pageSize (기본 20), onPageChange
  - 페이지 번호, 이전/다음 버튼, 전체 페이지 수 표시
- [ ] 모든 ListPanel에 페이지네이션 적용
  - 목록 하단에 "페이지 {현재}/{전체}" 표시
  - 페이지 변경 시 상단 스크롤
  - 정렬 및 필터 유지
- [ ] 백엔드 API 요청 시 limit/offset 파라미터 추가
  - 예: `/reservations?limit=20&offset=0`

**정렬 기능**

- [ ] 테이블/그리드 뷰에 정렬 기능 추가
  - 컬럼 헤더 클릭 시 오름/내림차순 토글
  - 정렬 아이콘 표시 (↑/↓)
  - API 요청 시 sort 파라미터 포함 (예: `sort=-createdAt`)
- [ ] 기본 정렬: 생성일 내림차순 (최신순)
- [ ] 모듈별 정렬 컬럼
  - Reservation: createdAt, permitStatus, clientId
  - FlightSchedule: etd, flightStatus, aircraft
  - DailyFlightLog: date

**로딩 상태 UI**

- [ ] `components/common/skeleton-card.tsx` 작성 (Skeleton 컴포넌트 활용)
- [ ] `components/common/skeleton-table.tsx` 작성
- [ ] ListPanel 데이터 로딩 시 Skeleton 표시
  - 카드 뷰: 3~5개 Skeleton 카드 표시
  - 테이블/그리드: 행 높이와 동일한 Skeleton 표시
  - 애니메이션: 좌→우 그래디언트 움직임
- [ ] 각 모듈별 로딩 상태 store에 추가
  - `useReservationStore`: isLoading (생성 중/로딩 중)
  - `useScheduleStore`: isLoading
  - 기타 store도 동일 패턴

**비즈니스 규칙 완전 구현**

- [ ] B-001 (승무원 한정 검증): Phase 2에서 부분 구현, 여기서 완전화
  - 항공기 선택 시 자동으로 기장 선택 드롭다운 필터링
  - 이미 선택된 기장이 해당 기종 자격 없을 시 경고 + 선택 해제
- [ ] B-002 (승무원 중복 배정 방지): Phase 2에서 경고만, 여기서 저장 차단
  - 저장 시 최종 검증: 시간 충돌 → 에러 토스트 + 저장 취소
  - 재시도 로직: 승무원 변경 후 재저장
- [ ] B-004, B-005: Phase 2에서 구현, 여기서 엣지 케이스 처리
- [ ] B-010~B-014 (상태 전환 규칙): 자동 전환 로직 백엔드 책임 확인
  - 프론트엔드에서는 UI 상태 업데이트 및 사용자 알림만 처리
- [ ] B-017 (비활성 헬기장 차단): origin/destination 선택 시 inactive 헬기장 비활성화

**산출물**:

- `lib/form-validation.ts` (Zod 스키마 5개 이상)
- `hooks/use-toast.ts` (확장)
- `components/common/paginated-list.tsx`
- `components/common/skeleton-card.tsx`, `skeleton-table.tsx`
- 모든 ListPanel에 페이지네이션, 정렬, 로딩 상태 추가
- 모든 DetailPanel에 유효성 검증 추가
- 테스트: 검증 함수, 페이지네이션 로직 테스트 5개 이상

---

### Phase 5: 통합 테스트 및 안정화 (2.5주, 7월 3일~7월 18일)

**목표**: 전사 기능 검증, 성능 최적화, 회귀 테스트, 문서화, 배포 준비

**완료 기준**:

- E2E 테스트 5개 시나리오 이상 (예약 → 스케줄 → 운항 → 완료)
- 모든 모듈 CRUD 기능 회귀 테스트 통과
- 성능: 페이지 초기 로딩 3초 이내
- 크로스 브라우저 테스트 (Chrome, Edge, Safari, Firefox)
- 모바일 반응형 테스트
- 배포 체크리스트 완성

**선행 조건**:

- Phase 4 완성
- 테스트 환경 구성 (Cypress 또는 Playwright)

#### 2.5.1 상세 태스크

**E2E 테스트 작성**

- [ ] Cypress 또는 Playwright 설정
- [ ] 테스트 시나리오 5개 작성
  - **S1**: 예약 생성 → 상태 변경(Confirmed) → 스케줄 생성 → 승무원 배정 → 실시간 기록
  - **S2**: 스케줄 조회 → 필터 적용 → 상태 변경 → 삭제
  - **S3**: Daily Flight Log 생성 → 근무 인원 입력 → 노선별 승무원 배정 → 저장
  - **S4**: 권한별 접근 제어 (Pilot 역할로 로그인 → 조회만 가능 확인)
  - **S5**: 로그인 → 토큰 만료 시뮬레이션 → 자동 갱신 → 재로그인
- [ ] 각 테스트 50~100줄 (Given-When-Then 패턴)
- [ ] 테스트 데이터 Seeding (백엔드 테스트 DB 활용)

**회귀 테스트**

- [ ] Jest + React Testing Library 활용
- [ ] 모든 서비스 함수 Unit Test (CRUD 5개 × 6개 서비스 = 30개)
- [ ] 모든 Store 액션 Unit Test (15개)
- [ ] 주요 컴포넌트 렌더링 테스트 (ListPanel, DetailPanel 10개)
- [ ] 검증 함수 테스트 (8개)
- [ ] 테스트 커버리지 목표: 60% 이상

**성능 최적화**

- [ ] Lighthouse 성능 점수 75 이상 목표
- [ ] 번들 사이즈 분석 (webpack-bundle-analyzer)
  - 큰 라이브러리 lazy loading (Mapbox GL 등)
  - 불필요한 polyfill 제거
- [ ] 이미지 최적화 (Next.js Image 컴포넌트 사용)
- [ ] API 응답 캐싱 (필요 시)
- [ ] 컴포넌트 메모이제이션 검토 (React Compiler 이미 활성화)

**크로스 브라우저 테스트**

- [ ] 수동 테스트 또는 BrowserStack
- [ ] 브라우저별 체크리스트
  - Chrome 최신 2개 버전
  - Edge 최신 2개 버전
  - Safari 최신 2개 버전
  - Firefox 최신 2개 버전
- [ ] 테스트 범위: 로그인, CRUD, 필터, 상태 전환, 토스트

**모바일 반응형 테스트**

- [ ] 모바일(767px 이하), 태블릿(768~1279px), 데스크톱(1280px 이상)
- [ ] 모바일 테스트 항목
  - LNB 드로어 동작
  - 버튼 터치 크기 (최소 44px)
  - 입력 필드 키보드 노출 시 레이아웃 유지
  - 페이지 스크롤 성능
- [ ] 스크린샷 비교 (Percy 또는 BackstopJS)

**배포 준비**

- [ ] `.env.production` 설정 (API URL, Keycloak 설정)
- [ ] 빌드 검증
  - `npm run build` 성공 확인
  - 빌드 결과물 정적 서빙 테스트
- [ ] 프로덕션 배포 체크리스트
  - [ ] API 엔드포인트 모두 https 확인
  - [ ] 민감한 정보 환경 변수로 관리 (API 키 등)
  - [ ] CORS 설정 확인
  - [ ] 에러 로깅 서비스 연동 (Sentry 등, 선택사항)
- [ ] 배포 자동화 (CI/CD)
  - GitHub Actions 워크플로우 (테스트 → 빌드 → 배포)
  - 배포 대상: Vercel, AWS, Azure, 또는 자체 서버
- [ ] 버전 관리
  - package.json 버전 업데이트 (예: 1.0.0-beta → 1.0.0)
  - CHANGELOG.md 작성
  - Git 태그 생성

**문서화**

- [ ] API 통합 가이드 (마이그레이션 문서)
  - Mock 데이터에서 API로 전환하는 방법
  - 각 서비스 함수 사용 예시
- [ ] 배포 가이드
  - 환경 변수 설정 방법
  - 초기 설정 (Keycloak 설정, 데이터베이스 마이그레이션 등)
- [ ] 운영 가이드
  - 일일 작업 절차 (운항사 관점)
  - 트러블슈팅 가이드
- [ ] 개발자 가이드 (README 확장)
  - 로컬 개발 환경 구성
  - 테스트 실행 방법
  - 코드 리뷰 체크리스트

**산출물**:

- E2E 테스트 5개 (Cypress/Playwright)
- Unit 테스트 30개 이상 (Jest)
- 배포 자동화 워크플로우 (GitHub Actions)
- CHANGELOG.md
- API 통합 가이드
- 배포 가이드
- Lighthouse 성능 리포트
- 크로스 브라우저 테스트 리포트

---

## 3. 모듈별 구현 상세

### 3.1 Charter Reservation (전세 예약)

| 항목                    | 현황    | Phase   | 완료 예상 |
| ----------------------- | ------- | ------- | --------- |
| API 연동                | ❌      | Phase 2 | 5월 28일  |
| 목록(List)              | ✅ mock | Phase 2 | 5월 28일  |
| 상세(Detail)            | ✅ mock | Phase 2 | 5월 28일  |
| CRUD                    | ✅ mock | Phase 2 | 5월 28일  |
| 상태 전환(PermitStatus) | ❌      | Phase 2 | 5월 28일  |
| 세그먼트 관리           | ❌      | Phase 2 | 5월 28일  |
| 탑승객 명부 관리        | ❌      | Phase 2 | 5월 28일  |
| 유효성 검증             | ❌      | Phase 4 | 7월 2일   |
| 페이지네이션            | ❌      | Phase 4 | 7월 2일   |

**남은 작업**:

- services/reservation-service.ts 전체 구현
- useReservationStore 추가
- 상태 전환 UI (버튼 활성/비활성)
- 세그먼트 추가/수정/삭제 폼
- 탑승객 테이블 UI
- 필드 검증 추가
- 페이지네이션 적용

**우선순위**: P0 (핵심 기능)

---

### 3.2 Schedule (운항 스케줄)

| 항목                    | 현황    | Phase   | 완료 예상 |
| ----------------------- | ------- | ------- | --------- |
| API 연동                | ❌      | Phase 2 | 5월 28일  |
| 목록(List)              | ✅ mock | Phase 2 | 5월 28일  |
| Timeline 뷰             | ✅ mock | Phase 2 | 5월 28일  |
| CRUD                    | ✅ mock | Phase 2 | 5월 28일  |
| 상태 전환(FlightStatus) | ❌      | Phase 2 | 5월 28일  |
| ATD/ATA 기록            | ❌      | Phase 2 | 5월 28일  |
| 연료 관리               | ❌      | Phase 2 | 5월 28일  |
| 지연 사유 기록          | ❌      | Phase 2 | 5월 28일  |
| 유효성 검증             | ❌      | Phase 4 | 7월 2일   |

**남은 작업**:

- services/schedule-service.ts 전체 구현
- useScheduleStore 추가
- 상태 전환 UI (pending → planned → confirmed → in-flight → finished)
- ATD/ATA 입력 필드 + 시간 자동입력 버튼
- 연료 입력 필드
- 지연 사유 텍스트 영역
- 필드 검증 추가
- Timeline 뷰 데이터 로드 성능 최적화

**우선순위**: P0 (핵심 기능)

---

### 3.3 Crew Schedule (승무원 스케줄)

| 항목              | 현황    | Phase   | 완료 예상 |
| ----------------- | ------- | ------- | --------- |
| API 연동          | ❌      | Phase 2 | 5월 28일  |
| Timeline 뷰       | ✅ mock | Phase 2 | 5월 28일  |
| 일별/주별/월별 뷰 | ❌      | Phase 2 | 5월 28일  |
| 근무 배정(CRUD)   | ❌      | Phase 2 | 5월 28일  |
| 승무원 필터       | ❌      | Phase 2 | 5월 28일  |
| 한정자격 표시     | ❌      | Phase 2 | 5월 28일  |
| 비행시간 표시     | ❌      | Phase 2 | 5월 28일  |

**남은 작업**:

- services/crew-schedule-service.ts 전체 구현
- useCrew ScheduleStore 구축
- 일별/주별/월별 뷰 전환 UI (Tab 또는 Select)
- 근무 배정 폼 (dutyType, startTime, endTime, FlightSchedule 선택)
- 승무원 필터 적용
- 각 승무원의 자격 뱃지 표시
- 누적 비행시간 표시

**우선순위**: P1 (중요 기능, Schedule과 함께 동작해야 함)

---

### 3.4 Documentation (문서 관리)

#### 3.4.1 Daily Flight Log

| 항목               | 현황    | Phase   | 완료 예상 |
| ------------------ | ------- | ------- | --------- |
| List-Detail        | ✅ mock | Phase 3 | 6월 18일  |
| API 연동           | ❌      | Phase 3 | 6월 18일  |
| 근무 인원 입력     | ❌      | Phase 3 | 6월 18일  |
| 노선별 승무원 배정 | ❌      | Phase 3 | 6월 18일  |
| 기상 정보          | ❌      | Phase 3 | 6월 18일  |
| NOTAM 기록         | ❌      | Phase 3 | 6월 18일  |

#### 3.4.2 Briefing

| 항목                  | 현황 | Phase   | 완료 예상 |
| --------------------- | ---- | ------- | --------- |
| List-Detail           | ❌   | Phase 3 | 6월 18일  |
| 브리핑 자료 조회/작성 | ❌   | Phase 3 | 6월 18일  |

#### 3.4.3 Management (문서 관리)

| 항목                 | 현황 | Phase   | 완료 예상 |
| -------------------- | ---- | ------- | --------- |
| 문서 목록            | ❌   | Phase 3 | 6월 18일  |
| 파일 업로드/다운로드 | ❌   | Phase 3 | 6월 18일  |

#### 3.4.4 Operational FPL

| 항목          | 현황 | Phase   | 완료 예상 |
| ------------- | ---- | ------- | --------- |
| FPL 작성/조회 | ❌   | Phase 3 | 6월 18일  |

#### 3.4.5 Weight & Balance

| 항목          | 현황 | Phase   | 완료 예상 |
| ------------- | ---- | ------- | --------- |
| W&B 계산/조회 | ❌   | Phase 3 | 6월 18일  |

**우선순위**:

- Daily Flight Log: P0
- Briefing: P1
- Management, Operational FPL, W&B: P1

---

### 3.5 Resource (리소스 관리)

| 서브모듈   | 현황         | Phase         | 완료 예상 |
| ---------- | ------------ | ------------- | --------- |
| Fleet      | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |
| Crew       | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |
| Clients    | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |
| Heliports  | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |
| Passengers | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |

**남은 작업**:

- services 작성: resource-service.ts 또는 개별 파일 (fleet, crew, client, heliport, passenger)
- API 연동 (모든 모듈)
- 유효성 검증 추가 (Phase 4)

**우선순위**: P0 (기본 데이터, Fleet/Crew/Clients 중요)

---

### 3.6 Setting (시스템 설정)

| 서브모듈 | 현황         | Phase         | 완료 예상 |
| -------- | ------------ | ------------- | --------- |
| Users    | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |
| Roles    | ✅ mock 완료 | Phase 1 (API) | 5월 7일   |
| System   | ❌ 기본만    | Phase 3       | 6월 18일  |

**남은 작업**:

- services/user-service.ts, role-service.ts, system-settings-service.ts
- API 연동
- 권한 기반 접근 제어 (Phase 2)

**우선순위**: Users/Roles는 P0, System은 P1

---

### 3.7 Dashboard

| 항목            | 현황 | Phase   | 완료 예상 |
| --------------- | ---- | ------- | --------- |
| 페이지 구조     | ❌   | Phase 3 | 6월 18일  |
| 통계 위젯       | ❌   | Phase 3 | 6월 18일  |
| 실시간 업데이트 | ❌   | Phase 3 | 6월 18일  |

**우선순위**: P0 (메인 진입점)

---

## 4. 의존성 맵

```
Phase 1 (4월 16~5월 7): 기반 인프라
├── Keycloak 인증
├── API 클라이언트
├── Zustand 스토어 (Auth, Reservation, Schedule)
└── 에러 처리 & 토스트

Phase 2 (5월 8~28): 핵심 비즈니스 로직 (Phase 1 완료 후)
├── 예약(Reservation) API 연동 + 상태 전환
├── 스케줄(Schedule) API 연동 + 상태 전환
├── 승무원 스케줄(Crew Schedule) API 연동
└── 비즈니스 규칙 UI 반영 (4개)
    ├── 승무원 한정 검증 (B-001)
    ├── 승무원 중복 배정 방지 (B-002)
    ├── 항공기 상태 기반 배정 (B-004)
    └── 항공기 중복 배정 방지 (B-005)
└── 권한 기반 UI 제어 (초안)

Phase 3 (5월 29~6월 18): 미구현 모듈 완성 (Phase 2 완료 후)
├── Dashboard (통계 위젯)
├── Daily Flight Log (모든 필드)
├── Documentation 서브페이지
│   ├── Briefing
│   ├── Management
│   ├── Operational FPL
│   └── Weight & Balance
└── Setting/System

Phase 4 (6월 19~7월 2): 공통 기능 & UX 개선 (Phase 3 완료 후)
├── 폼 유효성 검증 (모든 DetailPanel)
├── 토스트 알림 (모든 CRUD)
├── 페이지네이션 (모든 ListPanel)
├── 정렬 기능 (모든 테이블)
├── 로딩 상태 (Skeleton/Spinner)
└── 비즈니스 규칙 완전 구현

Phase 5 (7월 3~18): 통합 테스트 & 안정화 (Phase 4 완료 후)
├── E2E 테스트 (5개 시나리오)
├── 회귀 테스트 (30개 이상)
├── 성능 최적화
├── 크로스 브라우저 테스트
├── 배포 자동화
└── 문서화
```

### 4.1 모듈 간 데이터 흐름 의존성

```
Client (고객사)
  ↓ (예약 생성, Phase 2)
Reservation (전세 예약)
  ├─ PermitStatus: Confirmed → FlightSchedule 수동 생성
  └─ 세그먼트 및 탑승객 관리
      ↓ (Phase 2)
      FlightSchedule (운항 스케줄)
      ├─ Aircraft 배정 (Fleet API)
      ├─ PIC/SIC 배정 (Crew API)
      └─ 상태 전환: pending → planned → confirmed → in-flight → finished
          ├─ ATD/ATA 기록 (Phase 2)
          └─ CrewScheduleEntry 자동 생성 (Phase 2)
              ↓ (Phase 2)
              DailyFlightLog (일일 운항 일지)
              ├─ 근무 인원 기록 (Phase 3)
              ├─ 노선별 승무원 기록 (Phase 3)
              └─ 기상 & NOTAM (Phase 3)

Briefing, Management, Operational FPL, W&B (Phase 3)
  ← FlightSchedule 기반 문서 생성

Authorization (권한) (Phase 2 초안 → Phase 4 완성)
  ← User.role.permissions 기반
```

---

## 5. 리스크 관리

### 5.1 식별된 리스크

| 리스크ID | 리스크                              | 영향도   | 확률      | 심각도   | 대응 전략                                                                                                                                                | 담당자           | 상태                 |
| -------- | ----------------------------------- | -------- | --------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------------------- |
| R1       | 백엔드 API 일정 지연 (1주일 초과)   | **높음** | 높음(50%) | **높음** | - 즉시 병렬 개발 추진<br>- Mock 데이터로 프론트엔드 자체 테스트<br>- msw Mock API 서버 구축으로 백엔드 독립 개발 체계 확립<br>- 주 2회 백엔드팀과 동기화 | PM, Dev Lead     | 활성 모니터링        |
| R2       | 백엔드 엔티티 구조 빈번한 변경      | 중간     | 높음(60%) | 중간     | - 프론트엔드 타입 정의를 유연하게 관리<br>- 인터페이스 기반 설계 (any 활용)<br>- 타입 동기화 자동화 스크립트 작성                                        | Dev Lead         | 활성 모니터링        |
| R3       | 인증 시스템(Keycloak) 가용성 문제   | 높음     | 낮음(10%) | **높음** | - 로컬 Mock 인증 대안 준비<br>- 토큰 관리 오류 처리 강화<br>- 백엔드팀과 Keycloak 서버 상태 주기적 확인                                                  | Dev Lead, Ops    | 활성 모니터링        |
| R4       | 성능 문제 (페이지 로딩 > 3초)       | 중간     | 중간(40%) | 중간     | - 조기 성능 테스트 (Phase 4 전)<br>- 번들 분석 및 lazy loading<br>- 캐싱 전략 수립                                                                       | Dev Lead, DevOps | Phase 4 진입 시 검증 |
| R5       | 크로스 브라우저 호환성 이슈         | 낮음     | 중간(50%) | 낮음     | - 조기 수동 테스트 (Phase 4)<br>- Polyfill 추가<br>- 자동화 테스트 (BrowserStack)                                                                        | QA               | Phase 4 진입 시 검증 |
| R6       | 테스트 커버리지 부족                | 중간     | 중간(50%) | 중간     | - Phase 4에서 테스트 코드 집중<br>- 핵심 모듈 60% 이상 목표<br>- 테스트 작성 가이드 제시                                                                 | QA, Dev          | Phase 4 진입 시 검증 |
| R7       | 테스트 환경 미선정으로 Phase 5 지연 | 중간     | 높음(60%) | 중간     | - Phase 1에서 Jest + RTL 설정 완료<br>- Phase 3에서 Cypress/Playwright 선정                                                                              | Dev Lead         | 활성 모니터링        |

### 5.2 대응 전략

**R1 (백엔드 API 지연) 대응**:

- Action: Phase 1에서 즉시 Mock API 서버 구축 또는 msw(Mock Service Worker) 활용
- Fallback: 백엔드 완성 전 자체 테스트용 간단한 Express 서버 구성
- 주 2회 회의 (월/목 10시 기준)

**R2 (엔티티 변경 빈도) 대응**:

- Action: TypeScript `Partial<T>` 또는 `Record<string, any>` 활용
- API 응답 스키마를 먼저 정의하고, 백엔드와 동기화
- 자동 타입 생성 도구 검토 (OpenAPI Generator, Swagger TypeScript Client)

**R3 (Keycloak 가용성) 대응**:

- Action: Phase 1에서 Mock 인증 구현 (로컬 개발용)
- 토큰 갱신 실패 시 재로그인 리다이렉트
- 네트워크 재시도 로직 추가

**R4/R5/R6 (품질 관련) 대응**:

- Action: Phase 4에 충분한 시간 배정 (2주)
- 테스트 자동화 및 성능 측정 도구 조기 도입

---

## 6. 일정 및 마일스톤

### 6.1 일정 개요

| Phase    | 기간                | 일수                 | 마일스톤                                |
| -------- | ------------------- | -------------------- | --------------------------------------- |
| Phase 1  | 4월 16~5월 7 (3주)  | 15                   | 기반 인프라 완성, API 클라이언트 & 인증 |
| Phase 2  | 5월 8~28 (3주)      | 15                   | 핵심 모듈 API 연동, 비즈니스 로직       |
| Phase 3  | 5월 29~6월 18 (3주) | 15                   | 미구현 모듈 완성                        |
| Phase 4  | 6월 19~7월 2 (2주)  | 10                   | 공통 기능 & UX 개선, 품질 관리          |
| Phase 5  | 7월 3~18 (2.5주)    | 12                   | 통합 테스트 & 안정화, 배포              |
| **전체** | **4월 16~7월 18**   | **67일 (약 13.5주)** | **MVP 출시 예정**                       |

### 6.2 주간 마일스톤

**Week 1 (4월 16~22)**

- [ ] Keycloak 클라이언트 설정 및 로그인 페이지 연동
- [ ] API 클라이언트 (api-client.ts) 작성
- [ ] useAuthStore 구축 및 테스트
- [ ] 기술 스택 확정: Zod, Jest, Axios/Fetch 선정 및 설치

**Week 2 (4월 23~30)**

- [ ] services 레이어 기초 작성 (7개 파일)
- [ ] useReservationStore, useScheduleStore 구축
- [ ] 에러 처리 및 토스트 통합
- [ ] Mock API 서버 (msw) 구축 (백엔드 지연 대비)

**Week 3 (5월 1~7)**

- [ ] Phase 1 완료 검증 및 통합 테스트
- [ ] 백엔드 API Swagger 스펙 최종 확정 체크포인트
- [ ] Phase 2 진입 준비 (API 엔드포인트 매핑)

**Week 4~5 (5월 8~21)**

- [ ] 예약(Reservation) API 연동 100% (CRUD + 상태 전환)
- [ ] 스케줄(Schedule) API 연동 (기본 CRUD)
- [ ] 상태 전환 로직 (FlightStatus 4단계)

**Week 6 (5월 22~28)**

- [ ] 스케줄 상태 전환 완성 (ATD/ATA 기록)
- [ ] 승무원 스케줄(Crew Schedule) API 연동
- [ ] 비즈니스 규칙 4개 UI 반영
- [ ] 권한 기반 UI 제어 초안

**Week 7~8 (5월 29~6월 11)**

- [ ] Dashboard 위젯 4개 구현
- [ ] Daily Flight Log 모든 필드 완성
- [ ] Documentation 서브페이지 착수 (Briefing, Management)

**Week 9 (6월 12~18)**

- [ ] Documentation 서브페이지 완성 (FPL, W&B)
- [ ] Setting/System 완성

**Week 10 (6월 19~25)**

- [ ] 폼 유효성 검증 (모든 DetailPanel)
- [ ] 페이지네이션 & 정렬 적용

**Week 11 (6월 26~7월 2)**

- [ ] 토스트 알림 & 로딩 상태 (전사 적용)
- [ ] 비즈니스 규칙 완전 구현

**Week 12 (7월 3~9)**

- [ ] E2E 테스트 작성 & 실행
- [ ] 회귀 테스트 (Unit)
- [ ] 성능 최적화

**Week 13~14 (7월 10~18)**

- [ ] 크로스 브라우저 & 모바일 테스트
- [ ] 배포 자동화 (CI/CD)
- [ ] 문서화 & MVP 출시

---

## 7. 역할 및 책임

| 역할                 | 담당자         | 책임                                            | Phase별 |
| -------------------- | -------------- | ----------------------------------------------- | ------- |
| PM (프로젝트 관리자) | 김정훈         | 일정 추적, 이슈 관리, 스테이크홀더 소통         | 전체    |
| Dev Lead             | 김정훈, 정석호 | 기술 방향 결정, 아키텍처 설계, 코드 리뷰        | 전체    |
| FE Developer         | 김정훈         | 프론트엔드 전체 구현 (인증, API, UI, 테스트)    | P1~P5   |
| QA/Tester            | 김정훈, 정석호, 김규현 | 테스트 계획, E2E 테스트, 회귀 테스트    | P4, P5  |
| DevOps               | 김규현         | 배포 자동화, 인프라 관리                        | P5      |
| Backend Lead         | 정석호         | API 스펙 정의, 진행상황 공유                    | P1~P5   |

---

## 8. 성공 기준 (Definition of Done)

### 8.1 전체 프로젝트

- [ ] 모든 7개 모듈(Dashboard, Reservation, Schedule, Crew Schedule, Documentation, Resource, Setting) API 연동 완료
- [ ] 상태 전환 로직 완전 구현 (PermitStatus 7단계, FlightStatus 6단계)
- [ ] 비즈니스 규칙 8개 이상 구현 및 테스트
- [ ] Keycloak 인증 & 권한 기반 UI 제어 완료
- [ ] 페이지 초기 로딩 3초 이내 (Lighthouse 75 이상)
- [ ] 테스트 커버리지 60% 이상
- [ ] 크로스 브라우저 & 모바일 반응형 검증 완료
- [ ] 배포 자동화 구성 (GitHub Actions)
- [ ] 운영 가이드 & API 통합 가이드 작성 완료

### 8.2 Phase별 완료 기준

**Phase 1**:

- [ ] 로그인/로그아웃 정상 동작
- [ ] API 클라이언트 테스트 통과 (Unit)
- [ ] Zustand Store 3개 이상 구축
- [ ] 토스트 알림 통합 (Sonner)
- [ ] 문서: .env.local 예시, 인증 가이드

**Phase 2**:

- [ ] Reservation, Schedule, Crew Schedule API 연동 100%
- [ ] 상태 전환 로직 완전 구현
- [ ] 비즈니스 규칙 4개 UI 반영
- [ ] 권한 기반 UI 제어 초안 완료
- [ ] 문서: API 통합 가이드

**Phase 3**:

- [ ] Dashboard 4개 위젯 + 실시간 업데이트
- [ ] Daily Flight Log 모든 필드
- [ ] Documentation 4개 서브페이지
- [ ] Setting/System 완성
- [ ] 문서: 모듈별 기능 명세

**Phase 4**:

- [ ] 모든 폼 유효성 검증 (Zod 스키마)
- [ ] 모든 CRUD 작업 토스트 알림
- [ ] 페이지네이션 & 정렬 (모든 ListPanel)
- [ ] 로딩 상태 UI (Skeleton/Spinner)
- [ ] 테스트 커버리지 50% 이상
- [ ] 문서: 코드 리뷰 체크리스트

**Phase 5**:

- [ ] E2E 테스트 5개 시나리오 통과
- [ ] Unit 테스트 30개 이상 통과 (회귀)
- [ ] Lighthouse 점수 75 이상
- [ ] 크로스 브라우저 테스트 통과 (5개 브라우저)
- [ ] 모바일 반응형 테스트 통과
- [ ] 배포 자동화 워크플로우 검증
- [ ] 문서: 배포 가이드, CHANGELOG.md

---

## 9. 변경 관리

### 9.1 변경 요청 프로세스

1. **식별**: 백엔드 엔티티 변경, 비즈니스 규칙 변경 등
2. **영향도 분석**: 몇 개 모듈에 영향? 일정 지연?
3. **결정**: PM 및 Dev Lead와 검토
4. **반영**: Phase 내 일정 조정 또는 차기 Phase로 연기
5. **추적**: 변경 이력 기록 (문서)

### 9.2 예상 변경 사항

- 백엔드 API 응답 스키마 변경 → 타입 정의 동기화 필요
- 권한 모델 변경 → Permission ID 및 Role 정의 수정
- 새로운 비즈니스 규칙 추가 → Phase 2 또는 4에서 처리
- 디자인 시안 추가 → Phase 4 UX 개선 단계에 반영

---

## 10. 성과 지표 (KPI)

| KPI               | 목표          | 측정 방법              | 주기          |
| ----------------- | ------------- | ---------------------- | ------------- |
| 기능 완성도       | 95% 이상      | Phase별 체크리스트     | Phase 종료 시 |
| 일정 달성도       | 90% 이상      | 실제 완료 vs 계획 일정 | 주간          |
| 테스트 커버리지   | 60% 이상      | Jest 리포트            | Phase 4 이후  |
| 성능 (Lighthouse) | 75 이상       | Lighthouse 점수        | Phase 4, 5    |
| 버그 발견률       | Phase당 < 5개 | 이슈 트래킹            | 주간          |
| 팀 만족도         | 4/5 이상      | 회고(Retrospective)    | 2주마다       |

---

## 11. 참고 자료 및 문서

- [도메인 정의서](./1-domain-definition.md) — 비즈니스 규칙 8개 명세
- [PRD](./2-prd.md) — 기능 요구사항, 우선순위 (P0/P1/P2)
- [프로젝트 구조](./4-project-structure.md) — 디렉토리 구조, 컴포넌트 패턴
- [ERD](./6-erd.md) — 데이터 모델, 엔티티 관계
- Backend Swagger API: `http://192.168.0.16:8093/swagger-ui/index.html`

---

**문서 제어**

| 항목             | 내용                         |
| ---------------- | ---------------------------- |
| 최종 검토일      | 2026-04-17                   |
| 다음 검토 예정일 | Phase 1 완료 후 (2026-05-07) |
| 담당자           | junghoon                     |
| 승인 상태        | 작성 완료                    |

**변경 이력**

| 버전  | 수정 일자  | 수정자   | 변경 내용                                                     |
| ----- | ---------- | -------- | ------------------------------------------------------------- |
| 1.0.0 | 2026-04-16 | junghoon | 초안 작성                                                     |
| 1.1.0 | 2026-04-17 | junghoon | 검토 기반 수정: 일정 재조정, 리스크 보강, 기술 스택 Task 추가 |
