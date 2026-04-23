# AirDeck 아키텍처 다이어그램

| 항목     | 내용         |
| ------ | ---------- |
| 버전     | 2.1.0      |
| 작성일    | 2026-04-16 |
| 최종 수정일 | 2026-04-21 |
| 작성자    | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [사용자 시나리오](./3-user-scenario.md)
- [프로젝트 구조](./4-project-structure.md)
- [ERD](./01-erd.md)

### 변경 이력

| 버전    | 날짜         | 작성자      | 변경 내용 |
| ----- | ---------- | -------- | ----- |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성 — 시스템 아키텍처 개요, 프론트엔드 레이어 아키텍처, 도메인 모듈 구조, ER 다이어그램, 상태 흐름도, 인증 흐름도, 비즈니스 프로세스, RBAC 권한 모델 |
| 2.0.0 | 2026-04-20 | junghoon | snake_case 스키마 개편 적용: ER 다이어그램 엔티티명 교체 (AIRCRAFT→aircraft_info, RESERVATION→reservation_contract 등), 상태값 소문자 통일 (Requested→requested 등), Keycloak 인증 관계 유지, 신규 엔티티 추가 (briefing_packet, weight_balance, operation_flightplan, crew_experience, heliport_clearance 등), USER/ROLE/PERMISSION 제거 |
| 2.1.0 | 2026-04-21 | junghoon | ERD v2.0.0 기반 엔티티명 정렬 (FE TS 도메인명), 상태값 UPPERCASE 통일 (pending/planned/confirmed/in_flight/finished/canceled), 인증 흐름도 Keycloak 제거·BE 경유 토큰 전환 반영 |

---

## 1. 시스템 아키텍처 개요

전체 시스템의 레이어별 구조와 외부 연동점을 보여주는 다이어그램입니다.

```mermaid
graph TB
    subgraph Client["Client Layer (Web Browser)"]
        Browser["User Browser<br/>(Next.js SPA)"]
    end

    subgraph Frontend["Frontend Layer (Next.js)"]
        AppRouter["App Router<br/>(Pages & Layouts)"]
        Components["React Components<br/>(UI + Feature)"]
        Store["Zustand Store<br/>(Global State)"]
        Services["Service Layer<br/>(API Client)"]
    end

    subgraph Backend["Backend Layer (REST API)"]
        API["REST API Server<br/>(http://192.168.0.20:8093)"]
        Database["Database<br/>(Relational)"]
    end

    subgraph Auth["Backend Auth (API Server)"]
        AuthServer["Auth Endpoint<br/>(/api/v1/auth/*)"]
    end

    subgraph External["External APIs"]
        Weather["Weather API<br/>(기상 데이터)"]
        NOTAM["NOTAM API<br/>(공항 공지)"]
    end

    Browser -->|HTTP/HTTPS| AppRouter
    AppRouter -->|Render| Components
    Components -->|State Management| Store
    Components -->|Data Fetch| Services
    Services -->|REST + Bearer Token| API
    API -->|Token Auth| AuthServer
    AuthServer -->|JWT Response| API
    API -->|Query/Write| Database
    Services -->|Fetch| Weather
    Services -->|Fetch| NOTAM
    Browser -->|Form Post| AuthServer

    style Client fill:#e1f5ff
    style Frontend fill:#f3e5f5
    style Backend fill:#fff3e0
    style Auth fill:#fce4ec
    style External fill:#e8f5e9
```

---

## 2. 프론트엔드 레이어 아키텍처

Next.js App Router 기반 프론트엔드의 계층 구조를 상세히 표현한 다이어그램입니다.

