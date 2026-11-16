# AirDeck 제품 요구사항 정의서 (PRD)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.7.0      |
| 작성일      | 2026-04-16 |
| 최종 수정일 | 2026-07-07 |
| 작성자      | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [프로젝트 구조](./4-project-structure.md)
- [ERD](./6-erd.md)

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용                                                                                                                      |
| ----- | ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성                                                                                                                      |
| 1.1.0 | 2026-04-16 | junghoon | Resource 권한 매핑, Crew Schedule CRUD, 비즈니스 규칙 UI 반영, 예약-스케줄 전환 UI, 기상/NOTAM Fallback 정책                   |
| 1.2.0 | 2026-04-16 | junghoon | 디자인 시스템 현행화 — 테마(라이트/다크), OKLCH 색상 체계, 레이아웃, 폰트, shadcn/ui 컴포넌트 현황 반영, 다국어 현재 상태 명시 |
| 1.3.0 | 2026-04-16 | junghoon | List-Detail 분할 패널 패턴 추가 — ResizablePanel 기반 페이지 레이아웃 구조 및 적용 페이지 목록 명세                            |
| 1.4.0 | 2026-04-16 | junghoon | 코드베이스 대비 구현 상태 반영 — 모듈별 구현 완료/미구현 표시, 뷰 모드·필터·데이터 소스 현황 업데이트                          |
| 1.5.0 | 2026-04-16 | junghoon | 코딩 컨벤션 추가 — React Compiler, Tailwind CSS 시맨틱 색상 매핑, Naming Convention                                            |
| 1.6.0 | 2026-04-21 | junghoon | ERD v2.0.0 기반 도메인/필드 네이밍 정렬 (TitleCase/camelCase), 예약 상태 5단계로 통일, BE 응답 슬림화(v2.1.0) 및 Keycloak 제거(v2.2.0) 반영 |
| 1.7.0 | 2026-07-07 | junghoon | 기술 스택 현행화 (React Query 5, PDF 라이브러리, next-themes), 인증 HttpOnly 쿠키로 정정, 배포 systemd 서비스 반영, 모듈 확장 (fleet-schedule, event-logs, transaction-logs), Documentation 11개 문서 명시, Resource 10개→ 권한 매핑 확장, Setting 5개 페이지 완성 |

---

## 1. 프로젝트 개요

### 1.1 제품 정보

- **제품명**: ACROSS AIRDECK
- **회사**: K-Aviation
- **도메인**: 헬리콥터 전세(차터) 운항 관리 시스템
- **기술 스택**: Vite + React Router SPA (React Compiler), TypeScript, Tailwind CSS v4, shadcn/ui (New York), Zustand 5, React Query 5 (서버 상태), PDF (@react-pdf/renderer 4.5, react-pdf 10.4)
- **참조 문서**: [도메인 정의서](./1-domain-definition.md)

### 1.2 제품 목표

헬리콥터 운항사의 핵심 운영 활동(운항 스케줄링, 예약 관리, 승무원 배정, 운항 문서화, 자원 관리)을 하나의 웹 플랫폼에서 통합 관리하여 운영 효율성을 극대화하고 규제 준수를 자동화한다.

### 1.3 릴리즈 범위

- **구현 범위**: 전체 10개 모듈 (Dashboard, Charter Reservation, Schedule, Fleet Schedule, Crew Schedule, Documentation, Resource, Event Logs, Transaction Logs, Setting) 및 11개 문서, 10개 리소스, 5개 설정 페이지
- **MVP 기준**: 모든 모듈의 핵심 기능이 동작해야 출시 가능

---

## 2. 백엔드 연동

### 2.1 API 정보

| 항목          | 내용                                                      |
| ------------- | --------------------------------------------------------- |
| 베이스 URL    | 배포 시 **접속한 origin** 자동 사용. 로컬 개발은 `.env` 의 `NEXT_PUBLIC_API_BASE_URL`(기본 `https://dev-airdeck.across-system.kr`) |
| API 스펙 문서 | `https://airdeck-be.across-system.kr/swagger-ui/index.html`          |
| 인증 방식     | BE 토큰 기반 (`/api/v1/auth/*`)                           |
| 응답 형식     | JSON (REST API)                                           |

### 2.2 연동 원칙

- 엔티티 구조는 백엔드와 빈번하게 변경될 수 있으므로, 프론트엔드 타입 정의는 API 응답 기반으로 유연하게 관리한다
- API 클라이언트는 중앙 집중식으로 관리하여, 베이스 URL 및 인증 토큰 처리를 일원화한다
- Swagger 문서를 기준으로 엔드포인트를 구현하되, 변경 시 프론트엔드 타입을 동기화한다

### 2.3 인증 흐름

```
1. 사용자가 로그인 페이지 접근
2. 로그인 ID/비밀번호를 입력하고 POST /api/v1/auth/login 호출
3. 백엔드 인증 서버가 Access Token + Refresh Token을 HttpOnly 쿠키로 발급
4. 쿠키가 자동 저장되고, 사용자 정보(fullName, loginId, roles) 로드
5. 모든 API 호출 시 HttpOnly 쿠키가 자동으로 포함됨 (FE 코드에서 토큰 직접 접근 불가)
6. Token 만료 시 POST /api/v1/auth/refresh로 자동 갱신
7. Refresh Token 만료 시 로그인 페이지로 리다이렉트
```

### 2.4 배포 환경 (클라우드)

2026-06-24 기준 FE·BE·Keycloak 모두 **AWS 클라우드**로 이전됨. (이전의 로컬 BE + Vercel/Cloudflare Tunnel 구성은 폐기.)

| 구성 | 도메인 | 비고 |
| ---- | ------ | ---- |
| FE (ops) | `https://airdeck.across-system.kr` | nginx(443) 가 `/` → FE, `/api` → BE, `/keycloak` → Keycloak 로 프록시 |
| FE (dev) | `https://dev-airdeck.across-system.kr` | 별도 EC2, 동일 구성. 개발·검증은 이쪽에서 한다 |
| BE (직접) | `https://airdeck-be.across-system.kr` | swagger·`gen:api`·로컬 dev 프록시 타깃용 |
| Keycloak | `https://keycloak.pullsky.com` | BE 경유 인증이라 FE 코드는 직접 참조 안 함 |

