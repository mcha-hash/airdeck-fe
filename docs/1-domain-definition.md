# AirDeck 도메인 정의서


| 항목     | 내용         |
| ------ | ---------- |
| 버전     | 1.2.0      |
| 작성일    | 2026-04-16 |
| 최종 수정일 | 2026-04-16 |
| 작성자    | junghoon   |

### 참조 문서

- [PRD](./2-prd.md)
- [사용자 시나리오](./3-user-scenario.md)
- [프로젝트 구조](./4-project-structure.md)

### 변경 이력


| 버전    | 날짜         | 작성자      | 변경 내용                                                                                                                                                        |
| ----- | ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성                                                                                                                                                        |
| 1.1.0 | 2026-04-16 | junghoon | PermitStatus 흐름 정비, PassengerInfo/Passenger 역할 구분, 권한 모델 보강(P007, Sales Rep), 비즈니스 규칙 섹션 신설, CrewScheduleEntry 엔티티 추가, FlightSegment↔FlightSchedule 참조 관계 명시 |
| 1.2.0 | 2026-04-16 | junghoon | 문서 교차 검토 반영 — Heliport status 필드 추가, P003 설명 보완, Executed 자동 전환 조건 명시, 스케줄 수동 생성 명확화, CrewScheduleEntry 취소 시 삭제 규칙, planned→confirmed 전환 조건에 허가 추가 |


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

- Reservation: 예약 건 (고객사, 비행 목적, 여러 세그먼트 포함)
- FlightSegment: 하나의 예약에 포함된 개별 운항편
- PassengerInfo: 예약/운항 시점의 탑승객 스냅샷 (해당 운항에 탑승하는 승객의 이름, 연락처 등 사본)

**주요 기능**:

- 예약 접수 및 상담 기록
- 비행 목적별 분류 (VIP, Medical, Cargo, Survey, Training, Charter, Emergency)
- 허가 상태 추적 (Requested → Quoting → Quoted → Holding → Confirmed → Executed)
- 다중 세그먼트 지원 (편도, 왕복, 다구간)
- 탑승객 명부 관리
- 첨부 문서 관리 (허가서, 보험, 승인서 등)

**상태 흐름**:

```
Requested (고객 요청 접수)
    ↓
Quoting (내부 검토 및 견적 작성)
    ↓
Quoted (견적 제시 완료)
    ↓
Holding (고객 승인 대기)
    ↓
Confirmed (허가 확정)
    ↓
Executed (운항 실행 완료)

Canceled (취소) ← 어느 단계에서든 가능
```

---

### 2.3 Schedule (운항 스케줄)

**경로**: `/schedule`

**목적**: 확정된 운항편의 상세 스케줄 관리 및 추적

**핵심 엔티티**:

- FlightSchedule: 개별 운항편 (출발지, 목적지, 시간, 항공기, 승무원)

**주요 기능**:

- 운항 기본 정보 입력 (출발지, 목적지, 시간)
- 항공기 및 승무원 배정
- 예정 시간(ETD/ETA) 및 예상 비행 시간(ETE) 관리
- 실제 시간(ATD/ATA) 기록
- 연료 관리 (출발 연료, 도착 연료, 소비량)
- 지연 상태 추적 및 사유 기록
- 탑승객 수 및 탑승자 명부 연동

---

### 2.4 Crew Schedule (승무원 스케줄)

**경로**: `/crew-schedule`

**목적**: 승무원의 근무 일정을 통합 관리하고 자격 및 피로도를 추적

**핵심 엔티티**:

- CrewMember: 승무원 정보 (자격, 비행시간, 역할)
- CrewScheduleEntry: 승무원 일별 근무 배정 (근무 유형, 배정된 운항편)

**주요 기능**:

- 승무원별 근무 일정 조회 (일별/주별/월별)
- 근무 유형 관리 (비행 근무, 대기, 휴무, 교육, 휴가)
- 기종별 한정자격(Qualification) 확인
- 비행시간 누적 관리
- 승무원 역할별 관리 (PIC, SIC, Crew)
- FlightSchedule 배정 시 근무 일정과 자동 연동