```mermaid
graph LR
    subgraph Router["App Router Layer"]
        RootLayout["Root Layout<br/>(Fonts, Theme, Provider)"]
        AuthGroup["(auth) Group<br/>(Login)"]
        MainGroup["(main) Group<br/>(Header + LNB)"]
    end

    subgraph Pages["Pages & Layouts"]
        Dashboard["Dashboard<br/>(/dashboard)"]
        Charter["Charter Reservation<br/>(/charter-reservation)"]
        Schedule["Schedule<br/>(/schedule)"]
        Crew["Crew Schedule<br/>(/crew-schedule)"]
        Docs["Documentation<br/>(/documentation)"]
        Resource["Resource<br/>(/resource)"]
        Setting["Setting<br/>(/setting)"]
    end

    subgraph Components["Component Layer"]
        UI["UI Components<br/>(shadcn/ui)"]
        Common["Common Components<br/>(Header, LNB, Cards)"]
        Feature["Feature Components<br/>(Module-specific)"]
    end

    subgraph State["State Management"]
        Store["Zustand Stores<br/>(Global State)"]
        Hook["Custom Hooks<br/>(useState, useEffect)"]
    end

    subgraph Services["Service Layer"]
        APIClient["API Client<br/>(BaseURL, Auth)"]
        Services_["Service Methods<br/>(CRUD Operations)"]
    end

    subgraph Data["Data Layer"]
        MockData["Mock Data<br/>(Development)"]
        API["REST API<br/>(Production)"]
    end

    RootLayout -->|Wraps| MainGroup
    MainGroup -->|Contains| Pages
    Pages -->|Composes| Feature
    Feature -->|Uses| Common
    Common -->|Uses| UI
    Pages -->|Manages| Store
    Pages -->|Calls| Hook
    Hook -->|Fetches| APIClient
    Feature -->|Fetches| APIClient
    APIClient -->|Calls| Services_
    Services_ -->|Reads/Writes| MockData
    Services_ -->|Reads/Writes| API
    Store -->|Updates State| Hook

    style Router fill:#f3e5f5
    style Pages fill:#e1f5ff
    style Components fill:#fff3e0
    style State fill:#fce4ec
    style Services fill:#e8f5e9
    style Data fill:#f1f8e9
```

---

## 3. 도메인 모듈 구조

7개 주요 모듈과 18개 서브 모듈의 계층 관계를 표현한 다이어그램입니다.

```mermaid
graph TB
    subgraph System["ACROSS AIRDECK System"]
        
        subgraph Dashboard["📊 Dashboard (/dashboard)"]
            DB1["Today's Flight Summary"]
            DB2["In-Flight Count"]
            DB3["Pending Reservations"]
            DB4["Aircraft Availability"]
        end

        subgraph Charter["🎫 Charter Reservation (/charter-reservation)"]
            CR1["Create Reservation"]
            CR2["Manage Reservations"]
            CR3["Permit Status Flow<br/>(Requested → Executed)"]
            CR4["Quote Management"]
        end

        subgraph Schedule["✈️ Schedule (/schedule)"]
            SC1["Create Schedule"]
            SC2["Manage Schedules"]
            SC3["OperationSchedule Status Flow<br/>(PENDING → FINISHED)"]
            SC4["Reservation → Schedule<br/>Conversion"]
        end

        subgraph Crew["👥 Crew Schedule (/crew-schedule)"]
            CW1["Manage Crew Members"]
            CW2["Assign Duty"]
            CW3["View Availability"]
            CW4["Crew Roster"]
        end

        subgraph Documentation["📋 Documentation (/documentation)"]
            DC1["Briefing"]
            DC2["Document Management"]
            DC3["Operational FPL<br/>(Flight Plan)"]
            DC4["W&B<br/>(Weight & Balance)"]
            DC5["Daily Flight Log"]
        end

        subgraph Resource["🏢 Resource (/resource)"]
            RS1["Fleet Management"]
            RS2["Crew Profile"]
            RS3["Client Management"]
            RS4["Heliport Management"]
            RS5["Passenger Management"]
        end

        subgraph Setting["⚙️ Setting (/setting)"]
            ST1["User Management"]
            ST2["Role Management"]
            ST3["System Configuration"]
        end
    end

    Dashboard -->|Aggregates| Charter
    Dashboard -->|Aggregates| Schedule
    Dashboard -->|Aggregates| Crew
    Charter -->|Converts to| Schedule
    Schedule -->|Requires| Crew
    Schedule -->|Produces| Documentation
    Documentation -->|References| Resource
    Crew -->|References| Resource
    Setting -->|Controls| Charter
    Setting -->|Controls| Schedule
    Setting -->|Controls| Crew

    style System fill:#f5f5f5
    style Dashboard fill:#e3f2fd
    style Charter fill:#fce4ec
    style Schedule fill:#f3e5f5
    style Crew fill:#fff3e0
    style Documentation fill:#e8f5e9
    style Resource fill:#fff9c4
    style Setting fill:#f0f4c3
```