- **FE↔BE 는 same-origin**: 앱은 자기 도메인의 `/api` 를 호출하고 nginx 가 BE 로 프록시 → CORS 불필요. 2026-08-10 부터 배포 이미지는 `NEXT_PUBLIC_API_BASE_URL` 을 **주입하지 않고**, `getBaseUrl()`(`src/lib/api/base-url.ts`)이 `window.location.origin` 으로 폴백한다. 덕분에 도메인이 번들에 박히지 않아 dev·ops 가 **동일 이미지**를 공유한다. (로컬 개발은 `.env` 의 이 변수를 계속 사용)
- **dev/ops 2환경**: `airdeck.across-system.kr`(ops) · `dev-airdeck.across-system.kr`(dev). 러너 레이블로 배포 대상을 가른다.
- **CI/CD**: GitHub Actions(build) → GHCR → self-hosted runner(deploy, Podman). `/commit`(main push) → **dev**, `/release`(릴리스 PR 머지) → **ops** 승격(`:<sha>`→`:latest` 재태깅). 2026-07-01 이후 FE 배포는 systemd user 서비스(`airdeck-fe.service`)로 관리. 상세 절차는 `deploy/README.md`, 장애 대응은 `docs/13-cloud-ops-runbook.md` 참조.

---

## 3. 기능 요구사항

### 3.1 우선순위 체계

| 등급 | 의미                | 기준                               |
| ---- | ------------------- | ---------------------------------- |
| P0   | 필수 (Must Have)    | 없으면 시스템 운영 불가            |
| P1   | 중요 (Should Have)  | 운영 효율성에 직접적 영향          |
| P2   | 권장 (Nice to Have) | 사용자 편의성 향상, 추후 구현 가능 |

### 3.2 Dashboard (대시보드)

**경로**: `/dashboard`
**구현 상태**: 🔴 미구현 — 페이지 헤더만 존재, 위젯/통계 카드 미구현

| 기능                     | 우선순위 | 구현 | 설명                                                                                    |
| ------------------------ | -------- | ---- | --------------------------------------------------------------------------------------- |
| 당일 운항 스케줄 요약    | P0       | ❌   | 오늘 날짜 기준 OperationSchedule 목록을 상태별로 집계하여 표시                          |
| 진행 중인 비행편 수 표시 | P0       | ❌   | OperationSchedule.status가 IN_FLIGHT인 건수 표시 (페이지 진입 시 조회, 수동 새로고침 지원) |
| 예약 대기 건수           | P0       | ❌   | ReservationContract.status가 DRAFT인 예약 건수                                         |
| 항공기 가용성 현황       | P1       | ❌   | AircraftInfo 상태별(AVAILABLE/IN_FLIGHT/MAINTENANCE/GROUNDED) 집계                     |
| 완료/취소 운항 집계      | P1       | ❌   | 당일 기준 FINISHED, CANCELED 건수                                                      |

**권한**: P001 (`view_dashboard`) 보유 역할 접근 가능

---

### 3.3 Charter Reservation (전세 예약 관리)

**경로**: `/charter-reservation`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD, 상태 카드 구현 완료 (mock 데이터)

#### 목록 페이지

| 기능             | 우선순위 | 구현 | 설명                                              |
| ---------------- | -------- | ---- | ------------------------------------------------- |
| 예약 목록 조회   | P0       | ✅   | ReservationContract 목록을 Card/Grid 뷰로 표시   |
| 상태별 필터      | P0       | ✅   | ReservationContract.status 기준 필터 (select)    |
| 비행 목적별 필터 | P1       | ✅   | 계약 유형 기준 필터 (select)                     |
| 고객사별 필터    | P1       | ✅   | 회사명 텍스트 검색                               |
| 기간 필터        | P0       | ✅   | 날짜 범위 필터 (date-range)                      |
| 검색             | P1       | ✅   | 계약 번호 텍스트 검색                            |
| 정렬             | P1       | ❌   | 미구현                                           |
| 예약 상태 카드   | P0       | ✅   | ReservationStatusCards — 상태별 건수 집계 카드   |

#### 상세/등록/수정 페이지

| 기능                     | 우선순위 | 구현 | 설명                                                             |
| ------------------------ | -------- | ---- | ---------------------------------------------------------------- |
| 예약 등록                | P0       | ✅   | DetailPanel에서 신규 생성                                        |
| 예약 상세 조회           | P0       | ✅   | 우측 DetailPanel에서 상세 정보 표시                              |
| 예약 수정                | P0       | ✅   | DetailPanel에서 편집                                             |
| 예약 삭제                | P0       | ✅   | DetailPanel에서 삭제                                             |
| 상태 변경                | P0       | ❌   | ReservationContract.status 전환 (DRAFT→CONFIRMED→EXECUTING→COMPLETED/CANCELED) |
| 스케줄 생성 (수동)       | P0       | ❌   | CONFIRMED 상태에서 디스패처가 수동으로 OperationSchedule 생성   |
| 예약 취소 시 스케줄 연동 | P0       | ❌   | CANCELED 전환 시 연관 스케줄 연동                                |
| 다중 운항편 관리       | P0       | ❌   | 계약별 다수 OperationSchedule 추가, 수정, 삭제 (편 단위 정보는 OperationSchedule 에 직접 입력) |
| 탑승객 명부 관리         | P0       | ❌   | CustomerPassenger 관리                                           |
| 첨부 문서 관리           | P1       | ❌   | 파일 업로드/다운로드                                             |

**권한**: P003 (`manage_reservations`) — Administrator, Dispatcher, Sales Rep

---

### 3.4 Schedule (운항 스케줄)

**경로**: `/schedule`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD, 타임라인 뷰 구현 완료 (mock 데이터)

#### 목록 페이지

| 기능             | 우선순위 | 구현 | 설명                                                 |
| ---------------- | -------- | ---- | ---------------------------------------------------- |
| 스케줄 목록 조회 | P0       | ✅   | OperationSchedule 목록을 Card/Grid/Timeline 뷰로 표시 |
| 상태별 필터      | P0       | ✅   | OperationSchedule.status 기준 필터 (select)          |
| 항공기별 필터    | P1       | ✅   | AircraftInfo ID 텍스트 검색                         |
| 승무원별 필터    | P1       | ❌   | 미구현                                               |
| 기간 필터        | P0       | ✅   | 날짜 범위 필터 (date-range)                          |
| 검색             | P1       | ✅   | 출발지/목적지 텍스트 검색                            |
| 정렬             | P1       | ❌   | 미구현                                               |

#### 상세/등록/수정 페이지

