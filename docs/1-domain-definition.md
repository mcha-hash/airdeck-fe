# AirDeck 도메인 정의서


| 항목     | 내용         |
| ------ | ---------- |
| 버전     | 2.5.0      |
| 작성일    | 2026-04-20 |
| 최종 수정일 | 2026-07-07 |
| 작성자    | junghoon   |

### 참조 문서

- [PRD](./2-prd.md)
- [프로젝트 구조](./4-project-structure.md)
- [ERD](./6-erd.md)
- [도메인 관계 가이드](./10-domain-relations.md)

### 변경 이력


| 버전    | 날짜         | 작성자      | 변경 내용                                                                                                                                                        |
| ----- | ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성                                                                                                                                                        |
| 1.1.0 | 2026-04-16 | junghoon | PermitStatus 흐름 정비, PassengerInfo/Passenger 역할 구분, 권한 모델 보강(P007, Sales Rep), 비즈니스 규칙 섹션 신설, CrewScheduleEntry¹ 엔티티 추가, FlightSegment↔FlightSchedule 참조 관계 명시 |
| 1.2.0 | 2026-04-16 | junghoon | 문서 교차 검토 반영 — Heliport status 필드 추가, P003 설명 보완, Executed 자동 전환 조건 명시, 스케줄 수동 생성 명확화, CrewScheduleEntry 취소 시 삭제 규칙, planned→confirmed 전환 조건에 허가 추가 |
| 2.0.0 | 2026-04-20 | junghoon | snake_case 20개 테이블 스키마로 전면 개편: 도메인 재분류 (Sales/Operation/Resource/System), Keycloak 인증 이관, 신규 엔티티 추가 (crew_experience, briefing_sheet, weight_balance, operation_flightplan, weather_cache, file_metadata, heliport_clearance, system_event_log) |
| 2.1.0 | 2026-04-21 | junghoon | ERD v2.0.0 기반 도메인 엔티티/필드 네이밍 정렬 (TitleCase/camelCase), 예약 상태 5단계로 통일, USER/ROLE/PERMISSION 레이어 제거 반영, 엔티티명 FE TS 기준 통합 (ReservationContract, OperationSchedule, AircraftInfo, CustomerCompany, CustomerPassenger 등) |
| 2.2.0 | 2026-04-28 | junghoon | reservation_schedule / flight_passenger_manifest / operation_crew 엔티티 제거 — reservation_contract → operation_schedule 직결 (1:N), 탑승객·승무원 리스트를 operation_schedule.passengers[] / crew_assignments[] 임베디드 리스트로 통합 (B-016 스냅샷 의미는 name_snapshot/contact_snapshot 복사로 보존) |
| 2.3.0 | 2026-05-12 | junghoon | §2.5 Documentation 보강 — 4종 출력 문서(FPL · W&B · Briefing Sheet · Daily Flight Log) 의 PK 전략(scheduleID+version 3종, operation_date 1종)·PDF 컨트롤러 분리·단일 file_metadata 통합 보관 명시. Management 페이지의 후속 admin 기능 TODO 연결 |
| 2.4.0 | 2026-05-21 | junghoon | `system_event_log` 정의를 BE swagger `SystemEventLog` (2026-04-23 wide schema 확장본) 기준으로 정합 갱신 — audit-only(event_type/entity_type/entity_id/action/changes/user_id/user_ip/event_time/created_at 9필드) → audit+notification 통합 17필드 (event_category/severity/source_table/source_id/title/description/old_value/new_value/ip_address/user_agent/action_by/action_at/is_read/read_at/target_users/is_deleted). §2.7.2 감사 로그 화면 설명·§3.4 표 동시 갱신 |
| 2.5.0 | 2026-07-07 | junghoon | 승무원 역할 모델 재편(role=C/F/DISP 3종 + mission 7종 별축), 문서 12종 정의·PK 전략·OFP 개념, 연결편(trip), heliport 3축 필드, aircraft RETIRED status, currency/duty-limits/cabin-zone 도메인 추가, 인증 HttpOnly 쿠키 재서술. BE crewRole enum 정정 대기 명시. |


---

## 1. 시스템 개요

### 프로젝트 정보

- 프로젝트명: ACROSS AIRDECK
- 회사: K-Aviation
- 도메인: 헬리콥터 전세(차터) 운항 관리 시스템
- 기술 스택: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Zustand

### 시스템 목적

AirDeck은 헬리콥터 운항사의 핵심 운영 활동을 통합 관리하는 플랫폼이다. 운항 스케줄링, 예약 관리, 승무원 배정, 운항 문서화, 그리고 자원 관리를 한 곳에서 처리하여 운영 효율성을 극대화하고 규제 준수를 자동화한다.

### 대상 사용자

- 관리자: 시스템 관리, 사용자 및 권한 관리
- 디스패처: 운항 스케줄링, 승무원 배정, 실시간 운항 관리
- 조종사: 자신의 운항 스케줄, 브리핑, 운항 일지 확인
- 영업팀: 고객 예약 관리, 계약 상태 추적
- 경영진: 운항 현황 대시보드, 통계 분석

---

**주석:**
- ¹ CrewScheduleEntry는 v2.0.0 ERD에서 `OperationCrew` 로 개명되었다가, v2.2.0 에서 별도 엔티티가 폐기되고 `operation_schedule.crew_assignments[]` 임베디드 리스트로 통합됨.
- ² FlightSegment는 `ReservationSchedule` 로 개명 후 v2.2.0 에서 제거됨 (`reservation_contract → operation_schedule` 1:N 직결). FlightSchedule는 `OperationSchedule` 로 개명됨.
- ³ FlightPassengerManifest는 v2.2.0 에서 제거되고 `operation_schedule.passengers[]` 임베디드 리스트로 통합됨 (운항 시점 스냅샷은 name_snapshot/contact_snapshot 복사로 보존).

---

## 2. 도메인 모듈 정의

### 2.1 Dashboard (대시보드)

**경로**: `/dashboard`

**목적**: 시스템의 실시간 운항 현황을 한눈에 파악할 수 있는 중앙 모니터링 센터

**핵심 엔티티**:

- DashboardStats: 주요 운항 지표

**주요 기능**:

- 당일 운항 스케줄 요약
- 진행 중인 비행편 수 표시
- 예약 대기 건수 모니터링
- 항공기 가용성 현황
- 완료된 운항 및 취소된 운항 집계

---

### 2.2 Charter Reservation (전세 예약 관리)

**경로**: `/charter-reservation`

**목적**: 고객의 헬리콥터 운송 요청을 접수하고 관리하는 영업 채널

**핵심 엔티티**:

- customer_company: 거래처 정보
- reservation_contract: 예약 계약 (고객사, 기간, 비용 등 계약 메타데이터)
- customer_passenger: 탑승객 마스터 정보

**주요 기능**:

- 거래처 등록 및 계약 상태 관리
- 계약 접수 및 기간 단위 예약 관리
- 비행 목적별 분류 및 계약 유형 관리 (단일편, 패키지, 월정액, 사용자정의)
- 계약 상태 추적 (`DRAFT` → `CONFIRMED` → `EXECUTING` → `COMPLETED`)
- 계약별 다수의 운항편 연결 (편도, 왕복, 다구간) — 편 단위 정보는 operation_schedule 에서 관리
- 탑승객 마스터 관리 (운항 시점 스냅샷은 operation_schedule.passengers[] 에 보존)
- 운항 문서 메타데이터 중앙화 관리 (file_metadata)