---

## 4. 엔티티 관계도 (ER Diagram)

핵심 도메인 엔티티 간의 관계를 표현한 다이어그램입니다 (snake_case 스키마 기준, 20개 테이블).

```mermaid
erDiagram
    %% 영업/계약 도메인
    customer_company ||--o{ reservation_contract : "makes"
    reservation_contract ||--o{ reservation_schedule : "contains"
    reservation_schedule ||--|| operation_schedule : "confirmed_to"
    customer_passenger }o--o{ flight_passenger_manifest : "boards"
    
    %% 운항 도메인
    operation_schedule ||--o{ operation_crew : "assigns"
    operation_schedule ||--|| operation_flightplan : "has"
    operation_schedule ||--o{ weight_balance : "documents"
    operation_schedule ||--|| briefing_packet : "has"
    operation_schedule }o--|| daily_operation_log : "belongs_to"
    weather_cache ||--o{ briefing_packet : "references"
    operation_schedule ||--|| flight_passenger_manifest : "carries"
    
    %% 자원 도메인
    aircraft_info ||--o{ operation_schedule : "operates"
    crew_member ||--o{ crew_experience : "has"
    crew_member ||--o{ operation_crew : "assigned_as"
    heliport_info ||--o{ heliport_clearance : "grants"
    heliport_info ||--o{ operation_schedule : "origin"
    heliport_info ||--o{ operation_schedule : "destination"
    
    %% 파일 메타데이터
    file_metadata ||--|| briefing_packet : "documents"
    file_metadata ||--|| operation_flightplan : "documents"
    file_metadata ||--|| weight_balance : "documents"
    file_metadata ||--|| daily_operation_log : "documents"

    customer_company {
        uuid id PK
        string company_name UK
        string status
    }

    reservation_contract {
        uuid id PK
        uuid customer_company_id FK
        string contract_number UK
        string status
        datetime created_at
    }

    reservation_schedule {
        uuid id PK
        uuid reservation_contract_id FK
        uuid operation_schedule_id FK
        datetime estimated_departure
        datetime estimated_arrival
    }

    operation_schedule {
        uuid id PK
        uuid aircraft_info_id FK
        string origin_heliport_id FK
        string destination_heliport_id FK
        string status
        datetime created_at
    }

    aircraft_info {
        uuid id PK
        string registration_mark UK
        string aircraft_type
        string status
    }

    heliport_info {
        string id PK
        string heliport_code UK
        string heliport_name
        string status
    }

    crew_member {
        uuid id PK
        string employee_number UK
        string name
        string license_type
    }

    crew_experience {
        uuid id PK
        uuid crew_member_id FK
        string aircraft_type
    }

    operation_crew {
        uuid id PK
        uuid operation_schedule_id FK
        uuid crew_member_id FK
        string role
    }

    operation_flightplan {
        uuid id PK
        uuid operation_schedule_id FK
        uuid file_metadata_id FK
        string status
    }

    briefing_packet {
        uuid id PK
        uuid operation_schedule_id FK
        uuid file_metadata_id FK
    }

    weight_balance {
        uuid id PK
        uuid operation_schedule_id FK
        uuid file_metadata_id FK
        string status
    }

    daily_operation_log {
        uuid id PK
        date operation_date UK
        uuid file_metadata_id FK
    }

    flight_passenger_manifest {
        uuid id PK
        uuid operation_schedule_id FK
        uuid customer_passenger_id FK
        string seat_number
    }

    customer_passenger {
        uuid id PK
        string name
        string group
    }

    file_metadata {
        uuid id PK
        string file_name
        string document_type
    }

    heliport_clearance {
        uuid id PK
        string heliport_info_id FK
        string clearance_status
    }

    weather_cache {
        uuid id PK
        string location_code
        datetime valid_until
    }
```