| 기능             | 우선순위 | 구현 | 설명                                                                      |
| ---------------- | -------- | ---- | -------------------------------------------------------------------------- |
| 스케줄 등록      | P0       | ✅   | DetailPanel에서 신규 생성                                                |
| 스케줄 상세 조회 | P0       | ✅   | 우측 DetailPanel에서 상세 정보 표시                                      |
| 스케줄 수정      | P0       | ✅   | DetailPanel에서 편집                                                     |
| 스케줄 삭제      | P0       | ✅   | DetailPanel에서 삭제                                                     |
| 상태 변경        | P0       | ❌   | OperationSchedule.status 전환 로직 미구현                                |
| 실제 시간 기록   | P0       | ❌   | ATD, ATA 입력 시 IN_FLIGHT/FINISHED 자동 전환 미구현                     |
| 연료 관리        | P1       | ❌   | 미구현                                                                    |
| 지연 사유 기록   | P1       | ❌   | 미구현                                                                    |
| 탑승객 명부 연동 | P1       | ❌   | OperationSchedule.passengers[] 임베디드 명단 (운항 시점 스냅샷) 미구현                                      |

**권한**:

- 조회: P008 (`view_flights`) — Pilot, Viewer
- 관리: P002 (`manage_flights`) — Administrator, Dispatcher

---

### 3.5 Crew Schedule (승무원 스케줄)

**경로**: `/crew-schedule`
**구현 상태**: 🟡 부분 구현 — 타임라인 뷰와 승무원 선택 구현, CRUD 및 필터 미완성

| 기능                   | 우선순위 | 구현 | 설명                                           |
| ---------------------- | -------- | ---- | ---------------------------------------------- |
| 승무원 스케줄 조회     | P0       | ✅   | OperationSchedule.crew_assignments[] 임베디드 항목 기반 타임라인으로 시간대별 일정 표시 |
| 일별/주별/월별 뷰 전환 | P0       | ❌   | 미구현                                         |
| 근무 유형 표시         | P0       | ✅   | 타임라인에서 색상 구분 (역할별)               |
| 근무 일정 등록         | P0       | ❌   | 콘솔 로깅만 구현                               |
| 근무 일정 수정         | P0       | ❌   | 미구현                                         |
| 근무 일정 삭제         | P1       | ❌   | 미구현                                         |
| 승무원별 필터          | P1       | ❌   | 미구현                                         |
| 기종별 한정자격 확인   | P1       | ❌   | CrewExperience.qualificationStatus=QUALIFIED 검증 미구현 |
| 비행시간 누적 표시     | P1       | ❌   | CrewMember.totalFlightHours 표시 미구현       |
| OperationSchedule 연동 | P0       | ❌   | 미구현                                         |

**권한**:

- 조회: P004 (`manage_crew`) — Administrator, Dispatcher / P008 (`view_flights`) — Pilot (본인 스케줄만)
- 관리: P004 (`manage_crew`) — Administrator, Dispatcher

---

### 3.6 Documentation (문서 관리)

**경로**: `/documentation`

**구현 상태**: Documentation 모듈은 공통 레이아웃(DocumentSubnav + ResizablePanel) 구현 완료, 우측 패널은 useDocumentationStore(Zustand)로 관리. 총 11개 문서 페이지 + 관리 페이지.

#### 3.6.1 Daily Flight Log (일일 운항 일지)

**경로**: `/documentation/daily-flight-log`
**구현 상태**: 🟡 부분 구현 — ListPanel/DetailPanel 기본 구조, useDailyFlightLogStore(Zustand) 적용

| 기능               | 우선순위 | 구현 | 설명                                                |
| ------------------ | -------- | ---- | --------------------------------------------------- |
| 일지 목록 조회     | P0       | ✅   | DailyFlightLogListPanel 구현                        |
| 일지 작성/수정     | P0       | ✅   | DailyFlightLogDetailPanel 기본 구현                 |
| 근무 인원 기록     | P0       | ❌   | morningDuty, dayDuty, eveningDuty, nightDuty 미구현 |
| 노선별 승무원 기록 | P0       | ❌   | FlightCrewRoute 배정 미구현                         |
| 기상 정보 기록     | P1       | ❌   | 미구현                                              |
| NOTAM 기록         | P1       | ❌   | 미구현                                              |

#### 3.6.2 Operational FPL (운항 비행계획서)

**경로**: `/documentation/operational-fpl`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

| 기능          | 우선순위 | 구현 | 설명                                    |
| ------------- | -------- | ---- | --------------------------------------- |
| FPL 목록 조회 | P0       | ❌   | 비행계획서 목록 표시                    |
| FPL 작성      | P0       | ❌   | 항로, 고도, 예상 시간 등 기술 정보 입력 |
| FPL 상세 조회 | P0       | ❌   | 비행계획서 상세 내용 표시               |

#### 3.6.3 Weight & Balance (중량 및 균형)

**경로**: `/documentation/wb`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

| 기능             | 우선순위 | 구현 | 설명                          |
| ---------------- | -------- | ---- | ----------------------------- |
| W&B 목록 조회    | P0       | ❌   | 중량 및 균형 기록 목록 표시   |
| W&B 계산 작성    | P0       | ❌   | 탑재 중량, 무게중심 계산 입력 |
| 안전성 검증 표시 | P1       | ❌   | 허용 범위 초과 시 경고 표시   |

#### 3.6.4 Briefing (브리핑)

**경로**: `/documentation/briefing`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

| 기능             | 우선순위 | 구현 | 설명                                   |
| ---------------- | -------- | ---- | -------------------------------------- |
| 브리핑 자료 조회 | P0       | ❌   | 운항편별 브리핑 자료 목록 및 상세 조회 |
| 브리핑 자료 작성 | P0       | ❌   | 기상, NOTAM, 운항 계획 정보 입력       |

#### 3.6.5 Logbook (로그북)

**경로**: `/documentation/logbook`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

| 기능          | 우선순위 | 구현 | 설명           |
| ------------- | -------- | ---- | -------------- |
| 로그북 조회   | P0       | ❌   | 누적 비행시간 기록 |
| 로그북 기록   | P0       | ❌   | 비행 정보 입력 |

#### 3.6.6 Passenger Manifest (탑승객 명단)

**경로**: `/documentation/passenger-manifest`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

| 기능             | 우선순위 | 구현 | 설명                     |
| ---------------- | -------- | ---- | ------------------------ |
| 탑승객 명단 조회 | P0       | ❌   | 운항편별 탑승객 목록 표시 |
| 탑승객 명단 작성 | P0       | ❌   | 탑승객 정보 입력          |