**상태 흐름** (`ReservationContract.status`):

```
DRAFT (초안)
    ↓
CONFIRMED (확정, 운항 가능)
    ↓
EXECUTING (운항 진행 중)
    ↓
COMPLETED (완료)

CANCELED (취소) ← 어느 단계에서든 가능
```

---

### 2.3 Schedule (운항 스케줄)

**경로**: `/schedule`

**목적**: 확정된 운항편의 상세 스케줄 관리 및 추적

**핵심 엔티티**:

- operation_schedule: 개별 운항편 (출발지, 목적지, 시간, 항공기) — 승무원 배정(`crew_assignments[]`), 탑승객 명단(`passengers[]`), 연결편 그룹 지시자(`tripId`, `legSequence`, `isTerminalLeg`, `restStartAt`) 을 보유
- operation_flightplan: 비행계획서 (ICAO FPL 양식 기반)
- briefing_sheet: 운항 브리핑 자료 (기상, NOTAM, 지도)
- weight_balance: 중량 및 평형 계산 문서 (이력 1:N)
- ofp: 운항계획서 (다중 레그, 연료·중량 FE 계산) — operation_schedule N:M 연결
- weather_cache: 외부 기상 API 캐시 (briefing_sheet에 참조)

**연결편(Trip) 개념 (2026-07-07)**:

하루 같은 승무원·기체로 공간 연속(이전 편 도착 = 다음 편 출발) 운항이 이어지는 다중 편을 "trip"으로 묶는다. operation_schedule 필드로 관리:
- `tripId` (UUID): 같은 trip에 속한 편들이 공유하는 식별자
- `legSequence` (정수): trip 내 순서 (1, 2, 3, ...)
- `isTerminalLeg` (boolean): trip 마지막 편 표시 (crew 휴식 블록 한정)
- `restStartAt` (datetime): 마지막 편 도착 후 휴식 시작 시각 (B-009 승무원 휴식 누진 적용)

**주요 기능**:

- 운항 기본 정보 입력 (출발지, 목적지, 시간)
- 항공기 및 승무원 배정 — `crew_assignments[]` 에 기장(C)/부기장(F)/운항관리사(DISP) 추가 (기종별 자격 검증). 승무원 임무(mission)는 기장/부기장/학생/교관/심사관/관찰자/운항관리사 7종 별도 축.
- 예정 시간(ETD/ETA) 및 예상 비행 시간(ETE) 관리
- 실제 시간(ATD/ATA) 기록
- 연료 관리 (출발 연료, 도착 연료, 소비량)
- 지연 상태 추적 및 사유 기록
- 탑승객 명단 임베디드 관리 (`passengers[]`, 운항 시점 스냅샷)
- 비행계획서 및 브리핑 자료 생성·관리

---

### 2.4 Crew Schedule (승무원 스케줄)

**경로**: `/crew-schedule`

**목적**: 승무원의 근무 일정을 통합 관리하고 자격 및 경력을 추적

**핵심 엔티티**:

- crew_member: 승무원 정보 (사원번호, 면허, 비행시간, 상태)
- crew_experience: 기종별 경력 이력 (자격 검증용, 누적시간/착륙 기록)

> 승무원의 운항 배정은 `operation_schedule.crew_assignments[]` 임베디드 리스트로 관리된다 (역할: pic/sic/crew, 근무 특수사항).

**주요 기능**:

- 승무원별 근무 일정 조회 (일별/주별/월별) — `operation_schedule.crew_assignments[]` 역인덱스
- 기종별 한정자격(Type Rating) 확인 및 관리
- 누적 비행시간 자동 관리 (운항 완료 시)
- 승무원 역할별 관리 (PIC, SIC, Crew)
- 기종별 경력 이력 추적 (자격 상태, 착륙 회수)
- operation_schedule.crew_assignments[] 추가 시 자격 검증 자동화

---

### 2.5 Documentation (문서 관리)

**경로**: `/documentation`

**목적**: 운항과 관련된 필수 문서를 중앙에서 생성, 저장, 배포

#### 문서 종류 및 PK 전략 (2026-07-07)

| 문서 | PK | 개정 | 엔티티 | 용도 |
|---|---|---|---|---|
| **운항 기본 문서** | | | | |
| FPL (Flight Plan) | `scheduleId` | version +1 | `operation_flightplan` | ICAO 양식 비행계획 |
| Weight & Balance | `scheduleId` | version +1 (1:N) | `weight_balance` | 중량·평형 계산 이력 |
| Briefing Sheet | `scheduleId` | version +1 | `briefing_sheet` | 운항 전 브리핑 |
| Daily Flight Log | `operation_date` | 날짜당 1건 | `daily_operation_log` | 일일 운항 기록 |
| OFP (Operational FPL) | `ofpId` | version +1 | `ofp`¹ | 다중 레그 운항계획서 |
| **승무원 자격 문서** | | | | |
| Logbook (비행기록부) | `registrationNo` (기단) | 누적 이력 | `logbook` | 항공기 비행 기록 |
| Flight Career Certificate | `employeeNo` | 누적 이력 | `flight-career-certificate` | 승무원 경력 증명 |
| Flight Experience Certificate | `employeeNo` | 누적 이력 | `flight-experience-certificate` | 승무원 자격 실적 |
| Flight Experience Retention | `employeeNo` | 누적 이력 | `flight-experience-retention` | 승무원 자격유지 증명 |
| **기타 문서** | | | | |
| Airworthiness Certificate | `registrationNo` (기단) | 누적 이력 | `airworthiness-certificate` | 항공기 감항증명서 |
| Passenger Manifest | `scheduleId` | version +1 | `passenger-manifest` | 탑승객 명단 |
| Takeoff/Landing Permit | `scheduleId` | version +1 | `takeoff-landing-permit` | 이착륙 허가 |

> ¹ 2026-07-07 OFP 신규: operation_schedule N개 다중선택 → OFP 1건으로 통합. `operation_schedule.tripId = ofp.ofpId` (N:1 FK, tripId 채번). PK = ofpId (UUID). 다중 레그 연료·중량 FE 계산 지원. 서버렌더 pdf, confirm, reject 엔드포인트 제공. 확정/반려는 `confirmedAt`/`rejectedAt`·`rejectReason` 타임스탬프 기반(별도 status enum 없음).

#### Endpoint 분리 원칙

- **PDF 생성·보관**: 각 문서별 전용 컨트롤러 4종 (`document-fpl-controller` / `document-wb-controller` / `document-briefing-sheet-controller` / `document-daily-flight-log-controller`) → 통합 path `GET /api/v1/documents/{type}/{key}` 로 노출.
- **Document Data CRUD**: `/api/v1/operational-schedules/{id}/wb`·`/briefing`·`/flightplan` (Briefing Sheet 의 Data 모델은 미확정).
- **단일 File DB**: 4종 PDF 파일은 모두 `file_metadata` 1개 스키마에 통합 보관. `DocumentResponse.type` enum (`FPL | WB | BRIEFING_SHEET | DAILY_FLIGHT_LOG`).

**서브 페이지**:

#### 2.5.1 Briefing (브리핑)

**경로**: `/documentation/briefing`