---

## 5. 주요 상태 흐름도

### 5.1 ReservationContractStatus 흐름 (예약 계약 상태)

```mermaid
stateDiagram-v2
    [*] --> DRAFT: 계약 작성
    DRAFT --> CONFIRMED: 고객 승인
    CONFIRMED --> EXECUTING: 운항 진행
    EXECUTING --> COMPLETED: 모든 운항 완료
    
    DRAFT --> CANCELED: 취소
    CONFIRMED --> CANCELED: 취소
    EXECUTING --> CANCELED: 취소
    
    CANCELED --> [*]
    COMPLETED --> [*]

    note right of DRAFT
        계약 초안 작성
    end note

    note right of CONFIRMED
        고객 확정
        → OperationSchedule 생성 가능
    end note

    note right of EXECUTING
        실제 운항 진행 중
    end note

    note right of COMPLETED
        모든 운항 완료
    end note

    note right of CANCELED
        계약 취소
    end note
```

### 5.2 OperationScheduleStatus 흐름 (운항 상태)

```mermaid
stateDiagram-v2
    [*] --> PENDING: OperationSchedule 생성
    PENDING --> PLANNED: 항공기, PIC 배정
    PLANNED --> CONFIRMED: 모든 허가 완료
    CONFIRMED --> IN_FLIGHT: ATD 기록 (실제 출발)
    IN_FLIGHT --> FINISHED: ATA 기록 (실제 도착)
    
    PENDING --> CANCELED: 취소
    PLANNED --> CANCELED: 취소
    CONFIRMED --> CANCELED: 취소
    
    CANCELED --> [*]
    FINISHED --> [*]

    note right of PENDING
        예약 또는 직접 생성
        기본 상태
    end note

    note right of PLANNED
        항공기 배정 완료
        PIC 배정 필수
    end note

    note right of CONFIRMED
        비행계획서 승인
        모든 준비 완료
    end note

    note right of IN_FLIGHT
        실제 출발 (ATD 기록)
        운항 중
    end note

    note right of FINISHED
        도착 완료 (ATA 기록)
        CrewMember.total_flight_hours 자동 갱신
    end note
```

### 5.3 AircraftStatus 흐름 (항공기 상태)

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE: 초기 상태
    
    AVAILABLE --> IN_FLIGHT: 운항 시작
    IN_FLIGHT --> AVAILABLE: 운항 완료
    
    AVAILABLE --> MAINTENANCE: 정비 진입
    MAINTENANCE --> AVAILABLE: 정비 완료
    
    AVAILABLE --> GROUNDED: 운항 중지
    GROUNDED --> AVAILABLE: 운항 재개
    
    GROUNDED --> [*]
    AVAILABLE --> [*]

    note right of AVAILABLE
        운항 가능
    end note

    note right of IN_FLIGHT
        현재 운항 중
    end note

    note right of MAINTENANCE
        정비/점검 중
    end note

    note right of GROUNDED
        운항 중지
        (사유: 정비, 규제 등)
    end note