#### 3.6.7 Takeoff/Landing Permit (이착륙 허가)

**경로**: `/documentation/takeoff-landing-permit`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

| 기능           | 우선순위 | 구현 | 설명          |
| -------------- | -------- | ---- | ------------- |
| 허가서 조회    | P0       | ❌   | 이착륙 허가서 |
| 허가서 발급    | P0       | ❌   | 신청 및 발급  |

#### 3.6.8 Flight Experience Certificate (비행 경험 증명)

**경로**: `/documentation/flight-experience-certificate`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

#### 3.6.9 Flight Career Certificate (비행 경력 증명)

**경로**: `/documentation/flight-career-certificate`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

#### 3.6.10 Flight Experience Retention (비행 경험 보유)

**경로**: `/documentation/flight-experience-retention`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

#### 3.6.11 Airworthiness Certificate (감항증명)

**경로**: `/documentation/airworthiness-certificate`
**구현 상태**: 🟡 부분 구현 — 플레이스홀더

#### 3.6.12 Management (문서 관리)

**경로**: `/documentation/management`
**구현 상태**: 🔴 기본 구조만 존재

| 기능           | 우선순위 | 구현 | 설명                          |
| -------------- | -------- | ---- | ----------------------------- |
| 문서 목록 조회 | P0       | ❌   | 운항 관련 문서 목록 표시      |
| 문서 업로드    | P0       | ❌   | 파일 업로드 및 메타 정보 입력 |
| 문서 다운로드  | P0       | ❌   | 문서 파일 다운로드            |
| 문서 검색      | P1       | ❌   | 문서명, 유형 기준 검색        |

**권한**: P007 (`manage_documents`) — Administrator, Dispatcher, Pilot

> **참고**: Briefing, Operational FPL, W&B는 문서 출력물 형태로, 엔티티 구조는 백엔드 API 스펙 확정 후 정의 예정. OFP(Operational Flight Plan)는 별도 운항 스케줄 모듈 내 탭(`/schedule` OFP 탭)으로 통합되어 있으며, 스케줄 다중선택 후 단일 OFP 생성 방식

---

### 3.7 Resource (리소스 관리)

**경로**: `/resource`

총 10개 리소스 관리 페이지를 제공한다.

#### 3.7.1 Fleet (항공기 관리)

**경로**: `/resource/fleet`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD 구현 완료 (mock 데이터)

| 기능             | 우선순위 | 구현 | 설명                                                  |
| ---------------- | -------- | ---- | ----------------------------------------------------- |
| 항공기 목록 조회 | P0       | ✅   | AircraftInfo 목록을 Card/Grid 뷰로 표시               |
| 상태별 필터      | P0       | ✅   | AircraftInfo.status 기준 필터 (select)               |
| 기종별 필터      | P1       | ✅   | 기종 텍스트 검색                                      |
| 항공기 등록      | P0       | ✅   | DetailPanel에서 신규 생성                             |
| 항공기 상세 조회 | P0       | ✅   | 우측 DetailPanel에서 표시                             |
| 항공기 수정      | P0       | ✅   | DetailPanel에서 편집                                  |
| 상태 변경        | P0       | ❌   | AircraftInfo.status 전환 로직 미구현 (ERD 4.3절 B-004) |

#### 3.7.2 Crew (승무원 관리)

**경로**: `/resource/crew`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD 구현 완료 (mock 데이터, 기본 뷰 Grid)

| 기능             | 우선순위 | 구현 | 설명                                        |
| ---------------- | -------- | ---- | ------------------------------------------- |
| 승무원 목록 조회 | P0       | ✅   | CrewMember 목록을 Card/Grid 뷰로 표시       |
| 면허별 필터      | P0       | ✅   | 면허 유형 기준 필터 (select)                |
| 기종 자격별 필터 | P1       | ✅   | CrewExperience 기종 텍스트 검색             |
| 승무원 등록      | P0       | ✅   | DetailPanel에서 신규 생성                   |
| 승무원 상세 조회 | P0       | ✅   | 우측 DetailPanel에서 표시                   |
| 승무원 수정      | P0       | ✅   | DetailPanel에서 편집                        |

#### 3.7.3 Clients (고객사 관리)

**경로**: `/resource/clients`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD 구현 완료 (mock 데이터)

| 기능             | 우선순위 | 구현 | 설명                                   |
| ---------------- | -------- | ---- | -------------------------------------- |
| 고객사 목록 조회 | P0       | ✅   | CustomerCompany 목록을 Card/Grid 뷰로 표시 |
| 상태별 필터      | P0       | ✅   | CustomerCompany.status 기준 필터 (select) |
| 고객사 등록      | P0       | ✅   | DetailPanel에서 신규 생성              |
| 고객사 상세 조회 | P0       | ✅   | 우측 DetailPanel에서 표시              |
| 고객사 수정      | P0       | ✅   | DetailPanel에서 편집                   |

#### 3.7.4 Heliports (헬기장 관리)

**경로**: `/resource/heliports`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD 구현 완료 (mock 데이터)

| 기능             | 우선순위 | 구현 | 설명                                    |
| ---------------- | -------- | ---- | --------------------------------------- |
| 헬기장 목록 조회 | P0       | ✅   | HeliportInfo 목록을 Card/Grid 뷰로 표시 |
| 유형별 필터      | P0       | ✅   | 타입 기준 필터 (select)                 |
| 상태별 필터      | P1       | ❌   | ACTIVE/INACTIVE 기준 필터 (select)     |
| 헬기장 등록      | P0       | ✅   | DetailPanel에서 신규 생성               |
| 헬기장 상세 조회 | P0       | ✅   | 우측 DetailPanel에서 표시               |
| 헬기장 수정      | P0       | ✅   | DetailPanel에서 편집                    |

#### 3.7.5 Passengers (탑승객 관리)

**경로**: `/resource/passengers`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD 구현 완료 (mock 데이터)

| 기능             | 우선순위 | 구현 | 설명                                      |
| ---------------- | -------- | ---- | ----------------------------------------- |
| 탑승객 목록 조회 | P0       | ✅   | CustomerPassenger 목록을 Card/Grid 뷰로 표시 |
| 그룹별 필터      | P1       | ✅   | 그룹 기준 필터 (select)                   |
| 탑승객 등록      | P0       | ✅   | DetailPanel에서 신규 생성                |
| 탑승객 상세 조회 | P0       | ✅   | 우측 DetailPanel에서 표시                |
| 탑승객 수정      | P0       | ✅   | DetailPanel에서 편집                     |
| 탑승객 삭제      | P0       | ❌   | soft delete (deleted_at) 미구현         |