- 운항별 브리핑 자료 생성 (기상, NOTAM, 경로 요약)
- briefing_sheet 엔티티로 중앙화 관리
- weather_cache 참조로 기상 정보 통합
- file_metadata 연동으로 파일 저장 관리

#### 2.5.2 Management (문서 관리)

**경로**: `/documentation/management`

- file_metadata로 모든 운항 문서 메타데이터 중앙화 (파일명, 경로, 크기, 해시값, 상태)
- 문서 타입별 분류 (FPL, WB, BRIEFING_SHEET, DAILY_FLIGHT_LOG)
- 업로드 상태 추적 (`PENDING` / `COMPLETED` / `FAILED`)
- **현재**: Trash / Archive 라이프사이클 통합 관리 (ADMINISTRATOR 전용)
- **예정**: BE Swagger 의 file_metadata 관리 endpoint 확정 후, 전수 조회·중복 탐지·메타 강제 수정·CSV export 등 본격 admin 기능 추가

#### 2.5.3 Operational FPL (운항 비행계획서)

**경로**: `/documentation/operational-fpl`

- operation_flightplan 엔티티로 ICAO FPL 양식 관리
- 비행 경로, 고도, 예상 시간 등 기술 정보 기록
- file_metadata 연동으로 파일 저장 관리

#### 2.5.4 Weight & Balance (중량 및 균형)

**경로**: `/documentation/wb`

- weight_balance 엔티티로 W&B 계산 이력 저장 (operation_schedule 1:N)
- 항공기 탑재 중량 및 무게중심 기록
- 승객 객실 존(Cabin Zone) 기반 CG 분배: FWD(전방)/MID(중앙)/AFT(후방)
- operation_schedule.passengers[].cabinZone 에서 승객 존 배정 후 자동 집계
- 안전성 검증 상태 추적 (`DRAFT` / `CALCULATED` / `APPROVED` / `EXECUTED`)

#### 2.5.5 Daily Flight Log (일일 운항 일지)

**경로**: `/documentation/daily-flight-log`

- daily_operation_log 엔티티로 하루 운항 실적 기록
- 근무 요약 (아침, 낮, 저녁, 야간)
- 기상 및 NOTAM 관찰사항 기록
- 운항 성과 및 특이사항 기록
- file_metadata 연동으로 파일 저장 관리
- system_event_log로 모든 생성/수정/삭제 이력 추적

---

### 2.6 Resource (리소스 관리)

**경로**: `/resource`

**목적**: 운항에 필요한 인적, 물적 자원을 통합 관리

**서브 페이지**:

#### 2.6.1 Fleet (항공기 관리)

**경로**: `/resource/fleet`

- 항공기 등록 및 정보 관리
- 기종: AW139, H160, AW169, S-76D, Bell 429, BK117 D-3, AW189, H145, Bell 505
- 상태 추적 (AVAILABLE, IN_FLIGHT, MAINTENANCE, GROUNDED)
- 정비 이력 관리

**핵심 엔티티**: `AircraftInfo` (DB: `aircraft_info`)

#### 2.6.2 Crew (승무원 관리)

**경로**: `/resource/crew`

- 승무원 기본 정보 관리 (사원번호, 면허, 생년월일)
- 기종별 자격 및 경력 관리 (crew_experience)
- 누적 비행시간 자동 관리
- 역할: C(기장), F(부기장), DISP(운항관리사) + 임무(mission): C/F/S/T/H/O/DISP

**핵심 엔티티**: `CrewMember`, `CrewExperience` (DB: `crew_member`, `crew_experience`)

**자격유지(Currency) (2026-07-07)**:

법정 3요건을 추적하는 API 엔드포인트 `GET /crew-members/{employeeNo}/currency` 제공:
- ①최근비행경험(Recent Flight): 90일 내 이착륙 3회 충족 여부
- ②야간비행(Night Flight): 90일 내 야간 이착륙 1회 충족 여부  
- ③계기비행(Instrument): 180일 내 계기 6시간 AND 계기접근 6회 충족 여부

각 요건당 충족·미충족, 자격유지 기한(currentUntil), 최근 실적 일자 포함. 승무원 상세 페이지와 대시보드 위젯에서 표시.

**근무한도(Duty Limits) (2026-07-07)**:

FOM 2.8.1 규정 준수를 위한 누적 한도 추적. API 엔드포인트 `GET /crew-members/{employeeNo}/duty-limits` 제공:
- 카테고리별(예: 승무시간 28일, 연속 근무 7일 등) 사용량(used), 한도(limit), 잔여(remaining) 추적
- exceeded 플래그로 한도 초과 표시
- 대시보드 위젯과 상세 섹션에서 진행 막대로 시각화

**승무원 역할 분류 (2026-07-07)**:

| 축 | 코드 | 설명 | 선택 시점 |
|---|---|---|---|
| **role** (역할) | C | 기장 (Captain) — 운항 책임자 | 운항 배정 시 |
| | F | 부기장 (First Officer) | 운항 배정 시 |
| | DISP | 운항관리사 (Dispatcher) | 운항 배정 시 |
| **mission** (임무) | C | 기장 (normal duty) | 승무원 가용 임무로 설정 |
| | F | 부기장 (normal duty) | 승무원 가용 임무로 설정 |
| | S | 학생 (Student) — 교육 중 | 승무원 가용 임무로 설정 |
| | T | 교관 (Instructor) — 훈련 담당 | 승무원 가용 임무로 설정 |
| | H | 심사관 (Examiner) — 검정 담당 | 승무원 가용 임무로 설정 |
| | O | 관찰자 (Observer) — 승무원 아님 | 승무원 가용 임무로 설정 |
| | DISP | 운항관리사 (Dispatcher) | 승무원 가용 임무로 설정 |

> **FE 모델**: role=C/F/DISP 3종만 사용 (`src/lib/status.ts:CREW_ROLE`). mission 7종은 별도 축으로 승무원별 availableMission 으로 관리.
> **BE swagger 상태**: crewRole enum 이 아직 C/F/S/T/H/O/DISP 7종으로 정의되어 있음. FE role C/F/DISP + mission 7종 모델로의 정정 대기 (docs/10-domain-relations.md §9 참조).

#### 2.6.3 Clients (고객사 관리)

**경로**: `/resource/clients`

- 거래처 정보 관리 (회사명, 사업자등록번호)
- 거래 상태 추적 (ACTIVE, SUSPENDED, INACTIVE)
- 대표자, 연락처, 주소 정보 관리

**핵심 엔티티**: `CustomerCompany` (DB: `customer_company`)

#### 2.6.4 Heliports (헬기장 관리)

**경로**: `/resource/heliports`

- 운항 가능 헬기장 정보 관리 (위치, 좌표, 운영시간)
- 헬기장 필드 3축 분류 (2026-07-07):
  - **heliportType** (REGISTERED/OFF_AIRPORT): 항공청 등록 여부
  - **heliportSubtype** (PUBLIC/PRIVATE/HOSPITAL/MILITARY): 운영 목적
  - **heliportForm** (SURFACE/ROOFTOP/OFFSHORE): 물리 형태
- 헬기장 상태: ACTIVE (운영 중), INACTIVE (비활성)
- 이·착륙 허가 이력 관리 (`HeliportClearance`)

**핵심 엔티티**: `HeliportInfo`, `HeliportClearance` (DB: `heliport_info`, `heliport_clearance`)