---

### 2.5 Documentation (문서 관리)

**경로**: `/documentation`

**목적**: 운항과 관련된 필수 문서를 중앙에서 생성, 저장, 배포

**서브 페이지**:

#### 2.5.1 Briefing (브리핑)

**경로**: `/documentation/briefing`

- 운항 전 필수 정보 제공 (기상, NOTAM, 운항 계획)
- 승무원 대상 브리핑 자료

#### 2.5.2 Management (문서 관리)

**경로**: `/documentation/management`

- 각종 운항 관련 문서 저장소
- 문서 버전 관리 및 접근 제어

#### 2.5.3 Operational FPL (운항 비행계획서)

**경로**: `/documentation/operational-fpl`

- 운항 허가 신청 시 필요한 비행계획서 작성
- 항로, 고도, 예상 시간 등 기술 정보 포함

#### 2.5.4 Weight & Balance (중량 및 균형)

**경로**: `/documentation/wb`

- 항공기 탑재 중량 계산
- 무게 중심 확인
- 안전성 검증

#### 2.5.5 Daily Flight Log (일일 운항 일지)

**경로**: `/documentation/daily-flight-log`

- 매일 운항 현황 및 성과 기록
- 근무 인원 기록 (아침, 낮, 저녁, 야간)
- 노선별 운항 승무원 기록
- 운항 성과 및 특이사항 기록
- 기상 정보 기록
- NOTAM 기록

---

### 2.6 Resource (리소스 관리)

**경로**: `/resource`

**목적**: 운항에 필요한 인적, 물적 자원을 통합 관리

**서브 페이지**:

#### 2.6.1 Fleet (항공기 관리)

**경로**: `/resource/fleet`

- 항공기 등록 및 정보 관리
- 기종: AW139, H160, AW169, S-76D, Bell 429, BK117 D-3, AW189, H145, Bell 505
- 상태 추적 (available, in-flight, maintenance, grounded)
- 정비 이력 관리

**핵심 엔티티**: Aircraft

#### 2.6.2 Crew (승무원 관리)

**경로**: `/resource/crew`

- 승무원 기본 정보 관리
- 자격 및 한정(Qualification) 관리
- 누적 비행시간 관리
- 역할: PIC (Pilot in Command), SIC (Second in Command), Crew

**핵심 엔티티**: CrewMember

#### 2.6.3 Clients (고객사 관리)

**경로**: `/resource/clients`

- 계약 고객사 정보 관리
- 계약 상태 추적 (active, pending, expired)
- 운항 횟수 및 누적 매출 기록
- 연락처 정보

**핵심 엔티티**: Client

#### 2.6.4 Heliports (헬기장 관리)

**경로**: `/resource/heliports`

- 운항 가능 헬기장 정보 관리
- 헬기장 유형: heliport, hospital, private, offshore
- 헬기장 상태: active (운영 중), inactive (비활성)
- 위치 및 좌표 정보 (GPS)

**핵심 엔티티**: Heliport

#### 2.6.5 Passengers (탑승객 관리)

**경로**: `/resource/passengers`

- 탑승 기록이 있는 개인 정보 관리
- 개인정보보호 동의 상태 추적
- 데이터 만료 일자 관리
- 삭제 플래그 (soft delete)

**핵심 엔티티**: Passenger

---

### 2.7 Setting (시스템 설정)

**경로**: `/setting`

**목적**: 시스템 전역 설정, 사용자 관리, 권한 제어

**서브 페이지**:

#### 2.7.1 Users (사용자 관리)

**경로**: `/setting/users`

- 시스템 사용자 추가, 수정, 삭제
- 역할 및 부서 배정
- 마지막 로그인 기록

**핵심 엔티티**: User

#### 2.7.2 Roles (역할/권한 관리)

**경로**: `/setting/roles`

- 역할 정의 및 권한 할당
- 기본 역할: Administrator, Dispatcher, Pilot, Sales Rep, Viewer
- 각 역할이 보유할 수 있는 권한 조합 설정

**핵심 엔티티**: Role, Permission

#### 2.7.3 System (시스템 설정)