```

---

## 6. 인증 흐름도

BE 경유 JWT 토큰 기반 인증 시퀀스를 표현한 다이어그램입니다.

```mermaid
sequenceDiagram
    participant User as 사용자<br/>(Browser)
    participant Frontend as Frontend<br/>(Next.js)
    participant Backend as Backend<br/>(REST API)

    User->>Frontend: 1. 로그인 페이지 접근<br/>(/login)
    Frontend->>Frontend: 2. 로그인 상태 확인
    alt 미인증 상태
        User->>Frontend: 3. 자격증명 입력<br/>(username, password)
        Frontend->>Backend: 4. POST /api/v1/auth/login
        Backend->>Backend: 5. 인증 확인
        Backend->>Frontend: 6. Access Token<br/>+ Refresh Token 발급
    end

    Frontend->>Frontend: 7. Token 로컬 저장<br/>(localStorage)

    User->>Frontend: 8. 보호된 페이지 접근<br/>(/dashboard, /schedule 등)
    Frontend->>Backend: 9. API 요청<br/>+ Authorization Header<br/>(Bearer {Access Token})
    Backend->>Backend: 10. Token 검증

    alt Token 유효
        Backend->>Frontend: 11. 응답 반환 (200 OK)
        Frontend->>User: 12. 페이지 렌더링
    else Token 만료 (401)
        Backend->>Frontend: 11. 오류 응답 (401)
        Frontend->>Backend: 12. POST /api/v1/auth/refresh<br/>+ Refresh Token
        Backend->>Frontend: 13. 새 Access Token 발급
        Frontend->>Backend: 14. 재시도 (새 Token)
        Backend->>Frontend: 15. 응답 반환
    else Refresh Token 만료
        Frontend->>Frontend: 12. 토큰 초기화
        Frontend->>User: 13. 로그인 페이지로 리다이렉트
    end
```

---

## 7. 핵심 비즈니스 프로세스

### 7.1 ReservationSchedule → OperationSchedule 전환 프로세스

```mermaid
graph TD
    subgraph Reservation["📝 계약 단계<br/>(Charter Reservation 모듈)"]
        R1["1. 예약 초안 작성<br/>status: DRAFT"]
        R2["2. ReservationSchedule 등록<br/>예상 출발/도착"]
        R3["3. 고객 확정<br/>status: CONFIRMED"]
    end

    subgraph Scheduling["🗓️ 배차 단계<br/>(Schedule 모듈)"]
        S1["4. OperationSchedule 생성<br/>status: PENDING"]
        S2["5. OperationCrew 배정"]
        S3["6. AircraftInfo 배정<br/>status → PLANNED"]
        S4["7. 모든 준비 완료<br/>status: CONFIRMED"]
    end

    subgraph Operation["✈️ 운항 단계<br/>(Schedule + Documentation)"]
        OP1["8. 브리핑 준비<br/>(BriefingPacket, OperationFlightplan, WeightBalance)"]
        OP2["9. ATD 기록<br/>status: IN_FLIGHT"]
        OP3["10. 운항 진행<br/>실시간 모니터링"]
        OP4["11. ATA 기록<br/>status: FINISHED"]
    end

    subgraph Documentation["📋 기록 단계<br/>(Documentation 모듈)"]
        D1["12. DailyOperationLog 작성"]
        D2["13. CrewMember 비행시간 자동 갱신"]
        D3["14. 운항 완료"]
    end

    R1 --> R2 --> R3
    R3 --> S1
    S1 --> S2 --> S3 --> S4
    S4 --> OP1 --> OP2 --> OP3 --> OP4
    OP4 --> D1 --> D2 --> D3

    style Reservation fill:#fce4ec
    style Scheduling fill:#f3e5f5
    style Operation fill:#e3f2fd
    style Documentation fill:#e8f5e9