#### 2.6.5 Passengers (탑승객 관리)

**경로**: `/resource/passengers`

- 탑승객 마스터 정보 관리 (이름, 연락처, 그룹)
- 개인정보보호 동의 상태 추적 (AGREED, PENDING, WITHDRAWN)
- 데이터 만료 일자 관리
- Soft delete 지원 (deleted_at)

**핵심 엔티티**: `CustomerPassenger` (DB: `customer_passenger`)

---

### 2.7 Setting (시스템 설정)

**경로**: `/setting`

**목적**: 시스템 전역 설정, 감시/감독 로그, 캐시 관리

**서브 페이지**:

#### 2.7.1 System (시스템 설정)

**경로**: `/setting/system`

- 사이트 제목 및 브랜딩 정보
- 유지보수 모드 관리
- 기본 타임존 설정 (기본값: Asia/Seoul)
- 날짜 형식 설정 (기본값: YYYY-MM-DD)
- 알림 이메일 설정
- `AppSetting` 엔티티로 전역 설정값 관리

**핵심 엔티티**: `AppSetting` (DB: `app_setting`)

#### 2.7.2 System Event Log (감시/감독 로그)

**경로**: `/setting/audit`

- 비즈니스 이벤트 분류별 기록 (event_category — SCHEDULE_STATUS_CHANGE / FLIGHT_HOURS_ACCRUED / CREW_LICENSE_EXPIRED_WARN 등)
- 엔티티별 변경 이력 (`SystemEventLog` — `source_table + source_id` soft 참조)
- 사용자 IP / User-Agent / action_at 타임스탬프 / old_value · new_value 직렬화 기록
- 사용자 알림(notification) 통합: `severity / is_read / read_at / target_users`

**핵심 엔티티**: `SystemEventLog` (DB: `system_event_log`)

#### 2.7.3 인증 & 권한 (외부 인증 시스템)

**경로**: 백엔드 인증 서버 (`/api/v1/auth/*`)

- 사용자 인증 및 세션 관리는 백엔드 경유 JWT 토큰으로 처리
- 기본 역할: Administrator, Dispatcher, Pilot, Sales Rep, Viewer
- 권한 설정은 BE 관리 (상세는 `src/types/api.ts` 의 `RoleResponse`/`UserInfoResponse` 참조)
- FE는 JWT 토큰 검증으로 접근 제어 수행, 인증 흐름은 `docs/7-execution-plan.md` §Phase 0.4~0.6 참조

---

## 3. 엔티티 관계도

### 3.1 영업/계약 도메인 (Sales Domain)

```
customer_company (거래처)
├─ company_name, business_registration_number (고유)
├─ representative_name, phone, email
└─ status (ACTIVE/SUSPENDED/INACTIVE)

customer_company → reservation_contract (1:*)
    reservation_contract (예약 계약, 계약 메타데이터)
    ├─ contract_number, contract_type (UK)
    ├─ contract_start_date, contract_end_date
    ├─ status (DRAFT→CONFIRMED→EXECUTING→COMPLETED / CANCELED)
    ├─ estimated_cost, notes
    └─ → operation_schedule (1:*)   ※ 계약별 운항편 직결, 편 단위 정보는 operation_schedule 에서 관리

customer_passenger (탑승객 마스터, 원본 데이터)
├─ name, contact, group (internal/external)
├─ consent_status (AGREED/PENDING/WITHDRAWN)
├─ data_expiry_date
└─ deleted_at (soft delete)

customer_passenger ↘ operation_schedule.passengers[].customer_passenger_id (참조)
    ※ operation_schedule.passengers[] 는 운항 시점 스냅샷 임베디드 리스트
       (name_snapshot, contact_snapshot 복사 보존 → 원본 변경/삭제 시에도 과거 운항 기록 보존)
```

### 3.2 운항 도메인 (Operations Domain)

```
operation_schedule (운항 스케줄)
├─ reservation_contract_id (FK, nullable - 예약 없이 직접 생성 가능)
├─ aircraft_info_id (FK, 기체)
├─ origin_heliport_id, destination_heliport_id (헬리포트 코드)
├─ estimated_departure, estimated_arrival
├─ actual_departure (ATD), actual_arrival (ATA)
├─ status (PENDING→PLANNED→CONFIRMED→IN_FLIGHT→FINISHED / CANCELED)
├─ fuel_departure, fuel_arrival, fuel_consumption
├─ delay_reason, passenger_count, notes
├─ tripId, legSequence, isTerminalLeg, restStartAt (연결편 속성)   ※ 2026-07-07 추가
├─ crew_assignments[] (임베디드 리스트, 승무원 배정)
│    ├─ crew_member_id (FK)
│    ├─ role (C/F/DISP)   ※ C 1건 필수, F/DISP 선택. mission 별도
│    ├─ mission (C/F/S/T/H/O/DISP, 임무 분류)   ※ 2026-07-07 추가
│    └─ duty_notes
└─ passengers[] (임베디드 리스트, 운항 시점 스냅샷)
     ├─ customer_passenger_id (FK)
     ├─ name_snapshot, contact_snapshot   ※ 운항 당시 값 복사 보존
     ├─ cabinZone (FWD/MID/AFT)   ※ 2026-07-07 추가
     ├─ boardingStatus (BOOKED/CHECKED_IN/BOARDED/NO_SHOW/CANCELED)
     ├─ seat_number
     └─ notes

operation_schedule → operation_flightplan (1:1)
    operation_flightplan (ICAO FPL 양식 기반 비행계획서)
    ├─ fpl_identifier, departure_airfield, destination_airfield
    ├─ aircraft_type, proposed_departure_time, proposed_cruise_level
    ├─ route, endurance_time, alternate_airfield, remarks
    ├─ status (DRAFT→FILED→APPROVED→ACTIVE→CLOSED)
    └─ file_metadata_id (파일 링크)

operation_schedule → briefing_sheet (1:1)
    briefing_sheet (운항 브리핑 자료)
    ├─ weather_cache_id (기상 데이터 참조)
    ├─ weather_summary, notam_summary, route_summary
    ├─ hazards_and_notes
    └─ file_metadata_id (파일 링크)

operation_schedule → weight_balance (1:*)
    weight_balance (중량 및 평형 계산, 이력 저장)
    ├─ wb_document_number
    ├─ total_weight, center_of_gravity
    ├─ max_allowable_weight, max_forward_cg, max_aft_cg
    ├─ status (DRAFT→CALCULATED→APPROVED→EXECUTED)
    ├─ calculated_at
    └─ file_metadata_id (파일 링크)

operation_schedule ↘ ofp (N:1, 2026-07-07)   ※ operation_schedule.tripId = ofp.ofpId (FK)
    ofp (운항계획서, 다중 레그 = Trip)
    ├─ ofpId (UUID, = 멤버 스케줄의 tripId)
    ├─ scheduleIds[] (N개 operation_schedule, leg 순번=배열 순서)
    ├─ version / latestVersion (개정 스냅샷)
    ├─ totalFuelKg, totalWeightKg (FE 계산 결과)
    ├─ picConfirmed (PIC 확인 플래그)
    ├─ confirmedAt (확정 시각) / rejectedAt·rejectReason (반려)
    └─ file_metadata_id (pdf 링크, server-render)

operation_schedule → daily_operation_log (*:1)
    daily_operation_log (일일 운항 로그)
    ├─ operation_date (UNIQUE)
    ├─ morning_duty_summary, day_duty_summary
    ├─ evening_duty_summary, night_duty_summary
    ├─ weather_observations, notam_observations
    ├─ performance_notes
    └─ file_metadata_id (파일 링크)

weather_cache (기상 API 캐시)
├─ location_code (헬리포트 코드)
├─ request_time, valid_until
├─ weather_json (API 응답 JSON)
└─ data_source (기상청, AVWX 등)
```