**경로**: `/setting/system`

- 사이트 제목 및 브랜딩 정보
- 유지보수 모드 관리
- 공개 회원가입 설정
- 기본 타임존 설정 (기본값: Asia/Seoul)
- 날짜 형식 설정 (기본값: YYYY-MM-DD)
- 알림 이메일 설정

**핵심 엔티티**: SystemSettings

---

## 3. 엔티티 관계도

### 3.1 운항 관련 엔티티 (Operational Domain)

```
Reservation (예약)
├─ flightSegments[] (FlightSegment 목록)
│  └─ aircraft (Aircraft.registrationMark 참조)
├─ passengers[] (PassengerInfo 목록)
└─ permitStatus (PermitStatus)

FlightSegment (예약 내 개별 운항편)
├─ aircraft (Aircraft.registrationMark 참조)
├─ origin (Heliport.code 참조)
├─ destination (Heliport.code 참조)
├─ flightStatus (FlightStatus)
└─ pax/passengers (PassengerInfo 참조)

FlightSchedule (확정 운항 스케줄)
├─ reservationId (Reservation 참조) ← 예약 기반 생성 시
├─ segmentId (FlightSegment 참조) ← 원본 세그먼트 추적
├─ aircraft (Aircraft.registrationMark 참조)
├─ pic (CrewMember 참조)
├─ sic (CrewMember 참조, 선택)
├─ origin (Heliport.code 참조)
├─ destination (Heliport.code 참조)
└─ passengers (PassengerInfo 목록)

※ 예약 → 스케줄 전환 흐름:
  Reservation의 PermitStatus가 Confirmed가 되면,
  각 FlightSegment를 기반으로 FlightSchedule이 생성된다.
  FlightSchedule은 reservationId와 segmentId로 원본 예약을 추적한다.
```

### 3.2 자원 관련 엔티티 (Resource Domain)

```
CrewMember (승무원)
├─ qualifications (항공기 기종 한정 배열)
└─ role (pic/sic/crew)

CrewScheduleEntry (승무원 근무 배정)
├─ crewMemberId (CrewMember 참조)
├─ date (근무 날짜)
├─ dutyType (flight/standby/off/training/leave)
└─ flightScheduleId (FlightSchedule 참조, 선택 - 비행 근무 시)

Aircraft (항공기)
├─ model (기종명)
├─ registrationMark (등록부호 HL####)
├─ homeBase (Heliport 참조)
└─ status (aircraft status)

Client (고객사)
└─ contractStatus (계약 상태)

Heliport (헬기장)
├─ type (heliport/hospital/private/offshore)
└─ status (active/inactive)

Passenger (탑승객 마스터 데이터)
├─ group (internal/external)
└─ deleteFlag (soft delete 플래그)

※ PassengerInfo vs Passenger 구분:
  - Passenger: 시스템에 등록된 탑승객 원본 데이터 (마스터)
  - PassengerInfo: 특정 예약/운항에 탑승하는 승객의 스냅샷 데이터
    예약 시점의 정보를 복사하여 보관하므로, Passenger 원본이
    수정되어도 과거 운항 기록에 영향을 주지 않는다.
```

### 3.3 시스템 관련 엔티티 (System Domain)

```
User (사용자)
├─ role (Role 참조)
└─ department (문자열)

Role (역할)
├─ name
└─ permissions[] (Permission ID 배열)

Permission (권한)
├─ name
├─ module (Core/Ops/Sales/HR/Admin)
└─ description

SystemSettings (시스템 설정)
└─ 전역 설정값들
```

### 3.4 문서 관련 엔티티 (Documentation Domain)

```
DailyFlightLog (일일 운항 일지)
├─ date (기준 날짜)
├─ modifier (수정자 - User 참조)
├─ flightCrews[] (FlightCrewRoute 목록)
│  ├─ route (노선명 - 해당 날짜의 FlightSchedule과 대응)
│  ├─ pic (CrewMember 참조)
│  ├─ sic (CrewMember 참조)
│  ├─ mechanic (정비사 이름, 승무원 외 별도 인력)
│  └─ dispatcher (User 참조)
├─ performance (운항 성과)
├─ weather (기상 정보)
└─ notams (공지사항)

※ DailyFlightLog는 특정 날짜의 운항 현황을 종합 기록하는 문서이며,
  flightCrews의 각 항목은 해당 날짜 FlightSchedule의 노선별 승무원 배정을 반영한다.
```