```

### 7.2 일일 운영 워크플로우

```mermaid
graph LR
    subgraph Morning["🌅 아침 - 운항 준비"]
        M1["Dashboard에서<br/>오늘 일정 확인"]
        M2["Crew Schedule<br/>근무 배정 확인"]
        M3["Resource<br/>항공기 상태 확인"]
    end

    subgraph PreFlight["🚁 비행 전"]
        P1["Briefing 실행<br/>(Weather, NOTAM)"]
        P2["OperationFlightplan 작성"]
        P3["WeightBalance 계산"]
        P4["OperationSchedule 확정"]
    end

    subgraph Flight["✈️ 비행 중"]
        F1["운항 시작<br/>(OperationSchedule.status: IN_FLIGHT)"]
        F2["실시간 모니터링"]
    end

    subgraph PostFlight["🛬 비행 후"]
        PF1["DailyOperationLog<br/>작성 시작"]
        PF2["Flight Crew Route<br/>기록"]
        PF3["Weather & NOTAM<br/>기록"]
        PF4["DailyOperationLog<br/>완료"]
    end

    M1 --> M2 --> M3 --> P1
    P1 --> P2 --> P3 --> P4
    P4 --> F1 --> F2 --> PF1
    PF1 --> PF2 --> PF3 --> PF4

    style Morning fill:#ffe0b2
    style PreFlight fill:#fff9c4
    style Flight fill:#e3f2fd
    style PostFlight fill:#c8e6c9
```

---

## 8. RBAC 권한 모델

역할 기반 접근 제어(Role-Based Access Control)의 권한 매핑을 표현한 다이어그램입니다.

```mermaid
graph TB
    subgraph Roles["5개 역할"]
        R1["👑 Administrator"]
        R2["📊 Dispatcher"]
        R3["✈️ Pilot"]
        R4["🎫 Sales Rep"]
        R5["👁️ Viewer"]
    end

    subgraph Modules["7개 모듈 권한"]
        M1["Dashboard"]
        M2["Charter Reservation"]
        M3["Schedule"]
        M4["Crew Schedule"]
        M5["Documentation"]
        M6["Resource"]
        M7["Setting"]
    end

    subgraph Actions["권한 종류"]
        A1["CREATE"]
        A2["READ"]
        A3["UPDATE"]
        A4["DELETE"]
        A5["EXECUTE"]
    end

    subgraph Details["권한 상세"]
        D1["R: Read<br/>C: Create<br/>U: Update<br/>D: Delete<br/>E: Execute"]
    end

    R1 -->|✅ All| M1
    R1 -->|✅ All| M2
    R1 -->|✅ All| M3
    R1 -->|✅ All| M4
    R1 -->|✅ All| M5
    R1 -->|✅ All| M6
    R1 -->|✅ All| M7

    R2 -->|C,U,E| M2
    R2 -->|C,U,E| M3
    R2 -->|C,U,E| M4
    R2 -->|R,U| M5
    R2 -->|R| M6
    R2 -->|R| M1

    R3 -->|R| M1
    R3 -->|R| M3
    R3 -->|R,U| M4
    R3 -->|R,C,U| M5
    R3 -->|R| M6

    R4 -->|R| M1
    R4 -->|C,U,E| M2
    R4 -->|R| M3
    R4 -->|R,U| M6

    R5 -->|R| M1
    R5 -->|R| M2
    R5 -->|R| M3
    R5 -->|R| M5
    R5 -->|R| M6

    M1 --> A1
    M2 --> A1
    M3 --> A1
    M4 --> A1
    M5 --> A1
    A1 --> A2
    A2 --> A3
    A3 --> A4
    A4 --> A5

    style Roles fill:#fce4ec
    style Modules fill:#f3e5f5
    style Actions fill:#e1f5ff
    style Details fill:#f1f8e9