#### 3.7.6 Waypoints (웨이포인트 관리)

**경로**: `/resource/waypoints`
**구현 상태**: 🟡 부분 구현 — List-Detail 패널 기본 구조

| 기능             | 우선순위 | 구현 | 설명                               |
| ---------------- | -------- | ---- | ---------------------------------- |
| 웨이포인트 목록  | P0       | ✅   | Card/Grid 뷰                       |
| 웨이포인트 등록  | P0       | ✅   | DetailPanel에서 신규 생성         |
| 웨이포인트 수정  | P0       | ✅   | DetailPanel에서 편집               |

#### 3.7.7 Military Permits (군 허가)

**경로**: `/resource/military-permits`
**구현 상태**: 🟡 부분 구현 — List-Detail 패널 기본 구조

| 기능           | 우선순위 | 구현 | 설명                         |
| -------------- | -------- | ---- | ---------------------------- |
| 허가서 목록    | P0       | ✅   | Card/Grid 뷰                 |
| 허가서 등록    | P0       | ✅   | DetailPanel에서 신규 생성   |
| 허가서 수정    | P0       | ✅   | DetailPanel에서 편집         |
| 만료 상태 표시 | P1       | ✅   | ACTIVE/EXPIRED 상태 배지     |

#### 3.7.8 Ops Clearances (운항 허가)

**경로**: `/resource/ops-clearances`
**구현 상태**: 🟡 부분 구현 — List-Detail 패널 기본 구조

| 기능           | 우선순위 | 구현 | 설명                         |
| -------------- | -------- | ---- | ---------------------------- |
| 허가서 목록    | P0       | ✅   | Card/Grid 뷰                 |
| 허가서 등록    | P0       | ✅   | DetailPanel에서 신규 생성   |
| 허가서 수정    | P0       | ✅   | DetailPanel에서 편집         |
| 상태 표시      | P1       | ✅   | DRAFT/APPROVED/EXPIRED 상태  |

#### 3.7.9 VIP Types (VIP 유형)

**경로**: `/resource/vip-types`
**구현 상태**: 🟡 부분 구현 — List-Detail 패널 기본 구조

| 기능          | 우선순위 | 구현 | 설명                   |
| ------------- | -------- | ---- | ---------------------- |
| VIP 유형 목록 | P0       | ✅   | Card/Grid 뷰           |
| VIP 유형 등록 | P0       | ✅   | DetailPanel에서 신규 생성 |
| VIP 유형 수정 | P0       | ✅   | DetailPanel에서 편집   |

#### 3.7.10 Fuel Defaults (연료 기본값)

**경로**: `/resource/fuel-defaults`
**구현 상태**: 🟡 부분 구현 — 노선별 연료 기본값 관리

| 기능               | 우선순위 | 구현 | 설명                                       |
| ------------------ | -------- | ---- | ------------------------------------------ |
| 연료 기본값 목록   | P0       | ✅   | 노선별 departureFuel 기본값 조회          |
| 연료 기본값 수정   | P0       | ✅   | 운항 스케줄 생성 시 auto-fill 소스        |

#### 3.7.11 Resource 권한 매핑

| 서브 모듈        | 조회 가능 역할                       | 관리 가능 역할            |
| ---------------- | ------------------------------------ | ------------------------- |
| Fleet            | Administrator, Dispatcher, Pilot     | Administrator, Dispatcher |
| Crew             | Administrator, Dispatcher            | Administrator, Dispatcher |
| Clients          | Administrator, Dispatcher, Sales Rep | Administrator, Sales Rep  |
| Heliports        | Administrator, Dispatcher, Pilot     | Administrator, Dispatcher |
| Passengers       | Administrator, Dispatcher            | Administrator, Dispatcher |
| Waypoints        | Administrator, Dispatcher, Pilot     | Administrator, Dispatcher |
| Military Permits | Administrator, Dispatcher            | Administrator, Dispatcher |
| Ops Clearances   | Administrator, Dispatcher            | Administrator, Dispatcher |
| VIP Types        | Administrator, Dispatcher            | Administrator, Dispatcher |
| Fuel Defaults    | Administrator, Dispatcher            | Administrator, Dispatcher |

> **참고**: Resource 모듈의 권한은 기존 Permission ID(P002~P004)를 활용하여 매핑하며, 필요 시 별도 Permission 추가를 백엔드와 협의

---

### 3.8 Setting (시스템 설정)

**경로**: `/setting`

총 5개 설정 페이지를 제공한다.

#### 3.8.1 Users (사용자 관리)

**경로**: `/setting/users`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, 필터, CRUD 구현 완료 (mock 데이터)

| 기능             | 우선순위 | 구현 | 설명                            |
| ---------------- | -------- | ---- | ------------------------------- |
| 사용자 목록 조회 | P0       | ✅   | User 목록을 Card/Grid 뷰로 표시 |
| 역할별 필터      | P1       | ✅   | 역할 기준 필터 (select)         |
| 사용자 등록      | P0       | ✅   | DetailPanel에서 신규 생성       |
| 사용자 수정      | P0       | ✅   | DetailPanel에서 편집            |
| 사용자 삭제      | P0       | ✅   | DetailPanel에서 삭제            |

**권한**: P005 (`manage_users`) — Administrator

#### 3.8.2 Roles (역할/권한 관리)

**경로**: `/setting/roles`
**구현 상태**: 🟢 높은 완성도 — List-Detail 패널, CRUD 구현 완료 (mock 데이터, Card 뷰만)

| 기능           | 우선순위 | 구현 | 설명                                   |
| -------------- | -------- | ---- | -------------------------------------- |
| 역할 목록 조회 | P0       | ✅   | Role 목록을 Card 뷰로 표시 (필터 없음) |
| 역할 등록      | P0       | ✅   | DetailPanel에서 신규 생성              |
| 역할 수정      | P0       | ✅   | DetailPanel에서 편집                   |
| 역할 삭제      | P0       | ❌   | 삭제 시 경고/사용자 목록 표시 미구현   |

**권한**: P005 (`manage_users`) — Administrator

#### 3.8.3 System (시스템 설정)

**경로**: `/setting/system`
**구현 상태**: 🔴 기본 구조만 — SystemSettingsForm 컴포넌트 호출만 존재