---

## 4. 상태 흐름

### 4.1 FlightStatus (운항 상태)

```
pending (대기) ← FlightSchedule 생성 시 기본 상태
    ↓ (PIC, 항공기 등 필수 정보 충족 시)
planned (계획)
    ↓
confirmed (확정)
    ↓
in-flight (비행중)
    ↓
finished (완료)

canceled (취소) ← in-flight를 제외한 모든 상태에서 가능
```

**상태별 의미**:

- pending: FlightSchedule 생성 직후 기본 상태. 필수 정보(승무원, 항공기 등)가 미충족된 상태
- planned: 필수 정보가 충족되어 운항 계획이 수립된 상태
- confirmed: 항공기, 승무원, 허가 모두 확정된 상태
- in-flight: 실제 출발을 완료한 상태
- finished: 도착지 도착을 완료한 상태
- canceled: 운항이 취소된 최종 상태

### 4.2 PermitStatus (허가 상태)

```
Requested (고객 요청 접수)
    ↓
Quoting (내부 검토 및 견적 작성)
    ↓
Quoted (견적 제시 완료)
    ↓
Holding (고객 승인 대기)
    ↓
Confirmed (허가 확정)
    ↓
Executed (운항 실행 완료)

Canceled (취소) ← 어느 단계에서든 가능
```

**상태별 의미**:

- Requested: 고객으로부터 운송 요청을 접수한 초기 상태
- Quoting: 운항사 내부에서 가용 자원, 경로, 비용을 검토하는 단계
- Quoted: 고객에게 운항 가능 여부 및 가격을 제시 완료한 상태
- Holding: 고객의 최종 승인을 대기 중인 보류 상태
- Confirmed: 운항 허가 획득, 디스패처가 FlightSchedule을 생성할 수 있는 상태
- Executed: 해당 예약 건의 모든 FlightSchedule이 `finished`가 되면 자동 전환되는 최종 상태
- Canceled: 예약 취소 (고객 또는 운항사 판단), 어느 단계에서든 전환 가능

### 4.3 Aircraft Status (항공기 상태)

```
available (가용)
    ↓
in-flight (운행 중) → available (돌아옴)
    ↓ (정비 필요)
maintenance (정비 중) → available (완료)

grounded (운항 금지) ← 중대 결함
    ↓ (수리 완료)
available (가용)
```

**상태별 의미**:

- available: 운항 가능 상태, 스케줄 배정 가능
- in-flight: 현재 운행 중
- maintenance: 정기/비정기 정비 중
- grounded: 안전상 이유로 운항 금지 상태

### 4.4 ContractStatus (고객 계약 상태)

```
pending (협상 중)
    ↓
active (계약 체결)
    ↓
expired (계약 만료)
```

---

## 5. 비즈니스 규칙

### 5.1 승무원 배정 규칙

- 항공기에 승무원을 배정하려면 해당 기종의 한정자격(Type Rating)을 보유해야 한다
- 동일 시간대에 한 승무원을 복수 운항편에 중복 배정할 수 없다
- PIC(기장)은 필수 배정이며, SIC(부기장)은 기종 및 운항 조건에 따라 선택

### 5.2 항공기 배정 규칙

- 동일 시간대에 한 항공기를 복수 운항편에 중복 배정할 수 없다
- 항공기 상태가 `available`인 경우에만 스케줄 배정 가능
- `maintenance` 또는 `grounded` 상태의 항공기는 배정 불가

### 5.3 예약 → 스케줄 전환 규칙