```

### 8.1 역할별 권한 매트릭스

| 역할 | Dashboard | Charter | Schedule | Crew | Documentation | Resource | Setting |
|------|-----------|---------|----------|------|---|---|---|
| **Administrator** | CRUDE | CRUDE | CRUDE | CRUDE | CRUDE | CRUDE | CRUDE |
| **Dispatcher** | R | CUE | CUE | CUE | RU | R | - |
| **Pilot** | R | - | R | RU | RCU | R | - |
| **Sales Rep** | R | CUE | R | - | - | RU | - |
| **Viewer** | R | R | R | - | R | R | - |

**범례**: C=Create, R=Read, U=Update, D=Delete, E=Execute, -=권한없음

---

## 9. 데이터 흐름 다이어그램

### 9.1 API 연동 흐름

```mermaid
graph LR
    subgraph Frontend["Frontend<br/>(Next.js)"]
        Component["React Component<br/>(UI)"]
        Store["Zustand Store<br/>(Global State)"]
        Hook["Custom Hook<br/>(Logic)"]
        Service["Service Layer<br/>(API Wrapper)"]
    end

    subgraph Transport["HTTP Transport"]
        Request["HTTP Request<br/>(GET/POST/PUT/DELETE)"]
        Auth["Auth Header<br/>(Bearer Token)"]
        Response["HTTP Response<br/>(JSON)"]
    end

    subgraph Backend["Backend<br/>(REST API)"]
        Controller["Controller<br/>(Endpoint)"]
        Business["Business Logic<br/>(Service)"]
        Database["Database<br/>(Entity Store)"]
    end

    Component -->|User Action| Hook
    Hook -->|Dispatch| Store
    Store -->|Selector| Component
    Hook -->|Fetch/Mutate| Service
    Service -->|Request| Auth
    Auth -->|Send| Request
    Request -->|HTTP Call| Controller
    Controller -->|Process| Business
    Business -->|Query/Write| Database
    Database -->|Result| Business
    Business -->|Response| Response
    Response -->|Receive| Service
    Service -->|Update State| Store
    Store -->|Rerender| Component

    style Frontend fill:#f3e5f5
    style Transport fill:#e1f5ff
    style Backend fill:#fff3e0
```

### 9.2 상태 관리 흐름

```mermaid
graph TB
    subgraph LocalState["Local State<br/>(useState)"]
        LS1["Component-level<br/>임시 상태"]
    end

    subgraph GlobalStore["Global Store<br/>(Zustand)"]
        GS1["Authentication<br/>(User, Token)"]
        GS2["Dashboard Data"]
        GS3["Charter Reservations"]
        GS4["Flight Schedules"]
        GS5["Crew Schedules"]
        GS6["Resources"]
    end

    subgraph APICache["API Cache<br/>(Service Layer)"]
        AC1["Memoized Results"]
    end

    subgraph Component["Component Consumption"]
        C1["Selector Hook<br/>(useStore)"]
        C2["Rerender on Change"]
    end

    LS1 -->|Lift to Global| GlobalStore
    GlobalStore -->|Store Actions| GS1
    GlobalStore -->|Store Actions| GS2
    GlobalStore -->|Store Actions| GS3
    GlobalStore -->|Store Actions| GS4
    GlobalStore -->|Store Actions| GS5
    GlobalStore -->|Store Actions| GS6
    GlobalStore -->|Cache| APICache
    GlobalStore -->|Subscribe| C1
    C1 -->|Inject Props| Component
    Component -->|Render| C2

    style LocalState fill:#fff3e0
    style GlobalStore fill:#fce4ec
    style APICache fill:#e8f5e9
    style Component fill:#e1f5ff
```

---

## 10. 배포 아키텍처

### 10.1 개발 → 프로덕션 배포 흐름

```mermaid
graph LR
    subgraph Dev["Development<br/>(로컬)"]
        DL["Local Environment<br/>(Mock Data)"]
    end

    subgraph Test["Test Environment"]
        TL["Backend<br/>(192.168.0.20:8093)"]
        TK["Backend Auth API<br/>(/api/v1/auth/*)"]
    end

    subgraph Staging["Staging<br/>(프리뷰)"]
        SL["Frontend Build<br/>(Static)"]
        SK["Backend Auth API<br/>(/api/v1/auth/*)"]
        SB["REST API<br/>(Test DB)"]
    end

    subgraph Prod["Production"]
        PL["Frontend<br/>(CDN + Static)"]
        PK["Backend Auth API<br/>(/api/v1/auth/*)"]
        PB["REST API<br/>(Production DB)"]
    end

    DL -->|Git Push| Test
    Test -->|Build & Deploy| Staging
    Staging -->|QA & Approval| Prod
    TL -->|Mock → Real| SB
    TK -->|Auth| SK
    SK -->|Auth| PK
    SB -->|Data| PB

    style Dev fill:#ffe0b2
    style Test fill:#fff9c4
    style Staging fill:#c8e6c9
    style Prod fill:#b3e5fc