| 기능             | 우선순위 | 구현 | 설명   |
| ---------------- | -------- | ---- | ------ |
| 시스템 설정 조회 | P0       | ❌   | 미구현 |
| 시스템 설정 수정 | P0       | ❌   | 미구현 |
| 유지보수 모드    | P1       | ❌   | 미구현 |

**권한**: P006 (`system_settings`) — Administrator

#### 3.8.4 User Settings (사용자 설정)

**경로**: `/setting/user-settings`
**구현 상태**: 🟡 부분 구현 — BE 13필드 고정, FE 선반영 중

| 기능             | 우선순위 | 구현 | 설명                                     |
| ---------------- | -------- | ---- | ---------------------------------------- |
| 사용자 설정 조회 | P0       | ✅   | 개인화 설정 항목 조회                    |
| 사용자 설정 수정 | P0       | ✅   | 글자 크기, 테마 등 개인 설정 저장       |

> **참고**: 신규 사용자 설정 추가 시 BE 컬럼 + Swagger 갱신 선행 필수

**권한**: 로그인 사용자 본인만 접근

#### 3.8.5 Sessions (세션 모니터링)

**경로**: `/setting/sessions`
**구현 상태**: 🟡 부분 구현 — 2026-07-01 BE 구현완료, FE 연동 완료

| 기능             | 우선순위 | 구현 | 설명                      |
| ---------------- | -------- | ---- | ------------------------- |
| 세션 목록 조회   | P0       | ✅   | GET /admin/sessions 조회  |
| 세션 모니터링    | P0       | ✅   | 활성 세션 실시간 표시     |
| 강제 로그아웃    | P1       | ❌   | DELETE 세션 미구현        |

**권한**: P005 (`manage_users`) — Administrator

---

## 4. 공통 기능 요구사항

### 4.1 페이지 레이아웃 패턴 — List-Detail 분할 패널

대부분의 CRUD 페이지는 `ResizablePanel` 컴포넌트를 사용한 **좌우 분할 패널** 구조를 따른다.

```
┌─────────────────────────┬────────────────────────┐
│   ListPanel (좌측)       │   DetailPanel (우측)     │
│   - 필터/검색             │   - 상세 조회              │
│   - 목록 (카드/테이블/그리드)  │   - 등록/수정 폼           │
│   - 뷰 모드 전환           │   - 미선택 시 빈 상태 안내    │
│                         │                        │
│        ◀ 드래그 핸들 ▶      │                        │
└─────────────────────────┴────────────────────────┘
```

| 항목        | 사양                                            |
| ----------- | ----------------------------------------------- |
| 분할 비율   | 기본 70:30 (좌:우), 드래그로 조절 가능          |
| 조절 범위   | 최소 30% ~ 최대 70%                             |
| 드래그 핸들 | `GripVertical` 아이콘, 호버 시 표시             |
| 미선택 상태 | 우측 패널에 안내 메시지 + 새로 만들기 버튼 표시 |

**적용 페이지**:

| 모듈                | ListPanel               | DetailPanel               |
| ------------------- | ----------------------- | ------------------------- |
| Charter Reservation | ReservationListPanel    | ReservationDetailPanel    |
| Schedule            | ScheduleListPanel       | ScheduleDetailPanel       |
| Crew Schedule       | CrewScheduleListPanel   | CrewScheduleDetailPanel   |
| Daily Flight Log    | DailyFlightLogListPanel | DailyFlightLogDetailPanel |
| Resource/Fleet      | FleetListPanel          | FleetDetailPanel          |
| Resource/Crew       | CrewListPanel           | CrewDetailPanel           |
| Resource/Clients    | ClientsListPanel        | ClientsDetailPanel        |
| Resource/Heliports  | HeliportsListPanel      | HeliportsDetailPanel      |
| Resource/Passengers | PassengersListPanel     | PassengersDetailPanel     |
| Setting/Users       | UserListPanel           | UserDetailPanel           |
| Setting/Roles       | RoleListPanel           | RoleDetailPanel           |

### 4.2 목록 패널 (ListPanel) 공통

| 기능           | 우선순위 | 구현 | 설명                                                              |
| -------------- | -------- | ---- | ----------------------------------------------------------------- |
| 카드 뷰        | P0       | ✅   | 데이터를 카드 형태로 표시 (대부분 기본 뷰)                        |
| 그리드 뷰      | P0       | ✅   | 데이터를 그리드 형태로 표시 (뷰 전환 가능)                        |
| 타임라인 뷰    | P1       | ✅   | Schedule에서 갠트차트 스타일 표시 (일부 페이지만)                 |
| DynamicFilters | P0       | ✅   | 공통 DynamicFilters 컴포넌트로 필터 구성 (text/select/date-range) |
| 필터 초기화    | P0       | ✅   | DynamicFilters에서 일괄 초기화 지원                               |
| 빈 상태 표시   | P0       | ✅   | 데이터가 없을 때 안내 메시지 표시                                 |
| 페이지네이션   | P0       | ❌   | 미구현 — 전체 목록을 한 번에 렌더링                               |
| 정렬           | P1       | ❌   | 미구현                                                            |
| 로딩 상태 표시 | P0       | ❌   | mock 데이터 사용으로 미구현 (API 연동 시 구현 필요)               |

> **뷰 모드 지원 현황**: 대부분 Card/Grid 2가지, Schedule은 Card/Grid/Timeline 3가지, Crew Schedule은 Timeline만, Roles는 Card만 지원

### 4.3 상세 패널 (DetailPanel) 및 폼 공통

| 기능           | 우선순위 | 구현 | 설명                                                  |
| -------------- | -------- | ---- | ----------------------------------------------------- |
| 상세 조회      | P0       | ✅   | 좌측 목록에서 항목 선택 시 우측 패널에 상세 정보 표시 |
| 생성/수정      | P0       | ✅   | DetailPanel에서 폼 입력으로 CRUD 처리                 |
| 유효성 검증    | P0       | ❌   | 인라인 에러 표시 미구현                               |
| 저장 확인      | P0       | ❌   | 토스트 알림 미구현 (sonner 라이브러리 설치됨)         |
| 취소 확인      | P1       | ❌   | 변경사항 나가기 확인 다이얼로그 미구현                |
| 필수/선택 구분 | P0       | ❌   | 필수 필드 시각적 표시 미구현                          |

> **참고**: 폼의 필수/선택 필드 구성은 백엔드 DB 관리자와 협의 후 확정 예정

### 4.4 비즈니스 규칙 UI 반영

**구현 상태**: 🔴 전체 미구현 — API 연동 시 구현 예정