- FlightSchedule은 Reservation의 PermitStatus가 `Confirmed` 상태일 때, 디스패처가 수동으로 생성한다
- FlightSegment 기반으로 FlightSchedule이 생성되며, 원본 예약 참조(reservationId, segmentId)를 유지
- 예약 없이 FlightSchedule을 직접 생성할 수도 있다 (reservationId = null). 이 경우 예약 참조가 없는 독립 스케줄이 된다
- 예약이 `Canceled`로 전환되면 연관된 FlightSchedule도 `canceled` 처리
- 예약의 모든 FlightSchedule이 `finished`가 되면 PermitStatus가 `Executed`로 자동 전환

### 5.4 운항 상태 전환 규칙

- `pending` → `planned`: 항공기, PIC가 모두 배정되면 자동 전환
- `planned` → `confirmed`: 항공기, PIC 배정 및 운항 허가가 완료된 경우에만 전환 가능
- `confirmed` → `in-flight`: ATD(실제 출발 시각) 기록 시 자동 전환
- `in-flight` → `finished`: ATA(실제 도착 시각) 기록 시 자동 전환
- `canceled`: 어느 상태에서든 전환 가능하나, `in-flight` 상태에서는 불가

### 5.5 데이터 무결성 규칙

- 운항 완료(`finished`) 시 해당 승무원의 누적 비행시간이 자동 갱신
- 탑승객 정보(PassengerInfo)는 예약 시점의 스냅샷이므로 Passenger 원본 변경에 영향받지 않음
- 항공기 상태 변경 시 관련 스케줄과 동기화 (예: `grounded` 전환 시 해당 항공기의 미래 스케줄에 경고)
- FlightSchedule 취소 시 연관된 CrewScheduleEntry는 삭제된다 (해당 시간대가 비어 새 배정 가능)
- 헬기장 상태가 `inactive`인 경우, 해당 헬기장을 출발지/목적지로 사용하는 신규 예약 및 스케줄 생성이 차단된다

---

## 6. 사용자 역할 및 권한 모델

### 6.1 기본 역할 (Role)

#### Administrator (관리자)

**권한**: P001, P002, P003, P004, P005, P006, P007

- 시스템 전체 관리 권한
- 사용자 및 권한 관리 가능
- 시스템 설정 수정 가능
- 모든 운영 데이터 접근 가능

#### Dispatcher (디스패처)

**권한**: P001, P002, P003, P004, P007

- 운항 스케줄 관리 (생성, 수정, 삭제)
- 예약 관리 및 상태 추적
- 승무원 배정 및 일정 관리
- 운항 문서 관리 (브리핑, 비행계획서, W&B, 운항 일지)
- 대시보드 접근 가능
- 시스템 설정 수정 불가

#### Pilot (조종사)

**권한**: P001, P007, P008

- 자신의 운항 스케줄 조회 (읽기 전용)
- 브리핑 및 운항 계획서 확인
- 운항 일지 기록
- 스케줄 생성/수정/삭제 불가

#### Sales Rep (영업 담당)

**권한**: P001, P003

- 예약 접수 및 관리
- 고객사 정보 관리 및 계약 상태 추적
- 대시보드 조회 가능
- 스케줄 및 승무원 관리 불가

#### Viewer (열람자)

**권한**: P001, P008

- 대시보드 및 스케줄 조회 가능 (읽기 전용)
- 수정 및 삭제 불가

### 6.2 권한 정의 (Permission)


| ID   | 권한명                 | 설명                              | 모듈    |
| ---- | ------------------- | ------------------------------- | ----- |
| P001 | view_dashboard      | 대시보드 접근                         | Core  |
| P002 | manage_flights      | 운항 스케줄 생성/수정/삭제                 | Ops   |
| P008 | view_flights        | 운항 스케줄 조회 (읽기 전용)               | Ops   |
| P003 | manage_reservations | 예약 및 고객사 관리                      | Sales |
| P004 | manage_crew         | 승무원 관리                          | HR    |
| P005 | manage_users        | 사용자 관리                          | Admin |
| P006 | system_settings     | 시스템 설정 수정                       | Admin |
| P007 | manage_documents    | 운항 문서 관리 (브리핑, FPL, W&B, 운항 일지) | Ops   |


### 6.3 권한 모듈 (Module)