### 3.3 자원 도메인 (Resource Domain)

```
aircraft_info (기체)
├─ registration_mark (UNIQUE, 등록부호 HL####)
├─ aircraft_type (AW139, H160 등)
├─ manufacturer, year_of_manufacture
├─ max_passengers, max_takeoff_weight
├─ home_base_heliport_id (정박지)
├─ status (AVAILABLE/IN_FLIGHT/MAINTENANCE/GROUNDED/RETIRED)   ※ 2026-07-07 RETIRED 추가
├─ fuel_type, fuel_capacity
├─ last_maintenance_date, next_maintenance_date
└─ notes

aircraft_info → operation_schedule (1:*)
    (여러 운항에 배정, 동일 시간대 중복 금지)

crew_member (승무원)
├─ employee_number (UNIQUE)
├─ name, date_of_birth, phone, email, address
├─ license_type (ATPL/CPL/PPL), license_number
├─ license_expiry_date, status (active/on_leave/retired)
├─ total_flight_hours (누적)
└─ created_at, updated_at

crew_member → crew_experience (1:*)
    crew_experience (기종별 경력, 자격 검증용)
    ├─ aircraft_type (자격 보유 기종)
    ├─ total_hours (기종별 누적 시간)
    ├─ total_landings (착륙 회수)
    ├─ last_flight_date
    ├─ qualification_status (qualified/expired/suspended)
    └─ created_at, updated_at

crew_member ↘ operation_schedule.crew_assignments[].crew_member_id (참조)
    (여러 운항에 배정, 동일 시간대 중복 금지)

heliport_info (헬리포트, 2026-07-07)
├─ heliport_code (UNIQUE, IATA 또는 자체)
├─ heliport_name
├─ heliportType (REGISTERED/OFF_AIRPORT) — 등록 여부
├─ heliportSubtype (PUBLIC/PRIVATE/HOSPITAL/MILITARY) — 운영 목적
├─ heliportForm (SURFACE/ROOFTOP/OFFSHORE) — 물리 형태 (신규)
├─ status (ACTIVE/INACTIVE)
├─ address, latitude, longitude, elevation
├─ operating_hours, contact_phone, contact_email
├─ remarks
└─ created_at, updated_at

heliport_info → heliport_clearance (1:*)
    heliport_clearance (이·착륙 허가 이력)
    ├─ clearance_date, clearance_type (takeoff/landing/both)
    ├─ authorized_aircraft_types
    ├─ valid_from, valid_until
    ├─ clearance_status (active/expired/suspended)
    ├─ issued_by, remarks
    └─ created_at, updated_at

heliport_info ← operation_schedule (origin/destination FK)
    (여러 운항의 출발지/목적지로 사용)
```

### 3.4 공통/시스템 도메인 (System Domain)

```
file_metadata (파일 메타데이터, 중앙화)
├─ file_name, file_path, file_type (pdf, docx 등)
├─ file_size (bytes), content_hash (중복 방지)
├─ upload_status (PENDING/COMPLETED/FAILED)
├─ document_type (briefing/fpl/wb/log)
├─ uploaded_by_user_id (JWT 토큰 사용자)
├─ uploaded_at
└─ created_at, updated_at

file_metadata ← operation_flightplan (1:1)
file_metadata ← briefing_sheet (1:1)
file_metadata ← weight_balance (1:1)
file_metadata ← daily_operation_log (1:1)

app_setting (시스템 설정, 독립)
├─ setting_key (UNIQUE, 구분값)
├─ setting_value
├─ setting_type (string/number/boolean 등)
├─ description
└─ updated_at

system_event_log (감사 로그 + 알림 통합, 독립)
├─ event_category (이벤트 분류, BE free-string — SCHEDULE_STATUS_CHANGE / FLIGHT_HOURS_ACCRUED / CREW_LICENSE_EXPIRED_WARN 등)
├─ severity (INFO/WARN/ERROR/CRITICAL/DEBUG)
├─ source_table (변경된 entity 의 테이블명, 예: operation_schedule)
├─ source_id (변경된 entity 의 ID — soft 참조, FK 제약 없음)
├─ title (이벤트 요약 제목)
├─ description (이벤트 상세 설명)
├─ old_value (변경 전 값, 직렬화 문자열)
├─ new_value (변경 후 값, 직렬화 문자열)
├─ ip_address (클라이언트 IP)
├─ user_agent (클라이언트 User-Agent)
├─ action_by (동작 수행 사용자 — JWT subject)
├─ action_at (이벤트 발생 시각)
├─ is_read (알림 읽음 여부)
├─ read_at (읽음 처리 시각)
├─ target_users (알림 대상 — 직렬화 형식 BE 협의 미확정)
└─ is_deleted (soft delete 플래그)
```

> 2026-04-23 BE 가 audit-only 에서 알림(notification) 기능을 통합한 wide schema 로 확장. 본 정의는 2026-05-21 BE swagger (`src/types/api.ts:5074`) 정합 갱신본.

---

## 4. 상태 흐름

### 4.1 operation_schedule Status (운항 상태)

```
PENDING (대기) ← operation_schedule 생성 시 기본 상태
    ↓ (PIC, 항공기 등 필수 정보 충족 시)
PLANNED (계획)
    ↓
CONFIRMED (확정)
    ↓
IN_FLIGHT (비행중) ← actual_departure 기록 시 자동
    ↓
FINISHED (완료) ← actual_arrival 기록 시 자동

CANCELED (취소) ← IN_FLIGHT 를 제외한 모든 상태에서 가능
```

**상태별 의미**:

- `PENDING`: operation_schedule 생성 직후 기본 상태. 필수 정보(승무원, 항공기 등)가 미충족된 상태
- `PLANNED`: 항공기, PIC가 배정되어 운항 계획이 수립된 상태
- `CONFIRMED`: 항공기, 승무원, 비행계획서 승인 모두 완료된 상태
- `IN_FLIGHT`: actual_departure (ATD) 기록 시 자동 전환
- `FINISHED`: actual_arrival (ATA) 기록 시 자동 전환 → crew_assignments[] 의 PIC, SIC crew_member.total_flight_hours 자동 갱신
- `CANCELED`: 운항이 취소된 최종 상태 (`IN_FLIGHT` 상태에서는 불가)

### 4.2 reservation_contract Status (계약 상태)

```
DRAFT (초안)
    ↓
CONFIRMED (확정, 운항 가능)
    ↓
EXECUTING (운항 진행 중)
    ↓
COMPLETED (완료) ← 계약 내 모든 operation_schedule이 FINISHED 시 자동

CANCELED (취소) ← 어느 단계에서든 가능
```

**상태별 의미**:

- `DRAFT`: 초안 상태, 내부 검토 중 (UI 서브상태 Requested/Quoting/Quoted/Holding 은 이 상태에서 표시)
- `CONFIRMED`: 확정된 계약, 디스패처가 operation_schedule 생성 가능
- `EXECUTING`: 계약 내 운항이 진행 중
- `COMPLETED`: 계약의 모든 일정이 완료된 최종 상태
- `CANCELED`: 계약 취소 (고객 또는 운항사 판단)

### 4.3 aircraft_info Status (항공기 상태)

```
AVAILABLE (가용)
    ↓
IN_FLIGHT (운행 중) → AVAILABLE (돌아옴)
    ↓ (정비 필요)
MAINTENANCE (정비 중) → AVAILABLE (완료)

GROUNDED (운항 금지) ← 중대 결함
    ↓ (수리 완료)
AVAILABLE (가용)

RETIRED (퇴역) ← operation_schedule 배정 불가
```

**상태별 의미**:

- `AVAILABLE`: 운항 가능 상태, operation_schedule 배정 가능
- `IN_FLIGHT`: 현재 운행 중
- `MAINTENANCE`: 정기/비정기 정비 중
- `GROUNDED`: 안전상 이유로 운항 금지 상태
- `RETIRED`: 퇴역 항공기 (영구 미배정)¹

> ¹ 2026-07-07 추가. FE 코드 상수(`src/lib/status.ts:FLEET_STATUS`)에는 RETIRED 포함. BE swagger enum 지원 확인 필요.

### 4.4 customer_company Status (거래처 상태)

```
ACTIVE (계약 중)
    ↓
SUSPENDED (거래 중단) ← 일시 중지
    ↓
INACTIVE (비활성)
```

**상태별 의미**:

- active: 거래처와 계약 체결 중
- suspended: 거래 중단 (임시)
- inactive: 거래 종료된 비활성 상태

---

## 5. 비즈니스 규칙

### 5.1 승무원 배정 규칙 (B-001 ~ B-003)

**B-001: 기종 한정자격 보유 필수**
- operation_schedule.crew_assignments[] 에 crew_member 를 추가할 때, 해당 crew_member 는 operation_schedule 의 기체 기종에 대한 crew_experience 레코드를 반드시 보유해야 함
- crew_experience.qualification_status 가 'qualified' 인 경우만 추가 가능

**B-002: 시간대별 중복 배정 금지**
- 동일 시간대(겹치는 estimated_departure ~ estimated_arrival)에 한 crew_member 가 여러 operation_schedule 의 crew_assignments[] 에 동시 등장할 수 없음

**B-003: 기장(C) 필수, 부기장(F)/운항관리사(DISP) 선택**
- operation_schedule.crew_assignments[].role 이 'C' 인 항목은 운항마다 정확히 1건 필수
- operation_schedule.crew_assignments[].role 이 'F', 'DISP' 인 항목은 선택 (각 0~1건)

### 5.2 항공기 배정 규칙 (B-004 ~ B-005)

**B-004: 상태 기반 배정 가능성**
- aircraft_info.status가 `AVAILABLE`인 경우에만 operation_schedule 배정 가능
- `MAINTENANCE`, `GROUNDED` 상태의 항공기는 배정 불가

**B-005: 시간대별 중복 배정 금지**
- 동일 시간대(겹치는 estimated_departure ~ estimated_arrival)에 한 aircraft_info를 여러 operation_schedule에 배정할 수 없음

### 5.3 예약 → 스케줄 전환 규칙 (B-006 ~ B-009)

**B-006: Confirmed 상태에서만 스케줄 생성**
- reservation_contract.status 가 `CONFIRMED` 일 때, 디스패처가 해당 계약에 연결된 operation_schedule 을 생성 가능
- operation_schedule.reservation_contract_id 로 계약-운항 관계 추적

**B-007: 스케줄 독립 생성 허용**
- operation_schedule 을 계약 없이 직접 생성할 수 있음 (reservation_contract_id = NULL)

**B-008: 예약 취소 시 스케줄 상태 변경**
- reservation_contract.status 가 `CANCELED` 로 전환되면, 연관된 모든 operation_schedule 은 `CANCELED` 상태로 변경

**B-009: 모든 스케줄 완료 시 계약 자동 완료**
- reservation_contract 에 연결된 모든 operation_schedule 이 `FINISHED` 가 되면, reservation_contract.status 는 자동으로 `COMPLETED` 로 전환 가능

### 5.4 운항 상태 전환 규칙 (B-010 ~ B-014)

**B-010: Pending → Planned 자동 전환**
- operation_schedule 생성 직후 상태는 `PENDING`
- aircraft_info_id 와 기장(C, `crew_assignments[].role='C'` 항목 1건) 가 모두 배정되면 자동으로 `PLANNED` 로 전환

**B-011: Planned → Confirmed 조건부 전환**
- `PLANNED`에서 `CONFIRMED`로 전환하려면 운항 허가(비행계획서 승인 등)가 완료되어야 함

**B-012: ATD 기록 시 In-Flight 전환**
- operation_schedule.actual_departure (ATD)가 기록되면 status는 자동으로 `IN_FLIGHT`로 전환

**B-013: ATA 기록 시 Finished 전환**
- operation_schedule.actual_arrival (ATA) 가 기록되면 status 는 자동으로 `FINISHED` 로 전환
- 이때 crew_assignments[] 에 포함된 기장(C) 및 부기장(F) 의 crew_member.total_flight_hours 자동 갱신 (실제 비행시간 = ATA - ATD)

**B-014: 취소 상태 전환**
- operation_schedule은 `IN_FLIGHT` 상태를 제외한 모든 상태에서 `CANCELED`로 전환 가능

### 5.5 탑승객 정보 관리 규칙 (B-015 ~ B-017)

**B-015: 탑승객 마스터는 원본 데이터 보유**
- customer_passenger 는 개인 정보의 원본
- soft delete 적용: deleted_at 필드로 논리적 삭제

**B-016: 운항 탑승객 명단은 스냅샷 (임베디드)**
- operation_schedule 생성/탑승 확정 시, 해당 운항의 탑승객을 operation_schedule.passengers[] 에 임베디드 항목으로 기록
- 각 항목은 customer_passenger_id 외에도 name_snapshot, contact_snapshot 을 함께 복사 보존
- 이후 customer_passenger 원본이 변경/삭제되어도 과거 운항 기록의 passengers[] 는 변경되지 않음 (규제 제출용 증거 자료)

**B-017: 탑승객 정보 일관성**
- operation_schedule.passengers[] 의 탑승객 목록은 운항 확정 시점에 reservation_contract 합의된 탑승객 리스트와 일치해야 함

### 5.6 헬리포트 운영 규칙 (B-018 ~ B-019)

**B-018: 비활성 헬리포트 차단**
- heliport_info.status가 'inactive'인 경우, 해당 헬리포트를 origin 또는 destination으로 사용하는 신규 예약/스케줄 생성 불가
- 기존 스케줄은 영향받지 않음

**B-019: 인가 이력 검증**
- operation_schedule 생성 시, origin과 destination의 heliport_clearance가 현재 유효한지 검증
- clearance_status='active'이고 valid_from ≤ now ≤ valid_until인 레코드 필수

### 5.7 데이터 무결성 규칙 (B-020 ~ B-022)

**B-020: 비행시간 자동 갱신**
- operation_schedule.status 가 `FINISHED` 가 되면, crew_assignments[] 에 포함된 기장(C) 및 부기장(F) 의 crew_member.total_flight_hours 에 실제 비행시간(actual_arrival - actual_departure) 을 추가