| 규칙                                | UI 처리 방식                                                    |
| ----------------------------------- | --------------------------------------------------------------- |
| 승무원 한정자격 미보유 시 배정 불가 | 항공기 기종에 해당 CrewExperience 없는 승무원은 선택 목록에서 비활성화 |
| 승무원 중복 배정 방지               | 동일 시간대 배정된 CrewMember 선택 시 경고 표시 및 저장 차단   |
| 항공기 중복 배정 방지               | 동일 시간대 배정된 AircraftInfo 선택 시 경고 표시 및 저장 차단 |
| 항공기 상태 기반 배정 제한          | MAINTENANCE, GROUNDED 상태 항공기는 선택 목록에서 비활성화    |
| 운항 상태 자동 전환                 | ATD 입력 시 IN_FLIGHT, ATA 입력 시 FINISHED 자동 전환         |
| IN_FLIGHT 상태 취소 불가            | 운항 중인 OperationSchedule의 취소 버튼 비활성화              |

### 4.5 권한 기반 UI 제어

**구현 상태**: 🔴 전체 미구현 — 백엔드 인증 서버(`/api/v1/auth/*`) 연동 후 `roles[]`/`permissionLevel` 기반으로 구현 예정

| 기능           | 우선순위 | 설명                                          |
| -------------- | -------- | --------------------------------------------- |
| 메뉴 접근 제어 | P0       | 권한이 없는 모듈의 LNB 메뉴 숨김              |
| CRUD 버튼 제어 | P0       | 권한에 따라 생성/수정/삭제 버튼 노출 제어     |
| 읽기 전용 모드 | P0       | 조회 권한만 있는 경우 폼을 읽기 전용으로 표시 |
| 권한 없음 안내 | P1       | 직접 URL 접근 시 권한 없음 페이지 표시        |

### 4.6 데이터 소스 및 상태 관리 현황

| 항목          | 현재 상태                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------- |
| 데이터 소스   | REST API + React Query 5 (`@tanstack/react-query`) — 40+ 서비스 레이어 (`src/services/`) 운영 |
| 상태 관리     | 서버 상태: React Query (자동 캐싱, 동기화) / UI 상태: 컴포넌트 `useState` 또는 Zustand      |
| Zustand Store | 17개 스토어 운영 (문서, 폼 draft, 토스트 등)                                              |
| 타입 정의     | `src/types/api.ts` (swagger 자동 생성, `gen:api` 명령, 직접 편집 금지)                      |

> **참고**: API 타입은 `npm run gen:api`로 BE swagger에서 자동 생성. BE swagger 업데이트 후 명령 재실행으로 FE 타입 동기화

---

## 5. UI/UX 요구사항

### 5.1 레이아웃 구조

```
┌──────────────────────────────────────────┐
│  Header (h-16, sticky)                   │
│  [☰ SidebarTrigger] [날짜/시간] [테마] [🔔] [프로필] │
├──────────┬───────────────────────────────┤
│ Sidebar  │     Main Content             │
│ (LNB)   │     (flex-1, bg-muted/40)     │
│ bg-card  │     padding: p-4 md:p-8       │
│ border-r │                               │
│          │                               │
└──────────┴───────────────────────────────┘
```

- **Header**: `bg-background/95` + `backdrop-blur`, 높이 64px, `position: sticky`
- **Sidebar**: shadcn/ui `SidebarProvider` + `SidebarInset` 패턴, 접이식 지원
- **메인 콘텐츠**: `flex-1 h-full overflow-hidden`

### 5.2 반응형 지원

| 디바이스 | 화면 너비    | 지원 수준                       |
| -------- | ------------ | ------------------------------- |
| 데스크톱 | 1280px 이상  | 전체 기능 지원                  |
| 태블릿   | 768px~1279px | 전체 기능 지원, LNB 접이식      |
| 모바일   | 767px 이하   | 핵심 조회 기능 지원, LNB 드로어 |

### 5.3 다국어 지원

| 항목        | 내용                                              |
| ----------- | ------------------------------------------------- |
| 현재 상태   | **미구현** — 영문 하드코딩 (HTML lang="ko")       |
| 지원 언어   | 한국어 (기본), 영어                               |
| 전환 방식   | 헤더 영역 토글 버튼으로 즉시 전환                 |
| 적용 범위   | UI 라벨, 메뉴명, 버튼 텍스트, 에러 메시지, 상태값 |
| 데이터 영역 | 사용자 입력 데이터는 번역하지 않음                |
| 구현 시기   | P2 — 핵심 기능 완료 후 적용 예정                  |

### 5.4 디자인 시스템

| 항목                | 내용                                                               |
| ------------------- | ------------------------------------------------------------------ |
| 컴포넌트 라이브러리 | shadcn/ui (New York 스타일)                                        |
| 스타일링            | Tailwind CSS v4                                                    |
| 아이콘              | Lucide React v0.554                                                |
| 색상 시스템         | OKLCH 색상 공간 기반 CSS 커스텀 변수                               |
| 폰트                | Pretendard Variable (가변 폰트, weight 45~920)                     |
| 테마                | 라이트/다크 모드 구현 완료 (next-themes 0.4, localStorage 저장)   |
| 기본 Radius         | 0.5rem (8px)                                                       |

#### 테마 색상 체계

| 토큰        | 용도                 | 라이트 모드    | 다크 모드   |
| ----------- | -------------------- | -------------- | ----------- |
| Primary     | 메인 액션, 활성 메뉴 | 보라색 계열    | 밝은 보라   |
| Secondary   | 보조 액션            | 연한 회색-파랑 | 어두운 회색 |
| Accent      | 호버/강조            | 중간 파랑      | 진한 회색   |
| Destructive | 위험/삭제            | 빨강           | 밝은 빨강   |
| Warning     | 경고                 | 호박색         | 밝은 호박색 |
| Success     | 성공                 | 초록           | 밝은 초록   |

> 상세 OKLCH 값은 `src/app/globals.css`에 정의

#### 설치된 주요 shadcn/ui 컴포넌트

- **기본 UI**: Button, Card, Badge, Label, Input, Textarea, Separator
- **폼**: Form, Checkbox, Radio Group, Select, Toggle, Switch
- **탐색**: Tabs, Breadcrumb, Navigation Menu, Dropdown Menu, Sidebar
- **데이터**: Table, Calendar, Date Picker, Pagination, Chart
- **팝업/피드백**: Dialog, Alert Dialog, Drawer, Popover, Tooltip, Toast (sonner)