- **Core**: 시스템 기본 기능 (대시보드)
- **Ops**: 운항 관련 기능 (스케줄, 비행계획서)
- **Sales**: 영업 관련 기능 (예약, 고객 관리)
- **HR**: 인사 관련 기능 (승무원 관리)
- **Admin**: 시스템 관리 기능 (설정, 권한)

---

## 7. 용어 사전

### 운항 관련 용어


| 용어       | 영문                                | 설명                             |
| -------- | --------------------------------- | ------------------------------ |
| 기장       | PIC (Pilot in Command)            | 운항 책임자, 최고 책임 조종사              |
| 부기장      | SIC (Second in Command)           | 기장을 보조하는 조종사                   |
| 탑승객      | Passenger                         | 항공편에 탑승하는 사람                   |
| 운항 편수    | Flight                            | 출발지에서 목적지까지의 단일 구간 운항          |
| 세그먼트     | Flight Segment                    | 예약 내 개별 운항편 (왕복은 2개 세그먼트)      |
| 예정 출발    | ETD (Estimated Time of Departure) | 계획된 이륙 시각                      |
| 예정 도착    | ETA (Estimated Time of Arrival)   | 계획된 착륙 시각                      |
| 예상 소요시간  | ETE (Estimated Time En Route)     | 비행에 소요되는 예상 시간                 |
| 실제 출발    | ATD (Actual Time of Departure)    | 실제 이륙 시각                       |
| 실제 도착    | ATA (Actual Time of Arrival)      | 실제 착륙 시각                       |
| 비행계획서    | Flight Plan                       | 운항 경로, 고도, 시간 등을 기록한 공식 문서     |
| 운항 비행계획서 | Operational FPL                   | 실제 운항 시 제출하는 상세 비행계획서          |
| 중량 및 균형  | Weight & Balance                  | 항공기 탑재 중량과 무게중심 관리             |
| 브리핑      | Briefing                          | 운항 전 승무원을 대상으로 한 정보 제공         |
| NOTAM    | Notice to Airmen                  | 항공 관련 공지사항 (활주로 폐쇄, 공역 제한 등)   |
| 헬기장      | Heliport                          | 헬리콥터 이착륙 시설                    |
| 등록부호     | Registration Mark                 | 항공기 식별 부호 (HL로 시작하는 한국 등록 항공기) |


### 시스템 관련 용어


| 용어    | 영문                        | 설명                      |
| ----- | ------------------------- | ----------------------- |
| 허가    | Permit                    | 항공 운영상 필요한 각종 승인        |
| 계약    | Contract                  | 고객사와의 서비스 제공 계약         |
| 자격    | Qualification             | 특정 항공기 기종 운항에 필요한 자격 증명 |
| 한정    | Type Rating               | 특정 항공기 기종에 대한 조종사 자격    |
| 비행 시간 | Flight Hours              | 누적 비행 경험 시간             |
| 근무 인원 | Duty Personnel            | 당번 근무 중인 승무원            |
| 슬롯    | Slot                      | 공항/헬기장 사용 시간 예약         |
| 기상 관측 | METAR                     | 기상 관측 정보                |
| 시정    | Visibility                | 시야 거리                   |
| VFR   | Visual Flight Rules       | 시정 비행 규칙                |
| IFR   | Instrument Flight Rules   | 계기 비행 규칙                |
| CAVOK | Ceiling And Visibility OK | 기상 조건 양호                |
| 난기류   | Turbulence                | 공기 흐름 불안정               |


### 항공기 관련 용어


| 항공기       | 설명                          |
| --------- | --------------------------- |
| AW139     | 13-15인승 쌍발 헬리콥터 (해상 운송, 화물) |
| H160      | 12-16인승 쌍발 헬리콥터 (의료, 장거리)   |
| AW169     | 10-13인승 쌍발 헬리콥터 (다목적)       |
| S-76D     | 12-14인승 쌍발 헬리콥터 (해상, VIP)   |
| Bell 429  | 7-9인승 쌍발 헬리콥터 (소형 다목적)      |
| BK117 D-3 | 10인승 쌍발 헬리콥터 (의료 수송)        |
| AW189     | 16-19인승 쌍발 헬리콥터 (대형 수송)     |
| H145      | 6-10인승 쌍발 헬리콥터 (의료, 구조)     |
| Bell 505  | 5인승 단발 헬리콥터 (경량 다목적)        |