```

---

## 11. 기술 스택 계층도

```mermaid
graph TB
    subgraph PL["Presentation Layer"]
        P1["HTML/CSS/JS<br/>(Rendered)"]
        P2["React Components<br/>(Functional)"]
        P3["shadcn/ui<br/>(Design System)"]
    end

    subgraph AL["Application Layer"]
        A1["Next.js App Router<br/>(Routing & SSR)"]
        A2["Zustand 5<br/>(State Management)"]
        A3["Custom Hooks<br/>(Logic)"]
    end

    subgraph SL["Service Layer"]
        S1["API Client<br/>(HTTP)"]
        S2["Service Methods<br/>(CRUD)"]
        S3["Authentication<br/>(BE JWT via /api/v1/auth/*)"]
    end

    subgraph DL["Data Layer"]
        D1["Mock Data<br/>(Development)"]
        D2["REST API<br/>(Production)"]
        D3["Cache Layer"]
    end

    subgraph Styling["Styling & Assets"]
        ST1["Tailwind CSS v4<br/>(Utility-first)"]
        ST2["Lucide React<br/>(Icons)"]
        ST3["Pretendard Font"]
    end

    subgraph Tools["Development Tools"]
        T1["TypeScript<br/>(Type Safety)"]
        T2["ESLint 9<br/>(Code Quality)"]
        T3["React Compiler<br/>(Optimization)"]
    end

    P1 <--> P2 <--> P3
    P3 --> AL
    A1 <--> A2 <--> A3
    A3 --> SL
    S1 <--> S2 <--> S3
    S1 --> DL
    D1 <--> D2 <--> D3
    Styling --> P2
    Tools --> A1

    style PL fill:#e1f5ff
    style AL fill:#f3e5f5
    style SL fill:#fff3e0
    style DL fill:#e8f5e9
    style Styling fill:#fce4ec
    style Tools fill:#f1f8e9
```

---

## 주요 참고사항

### API 통신 규약

- **Base URL**: `http://192.168.0.20:8093/` (개발 환경)
- **인증**: 백엔드 경유 JWT — `POST /api/v1/auth/login` → access/refresh token 발급, localStorage 저장, `Authorization: Bearer` 자동 부착
- **요청/응답 형식**: JSON
- **Token 갱신**: 401 발생 시 `POST /api/v1/auth/refresh` 1회 자동 재시도 (`src/lib/api/client.ts`)

### 프론트엔드 주요 특징

- **App Router**: (auth), (main) 라우트 그룹으로 구분
- **상태 관리**: Zustand 스토어 (모듈별 분리)
- **컴포넌트 구조**: UI → Common → Feature 계층화
- **레이아웃 패턴**: Header + Sidebar(LNB) + ResizablePanel(List-Detail)
- **스타일링**: Tailwind CSS v4 + OKLCH 색상 체계

### 마이그레이션 계획

| 단계 | 현재 상태 | 목표 상태 |
|------|---------|---------|
| 데이터 소스 | Mock Data | REST API |
| 인증 | BE 경유 JWT 구현 완료 (v2.2.0) | 권한 가드 UI 적용 (Phase 6) |
| 캐싱 | 메모리 | 최적화된 캐시 전략 |
| 모니터링 | 미구현 | Analytics + Error Tracking |