### 5.5 코딩 컨벤션

#### 5.5.1 Vite + React Router & React 19

| 항목                   | 규칙                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| React Compiler         | 자동 메모이제이션 활용 — `useMemo`, `useCallback` 수동 사용 지양                                      |
| 수동 메모이제이션 예외 | 외부 라이브러리 참조 동등성 필요 시, 프로파일링으로 병목 확인 시, 부작용 트리거 의존성 배열에 사용 시 |
| 코드분할               | 페이지는 `src/router.tsx` 에서 라우트 단위 lazy 로드, 무거운 컴포넌트는 `@/lib/dynamic` 사용          |
| 라우팅                 | `@/lib/navigation` 사용 (`useRouter`, `usePathname`, `useSearchParams`), 링크는 `@/components/common/link` |

#### 5.5.2 Tailwind CSS & UI

| 항목              | 규칙                                                          |
| ----------------- | ------------------------------------------------------------- |
| 클래스 병합       | `cn()` 유틸리티 (`@/lib/utils`) 사용                          |
| CSS 파일 금지     | 신규 CSS 파일/모듈 생성 금지, Tailwind 유틸리티 클래스만 사용 |
| 컴포넌트 우선순위 | HTML 원시 요소보다 `shadcn/ui` 컴포넌트 우선 사용             |
| 반응형            | Mobile-first 접근 (기본 모바일, `md:`, `lg:`로 확장)          |

**시맨틱 색상 매핑 (상태 & 피드백)**:

| 상태                            | 배경 + 텍스트                                                                                             | 사용 맥락                |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------ |
| Success / Completed / Confirmed | `bg-success` + `text-success-foreground`                                                                  | 완료, 확정, 안전 표시    |
| Warning / Pending / Caution     | `bg-warning` + `text-warning-foreground`                                                                  | 대기, 주의, 임시 상태    |
| Fault / Error / Destructive     | `bg-destructive` + `text-destructive-foreground`                                                          | 오류, 삭제, 위험 알림    |
| In Progress / Active / Info     | `bg-primary` + `text-primary-foreground` (강조) 또는 `bg-accent` + `text-accent-foreground` (은은한 강조) | 진행 중, 활성 선택, 정보 |

**타이포그래피**: 표준 Tailwind 크기 사용, 극소 텍스트는 `globals.css`에 정의된 `.text-xxs` (10px), `.text-xxxs` (8px) 사용

#### 5.5.3 Naming Convention

**파일 & 디렉토리**:

- 모든 파일/폴더는 `kebab-case` (예: `aircraft-list.tsx`, `use-auth.ts`)
- 페이지 폴더는 URL 구조 준수 (예: `app/dashboard/settings`), 라우트는 `src/router.tsx` 에 등록

**코드**:

| 대상                  | 규칙                          | 예시                                  |
| --------------------- | ----------------------------- | ------------------------------------- |
| 컴포넌트 함수         | `PascalCase`                  | `export function AircraftInfoList()` |
| 컴포넌트 파일         | `kebab-case` (함수명과 매칭)  | `aircraft-info-list.tsx`              |
| 변수 & 함수           | `camelCase`                   | `fetchData`, `isLoading`              |
| Boolean               | `is`, `has`, `should` 접두사  | `isVisible`, `hasError`               |
| 이벤트 핸들러 (정의)  | `handle` 접두사               | `const handleSubmit = ...`            |
| 이벤트 핸들러 (props) | `on` 접두사                   | `<Button onClick={handleSubmit} />`   |
| Types & Interfaces    | `PascalCase`, `I` 접두사 금지 | `AircraftInfo` (not `IAircraftInfo`) |
| 글로벌 상수           | `UPPER_SNAKE_CASE`            | `MAX_RETRY_COUNT = 3`, `IN_FLIGHT`   |

---

## 6. 비기능 요구사항

### 6.1 성능

| 항목             | 기준                      |
| ---------------- | ------------------------- |
| 동시 접속자 수   | 10명                      |
| 페이지 초기 로딩 | 3초 이내                  |
| API 응답 처리    | 로딩 인디케이터 즉시 표시 |

### 6.2 데이터 관리

| 항목             | 기준                            |
| ---------------- | ------------------------------- |
| 데이터 보관 기간 | 1년                             |
| 삭제 정책        | soft delete 기본 적용           |
| 개인정보 만료    | 탑승객 데이터 만료 시 자동 처리 |

### 6.3 브라우저 지원

| 브라우저 | 지원 버전     |
| -------- | ------------- |
| Chrome   | 최신 2개 버전 |
| Edge     | 최신 2개 버전 |
| Safari   | 최신 2개 버전 |
| Firefox  | 최신 2개 버전 |

### 6.4 접근성

| 항목              | 기준                        |
| ----------------- | --------------------------- |
| 키보드 네비게이션 | 주요 기능 키보드 접근 가능  |
| 색상 대비         | WCAG 2.1 AA 수준            |
| 폼 라벨           | 모든 입력 필드에 label 연결 |

---

## 7. 제약 사항 및 의존성

### 7.1 백엔드 의존성

| 항목             | 내용                                                 |
| ---------------- | ---------------------------------------------------- |
| API 완성 일정    | 약 1주일 이내                                        |
| 엔티티 변경 빈도 | 빈번하게 수정 예정 — 프론트엔드 타입을 유연하게 관리 |
| 인증 시스템      | 백엔드 인증 API(`/api/v1/auth/*`) 가용성에 의존       |

### 7.2 외부 연동 시스템

| 시스템    | 용도                                | 상태                |
| --------- | ----------------------------------- | ------------------- |
| 기상 API  | 브리핑 및 DailyFlightLog 기상 정보  | 연동 방식 확인 필요 |
| NOTAM API | 브리핑 및 DailyFlightLog NOTAM 정보 | 연동 방식 확인 필요 |

### 7.3 미확정 항목

| 항목                     | 현재 상태                                      | 확정 시기        |
| ------------------------ | ---------------------------------------------- | ---------------- |
| 폼 필수/선택 필드 구성   | 백엔드 DB 관리자와 협의 필요                   | API 스펙 확정 후 |
| 테이블 컬럼 구성         | 페이지별 확정 필요                             | API 스펙 확정 후 |
| 디자인 시안 (Figma)      | 미확보                                         | TBD              |
| 기상/NOTAM API 연동 방식 | 미확정 — 확정 전까지 수동 텍스트 입력으로 운영 | 백엔드 협의 후   |