**B-021: 일일 운항 로그 중복 방지**
- daily_operation_log는 operation_date 필드가 UNIQUE
- 동일 날짜에 여러 로그 생성 불가 (수정만 가능)

**B-022: 탑승객 데이터 만료**
- customer_passenger.data_expiry_date가 경과하면, 자동 삭제 처리 또는 별도 아카이빙 가능

---

## 6. 사용자 역할 및 권한 모델

AirDeck의 사용자 인증 및 권한 관리는 **백엔드 인증 서버**를 통해 중앙 집중식으로 처리됩니다. 응용 시스템(FE)은 JWT 토큰 검증으로 접근 제어를 수행합니다.

> **외부 시스템으로 위임됨**: 사용자/역할/권한 데이터는 ERD v2.0.0 에서 제거되었으며, 백엔드 인증 서버에서 전담 관리합니다. FE는 토큰 기반 인증만 담당합니다. 상세 권한 구조는 [도메인 정의서 섹션 5](./1-domain-definition.md#5-비즈니스-규칙) 참조.

### 6.1 기본 역할 (Role)

백엔드 인증 서버에서 정의된 기본 역할:

| 역할 | 설명 |
| --- | --- |
| Administrator | 시스템 전체 관리, 사용자/권한/설정 관리 |
| Dispatcher | 운항 스케줄 및 승무원 배정 관리 |
| Pilot | 자신의 스케줄, 브리핑, 운항 일지 조회 및 기록 |
| Sales Rep | 예약 및 고객사 정보 관리 |
| Viewer | 대시보드 및 스케줄 조회 (읽기 전용) |

### 6.2 BE 경유 인증 흐름 (HttpOnly 쿠키 기반, 2026-07-07)

1. **로그인**: 사용자가 FE 로그인 폼에서 자격증명 제출
2. **토큰 발급**: 백엔드 `POST /api/v1/auth/login` 에서 HttpOnly 쿠키로 JWT 토큰 발급 (`Set-Cookie` 응답 헤더)
3. **자동 저장**: 브라우저가 HttpOnly 쿠키 자동 저장 (FE JavaScript 접근 불가, XSS 방지)
4. **자동 전송**: 모든 API 요청 시 쿠키가 자동으로 포함됨 (Bearer 헤더 불필요)
5. **권한 확인**: BE가 쿠키의 JWT 토큰에서 roles/permissionLevel 확인 후 접근 제어 수행

### 6.3 권한 관리 원칙

- **역할-기반 접근 제어 (RBAC)**: BE 에서 `Role` · `PermissionLevel` 정의
- **JWT Claims**: 토큰에 포함된 `roles`, `permissionLevel` 정보로 접근 제어
- **FE 보조 검증**: FE는 토큰 기반 UI 렌더링 제어 (메뉴 표시/숨김, CRUD 버튼 활성화/비활성화 등)
- **관리 선택사항**: 감사 로그(`SystemEventLog`) 및 권한 세부 정책은 BE 전담

---

## 7. 용어 사전

### 운항 관련 용어

| 용어       | 영문                                | 설명 | 데이터베이스 매핑 |
| -------- | --------------------------------- | ----- | --- |
| 기장       | Captain (C)                       | 운항 책임자, 최고 책임 조종사 | operation_schedule.crew_assignments[].role='C' |
| 부기장      | First Officer (F)                 | 기장을 보조하는 조종사 | operation_schedule.crew_assignments[].role='F' |
| 운항관리사   | Dispatcher (DISP)                 | 운항 통제·계획 담당 | operation_schedule.crew_assignments[].role='DISP' |
| 탑승객      | Passenger (customer_passenger)    | 항공편에 탑승하는 사람 | customer_passenger |
| 운항 명단    | Flight Manifest                   | 특정 운항의 탑승객 명단 (스냅샷 임베디드) | operation_schedule.passengers[] |
| 운항편수     | Flight (operation_schedule)       | 출발지에서 목적지까지의 단일 구간 운항 | operation_schedule |
| 예정 출발    | ETD (Estimated Time of Departure) | 계획된 이륙 시각 | operation_schedule.estimated_departure |
| 예정 도착    | ETA (Estimated Time of Arrival)   | 계획된 착륙 시각 | operation_schedule.estimated_arrival |
| 예상 소요시간  | ETE (Estimated Time En Route)     | 비행에 소요되는 예상 시간 | operation_schedule.estimated_flight_time |
| 실제 출발    | ATD (Actual Time of Departure)    | 실제 이륙 시각 | operation_schedule.actual_departure |
| 실제 도착    | ATA (Actual Time of Arrival)      | 실제 착륙 시각 | operation_schedule.actual_arrival |
| 비행계획서    | Operational FPL                   | ICAO 양식 기반 비행계획서 | operation_flightplan |
| 중량 및 균형  | Weight & Balance (W&B)            | 항공기 탑재 중량과 무게중심 관리 | weight_balance |
| 브리핑      | Briefing Sheet                    | 운항 전 승무원을 대상으로 한 정보 제공 | briefing_sheet |
| NOTAM    | Notice to Airmen                  | 항공 관련 공지사항 (활주로 폐쇄, 공역 제한 등) | briefing_sheet.notam_summary |
| 헬기장      | Heliport                          | 헬리콥터 이착륙 시설 | heliport_info |
| 등록부호     | Registration Mark                 | 항공기 식별 부호 (HL로 시작하는 한국 등록 항공기) | aircraft_info.registration_mark |
| 인가       | Clearance                         | 헬기장 이·착륙 허가 | heliport_clearance |


### 시스템 관련 용어

| 용어    | 영문                        | 설명 | 데이터베이스 매핑 |
| ----- | ------------------------- | ----- | --- |
| 거래처  | Customer Company          | 계약을 맺은 고객사 | customer_company |
| 계약    | Contract                  | 거래처와의 서비스 제공 계약 | reservation_contract |
| 자격    | Qualification             | 특정 항공기 기종 운항에 필요한 자격 증명 | crew_experience.qualification_status |
| 한정    | Type Rating               | 특정 항공기 기종에 대한 조종사 자격 | crew_experience.aircraft_type |
| 누적 비행시간 | Total Flight Hours    | 승무원의 누적 비행 경험 시간 | crew_member.total_flight_hours |
| 기종별 비행시간 | Aircraft Type Hours | 특정 기종별 누적 시간 | crew_experience.total_hours |
| 착륙 회수 | Total Landings           | 기종별 누적 착륙 횟수 | crew_experience.total_landings |
| 파일 메타데이터 | File Metadata    | 업로드 문서의 메타정보 | file_metadata |
| 감시/감독 로그 | Audit Log        | 시스템 이벤트 기록 | system_event_log |
| 기상 캐시 | Weather Cache            | 외부 기상 API 응답 캐시 | weather_cache |


### 항공기 관련 용어

| 기종 | 기종명(aircraft_type) | 설명 |
| --- | --- | --- |
| AW139 | AW139 | 13-15인승 쌍발 헬리콥터 (해상 운송, 화물) |
| H160 | H160 | 12-16인승 쌍발 헬리콥터 (의료, 장거리) |
| AW169 | AW169 | 10-13인승 쌍발 헬리콥터 (다목적) |
| S-76D | S-76D | 12-14인승 쌍발 헬리콥터 (해상, VIP) |
| Bell 429 | Bell 429 | 7-9인승 쌍발 헬리콥터 (소형 다목적) |
| BK117 D-3 | BK117 D-3 | 10인승 쌍발 헬리콥터 (의료 수송) |
| AW189 | AW189 | 16-19인승 쌍발 헬리콥터 (대형 수송) |
| H145 | H145 | 6-10인승 쌍발 헬리콥터 (의료, 구조) |
| Bell 505 | Bell 505 | 5인승 단발 헬리콥터 (경량 다목적) |

※ aircraft_info.aircraft_type에 저장됨

### 헬기장 필드 분류 (2026-07-07)

헬기장은 3개 독립 축으로 분류됩니다.

**heliportType** (항공청 등록 여부):
| 값 | 설명 |
|---|---|
| REGISTERED | 항공청 등록 정식 헬기장 (Type A) |
| OFF_AIRPORT | 비정식 이착륙지 (Type B) |

**heliportSubtype** (운영 목적):
| 값 | 설명 |
|---|---|
| PUBLIC | 공공 공항 |
| PRIVATE | 민간 시설 (기업, 호텔 등) |
| HOSPITAL | 의료 시설 |
| MILITARY | 군 시설 |

**heliportForm** (물리 형태, 2026-07-07 신규):
| 값 | 설명 |
|---|---|
| SURFACE | 지표(도로변, 광장, 잔디밭) |
| ROOFTOP | 옥상 (건물·병원) |
| OFFSHORE | 해상(석유 플랫폼, 해양 조사) |


---

## 8. 시스템 운영 원칙

### 8.1 데이터 일관성

- 항공기 상태(aircraft_info.status) 변경 시 향후 operation_schedule과 자동 검증
- 승무원 비행시간(crew_member.total_flight_hours)은 operation_schedule.status=`FINISHED` 시에만 자동 갱신 (대상: crew_assignments[] 의 PIC, SIC)
- 탑승객 정보(operation_schedule.passengers[])는 운항 시점의 스냅샷 (name_snapshot/contact_snapshot 복사) → customer_passenger 원본 변경과 무관
- crew_experience 자격 검증: qualification_status='qualified'인 경우만 operation_schedule.crew_assignments[] 에 추가 가능

### 8.2 규제 준수

- 모든 운항 기록(operation_schedule, daily_operation_log)은 감시/감독 기관 제출용으로 보관
- 승무원 자격(crew_experience.qualification_status) 및 비행 시간 기록은 정확성 필수
- 헬리포트 인가(heliport_clearance) 검증 필수: clearance_status='active' & valid_from ≤ now ≤ valid_until
- 모든 변경 이력은 system_event_log에 기록 (감시 목적)

### 8.3 접근 제어 (백엔드 인증 서버 기반)

- 역할 기반 접근 제어 (RBAC): 백엔드가 발급한 JWT 토큰의 `roles[]` / `permissionLevel` 로 인가
- **인증 흐름 (2026-07-07 HttpOnly 쿠키 기반)**: `POST /api/v1/auth/login` → BE가 `Set-Cookie` 헤더로 HttpOnly 쿠키 발급 (자동 저장·전송) → `GET /api/v1/auth/me` 로 `UserInfoResponse` 조회. FE는 localStorage 토큰 사용 금지, 쿠키가 자동으로 API 요청에 포함됨.
- Pilot: 자신의 operation_schedule 조회만 가능 (생성/수정/삭제 불가)
- Sales Rep: reservation_contract, customer_company 관리 가능
- Dispatcher: operation_schedule (crew_assignments[], passengers[] 포함), operation_flightplan 등 운항 관리
- Viewer: 대시보드 및 operation_schedule 조회만 가능 (읽기 전용)
- Administrator: 모든 엔티티 접근 및 system_event_log, app_setting 관리

### 8.4 데이터 보호

- 탑승객 개인정보(customer_passenger)는 data_expiry_date 경과 후 자동 삭제 또는 아카이빙
- Soft delete: deleted_at 필드로 논리적 삭제 (물리적 삭제 금지)
- 의료 관련 정보(Medical 목적 운항)는 별도 강화된 보안 적용 (예: 암호화 저장)

---

## 9. 주요 비즈니스 프로세스

### 9.1 예약에서 실행까지의 프로세스

```
1. 계약 접수 (reservation_contract 생성)
   - customer_company 선택, 계약 기간, 비용, 특수 요구사항 입력
   - reservation_contract.status: `DRAFT`
   
2. 계약 확정 (Sales Rep / Dispatcher 승인)
   - 내부 검토 및 확정
   - reservation_contract.status: `CONFIRMED`
   
3. 운항 배차 (Dispatcher)
   - 확정된 reservation_contract 기반으로 operation_schedule 직접 생성 (편도, 왕복, 다구간 — 각 편을 개별 operation_schedule 로)
   - aircraft_info 배정, crew_assignments[] 에 PIC(필수)/SIC(선택)/Crew 추가
   - 탑승객은 passengers[] 에 임베디드로 추가 (name_snapshot/contact_snapshot 복사)
   - operation_schedule.status: `PENDING` → `PLANNED` (aircraft + PIC 충족 시 자동)

4. 운항 허가 확정
   - operation_flightplan 작성 및 승인
   - operation_schedule.status: `CONFIRMED`

5. 브리핑 및 문서 준비
   - briefing_sheet 생성 (weather_cache, NOTAM 참조)
   - weight_balance 계산
   - file_metadata로 모든 문서 등록

6. 운항 실행
   - actual_departure (ATD) 기록 → operation_schedule.status: `IN_FLIGHT`
   - actual_arrival (ATA) 기록 → operation_schedule.status: `FINISHED`

7. 완료 및 기록
   - daily_operation_log 작성 (해당 날짜)
   - crew_assignments[] 의 PIC/SIC crew_member.total_flight_hours 자동 갱신
   - 계약 내 모든 operation_schedule 이 FINISHED 면 reservation_contract.status: `COMPLETED`
```

### 9.2 일일 운항 준비 프로세스

```
1. 당일 운항 스케줄 확인
   - 대시보드에서 당일 operation_schedule 조회
   - estimated_departure 기준으로 필터링
   
2. 일일 운항 로그 초기화
   - daily_operation_log 생성 또는 기존 기록 검색 (operation_date UNIQUE)
   
3. 근무 배정
   - daily_operation_log: morning_duty_summary, day_duty_summary 등 설정
   
4. 운항별 승무원 배정
   - operation_schedule.crew_assignments[] 정의 (각 operation_schedule 마다)
   - PIC 1건 필수, SIC 0~1건, 추가 Crew 선택
   - crew_experience 자격 검증 (qualification_status='qualified')
   
5. 기상 및 허가 확인
   - weather_cache 조회 (location_code = origin, destination)
   - heliport_clearance 검증 (valid_from ≤ now ≤ valid_until)
   - briefing_sheet에 weather_summary, notam_summary 기록
   
6. 운항 실행
   - 각 operation_schedule ATD/ATA 모니터링
   - operation_schedule.status 자동 전환 추적
   
7. 일일 기록 완성
   - daily_operation_log: performance_notes, weather_observations 작성
   - 모든 운항 완료 후 system_event_log에 이벤트 기록
```