### 비행 목적 분류


| 분류        | 설명                   |
| --------- | -------------------- |
| VIP       | 경영진 및 고위급 인사 운송      |
| Medical   | 의료 목적 (환자 수송, 장기 운반) |
| Cargo     | 화물/장비 운송             |
| Survey    | 촬영, 측량, 감시           |
| Training  | 승무원 교육 및 훈련          |
| Charter   | 일반 전세 운항             |
| Emergency | 긴급 구조 및 응급 의료        |


### 헬기장 유형


| 유형       | 설명                     |
| -------- | ---------------------- |
| heliport | 공식 헬기장 (공항, 항공사 시설)    |
| hospital | 의료 시설 헬기장 (병원, 응급의료센터) |
| private  | 민간 시설 헬기장 (기업, 호텔)     |
| offshore | 해상 플랫폼 헬기장 (석유, 가스 시설) |


---

## 8. 시스템 운영 원칙

### 8.1 데이터 일관성

- 항공기 상태 변경 시 스케줄과 자동 동기화
- 승무원 비행시간은 완료된 운항에서만 자동 누적
- 탑승객 정보는 예약 내 여러 세그먼트에서 공유

### 8.2 규제 준수

- 모든 운항 기록은 감시/감독 기관 제출용으로 보관
- 승무원 자격 및 비행 시간 기록은 정확성 필수
- 운항 허가는 명시적으로 확정되어야만 실행 가능

### 8.3 접근 제어

- 역할 기반 접근 제어 (RBAC) 적용
- 조종사는 스케줄 조회만 가능 (생성/수정/삭제 불가)
- 영업팀은 예약 및 고객사 정보만 접근 가능
- 열람자는 대시보드 및 스케줄 조회만 가능

### 8.4 데이터 보호

- 탑승객 개인정보는 데이터 만료 후 자동 삭제 가능
- soft delete 플래그로 이력 보관
- 의료 정보는 별도의 강화된 보안 적용

---

## 9. 주요 비즈니스 프로세스

### 9.1 예약에서 실행까지의 프로세스

```
1. 예약 접수 (Reservation 생성)
   - 고객사, 비행 목적, 기간 등록
   - PermitStatus: Requested
   
2. 견적 및 승인
   - 내부 검토 및 견적 작성
   - PermitStatus: Quoting → Quoted
   
3. 고객 승인 대기
   - 가능한 비행 세그먼트 제시, 고객 최종 승인 대기
   - PermitStatus: Holding
   
4. 스케줄 확정
   - Reservation.flightSegments 기반 FlightSchedule 생성
   - Aircraft, CrewMember 배정
   - PermitStatus: Confirmed
   - FlightStatus: pending → planned (필수 정보 충족 시)
   
5. 승무원 최종 확인
   - 승무원 자격, 비행시간 검증
   - FlightStatus: confirmed
   
6. 운항 실행
   - 브리핑 자료 제공
   - 운항 비행계획서 생성
   - 중량 및 균형 확인
   - FlightStatus: in-flight (출발 후)
   
7. 완료 및 기록
   - FlightStatus: finished
   - DailyFlightLog 기록
   - 승무원 비행시간 누적
```

### 9.2 일일 운항 준비 프로세스

```
1. 당일 운항 스케줄 확인
   - 대시보드에서 당일 스케줄 조회
   
2. 근무 배정
   - DailyFlightLog: morningDuty, dayDuty, eveningDuty, nightDuty 설정
   
3. 노선별 승무원 배정
   - FlightCrewRoute 정의
   - PIC, SIC, Mechanic, Dispatcher 확정
   
4. 기상 및 공지사항 확인
   - weather 섹션 기록
   - notams 섹션 기록
   
5. 운항 실행
   - 각 FlightSchedule 진행 상황 모니터링
   
6. 일일 기록 완성
   - performance 섹션 작성
   - 특이사항 및 훈련 현황 기록
```

