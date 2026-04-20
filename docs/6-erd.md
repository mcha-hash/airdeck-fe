# AirDeck ERD (Entity Relationship Diagram)

| 항목     | 내용         |
| ------ | ---------- |
| 버전     | 1.1.0      |
| 작성일    | 2026-04-16 |
| 최종 수정일 | 2026-04-17 |
| 작성자    | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [사용자 시나리오](./3-user-scenario.md)
- [프로젝트 구조](./4-project-structure.md)

### 변경 이력

| 버전    | 날짜         | 작성자      | 변경 내용       |
| ----- | ---------- | -------- | ----------- |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성      |
| 1.1.0 | 2026-04-17 | junghoon | 검토 기반 수정: 카디널리티, SystemSettings, ete 타입, 관계 누락, FK 정책 수정 |

---

## 1. 전체 ERD 개요

다음은 AirDeck 시스템의 모든 엔티티와 관계를 포함한 전체 Entity Relationship Diagram입니다.

```mermaid
erDiagram
    %% System Domain
    USER }o--|| ROLE : "has"
    ROLE ||--o{ PERMISSION : "grants"

    %% Resource Domain
    AIRCRAFT ||--o{ CREWSCHEDULEENTRY : "assigned_to"
    AIRCRAFT ||--|| HELIPORT : "home_base_at"
    CREWMEMBER ||--o{ CREWSCHEDULEENTRY : "works_as"
    CREWSCHEDULEENTRY ||--o| FLIGHTSCHEDULE : "includes"
    
    %% Client Domain
    CLIENT ||--o{ RESERVATION : "makes"

    %% Operational Domain
    RESERVATION ||--o{ FLIGHTSEGMENT : "contains"
    RESERVATION ||--o{ PASSENGERINFO : "includes"
    FLIGHTSEGMENT ||--o| FLIGHTSCHEDULE : "converted_to"
    
    FLIGHTSCHEDULE ||--o{ PASSENGERINFO : "has"
    FLIGHTSEGMENT ||--o{ PASSENGERINFO : "includes"
    FLIGHTSCHEDULE }o--|| AIRCRAFT : "uses"
    FLIGHTSCHEDULE }o--|| CREWMEMBER : "assigned_as_pic"
    FLIGHTSCHEDULE }o--o| CREWMEMBER : "assigned_as_sic"
    FLIGHTSCHEDULE }o--|| HELIPORT : "departs_from"
    FLIGHTSCHEDULE }o--|| HELIPORT : "arrives_at"
    
    PASSENGER ||--o{ PASSENGERINFO : "snapshot_of"

    %% Documentation Domain
    DAILYFLIGHTLOG }o--|| USER : "modified_by"
    DAILYFLIGHTLOG ||--o{ FLIGHTCREWROUTE : "contains"
    FLIGHTCREWROUTE }o--|| CREWMEMBER : "pic_member"
    FLIGHTCREWROUTE }o--o| CREWMEMBER : "sic_member"
    FLIGHTCREWROUTE }o--|| USER : "dispatcher_is"

    %% Entity Definitions
    USER {
        string id PK
        string username UK
        string email UK
        string name
        string roleId FK
        string department
        datetime lastLoginAt
        boolean isActive
    }

    ROLE {
        string id PK
        string name
        string description
        array permissionIds FK
    }

    PERMISSION {
        string id PK
        string name
        string module
        string description
    }

    AIRCRAFT {
        string id PK
        string registrationMark UK
        string model
        string homeBaseCode FK
        string status
        string manufacturer
        int yearOfManufacture
        int maxPassengers
        decimal maxTakeoffWeight
    }

    CREWMEMBER {
        string id PK
        string name
        string employeeNumber UK
        string role
        array qualifications
        int totalFlightHours
        string status
    }

    CREWSCHEDULEENTRY {
        string id PK
        string crewMemberId FK
        date date
        string dutyType
        string flightScheduleId FK
        datetime startTime
        datetime endTime
    }

    CLIENT {
        string id PK
        string name
        string contactPerson
        string phone
        string email
        string contractStatus
        int totalFlights
        decimal totalRevenue
    }

    HELIPORT {
        string id PK
        string code UK
        string name
        string type
        string status
        string address
        decimal latitude
        decimal longitude
        decimal elevation
    }

    PASSENGER {
        string id PK
        string name
        string contact
        string group
        string consentStatus
        date dataExpiryDate
        boolean deleteFlag
    }

    RESERVATION {
        string id PK
        string reservationNumber UK
        string clientId FK
        string flightPurpose
        string permitStatus
        array flightSegmentIds FK
        array passengerInfoIds FK
        string memo
        datetime createdAt
        datetime updatedAt
    }

    FLIGHTSEGMENT {
        string id PK
        string reservationId FK
        string aircraft
        string origin FK
        string destination FK
        datetime departureTime
        datetime arrivalTime
        string flightStatus
        int pax
        array passengerIds FK
    }

    FLIGHTSCHEDULE {
        string id PK
        string reservationId FK
        string segmentId FK
        string aircraft FK
        string picId FK
        string sicId FK
        string origin FK
        string destination FK
        datetime etd
        datetime eta
        int ete
        datetime atd
        datetime ata
        string flightStatus
        decimal fuelDeparture
        decimal fuelArrival
        decimal fuelConsumption
        string delayReason
        array passengerInfoIds FK
        int pax
    }

    PASSENGERINFO {
        string id PK
        string name
        string contact
        string seatNumber
        string sourcePassengerId FK
    }

    DAILYFLIGHTLOG {
        string id PK
        date date
        string modifierId FK
        string morningDuty
        string dayDuty
        string eveningDuty
        string nightDuty
        array flightCrewRouteIds FK
        string performance
        string weather
        string notams
        datetime createdAt
        datetime updatedAt
    }

    FLIGHTCREWROUTE {
        string id PK
        string dailyFlightLogId FK
        string route
        string picId FK
        string sicId FK
        string mechanic
        string dispatcherId FK
    }

    SYSTEMSETTINGS {
        string id PK
        string siteTitle
        string timezone
        string dateFormat
        string notificationEmail
        boolean maintenanceMode
        boolean allowPublicSignup
        datetime updatedAt
    }
```

---

## 2. 도메인별 ERD

### 2.1 운항 도메인 (Operational Domain)

```mermaid
erDiagram
    CLIENT ||--o{ RESERVATION : "makes"
    RESERVATION ||--o{ FLIGHTSEGMENT : "contains"
    RESERVATION ||--o{ PASSENGERINFO : "includes"
    FLIGHTSEGMENT ||--o| FLIGHTSCHEDULE : "converted_to"
    FLIGHTSEGMENT ||--o{ PASSENGERINFO : "includes"
    
    FLIGHTSCHEDULE ||--o{ PASSENGERINFO : "has"
    FLIGHTSCHEDULE }o--|| AIRCRAFT : "uses"
    FLIGHTSCHEDULE }o--|| CREWMEMBER : "assigned_as_pic"
    FLIGHTSCHEDULE }o--o| CREWMEMBER : "assigned_as_sic"
    FLIGHTSCHEDULE }o--|| HELIPORT : "departs_from"
    FLIGHTSCHEDULE }o--|| HELIPORT : "arrives_at"
    
    PASSENGER ||--o{ PASSENGERINFO : "snapshot_of"
    AIRCRAFT ||--|| HELIPORT : "home_base_at"

    CLIENT {
        string id PK
        string name
        string contactPerson
        string phone
        string email
        string contractStatus
        int totalFlights
        decimal totalRevenue
    }

    RESERVATION {
        string id PK
        string reservationNumber UK
        string clientId FK
        string flightPurpose
        string permitStatus
        array flightSegmentIds FK
        array passengerInfoIds FK
        string memo
        datetime createdAt
        datetime updatedAt
    }

    FLIGHTSEGMENT {
        string id PK
        string reservationId FK
        string aircraft
        string origin FK
        string destination FK
        datetime departureTime
        datetime arrivalTime
        string flightStatus
        int pax
        array passengerIds FK
    }

    FLIGHTSCHEDULE {
        string id PK
        string reservationId FK
        string segmentId FK
        string aircraft FK
        string picId FK
        string sicId FK
        string origin FK
        string destination FK
        datetime etd
        datetime eta
        int ete
        datetime atd
        datetime ata
        string flightStatus
        decimal fuelDeparture
        decimal fuelArrival
        decimal fuelConsumption
        string delayReason
        array passengerInfoIds FK
        int pax
    }

    PASSENGERINFO {
        string id PK
        string name
        string contact
        string seatNumber
        string sourcePassengerId FK
    }

    PASSENGER {
        string id PK
        string name
        string contact
        string group
        string consentStatus
        date dataExpiryDate
        boolean deleteFlag
    }

    AIRCRAFT {
        string id PK
        string registrationMark UK
        string model
        string homeBaseCode FK
        string status
        string manufacturer
        int yearOfManufacture
        int maxPassengers
        decimal maxTakeoffWeight
    }

    CREWMEMBER {
        string id PK
        string name
        string employeeNumber UK
        string role
        array qualifications
        int totalFlightHours
        string status
    }

    HELIPORT {
        string id PK
        string code UK
        string name
        string type
        string status
        string address
        decimal latitude
        decimal longitude
        decimal elevation
    }
```

### 2.2 자원 도메인 (Resource Domain)

```mermaid
erDiagram
    AIRCRAFT ||--|| HELIPORT : "home_base_at"
    CREWMEMBER ||--o{ CREWSCHEDULEENTRY : "works_as"
    CREWSCHEDULEENTRY ||--o| FLIGHTSCHEDULE : "includes"

    AIRCRAFT {
        string id PK
        string registrationMark UK
        string model
        string homeBaseCode FK
        string status
        string manufacturer
        int yearOfManufacture
        int maxPassengers
        decimal maxTakeoffWeight
    }

    HELIPORT {
        string id PK
        string code UK
        string name
        string type
        string status
        string address
        decimal latitude
        decimal longitude
        decimal elevation
    }

    CREWMEMBER {
        string id PK
        string name
        string employeeNumber UK
        string role
        array qualifications
        int totalFlightHours
        string status
    }

    CREWSCHEDULEENTRY {
        string id PK
        string crewMemberId FK
        date date
        string dutyType
        string flightScheduleId FK
        datetime startTime
        datetime endTime
    }

    FLIGHTSCHEDULE {
        string id PK
        string reservationId FK
        string segmentId FK
        string aircraft FK
        string picId FK
        string sicId FK
        string origin FK
        string destination FK
        datetime etd
        datetime eta
        int ete
        datetime atd
        datetime ata
        string flightStatus
        decimal fuelDeparture
        decimal fuelArrival
        decimal fuelConsumption
        string delayReason
        array passengerInfoIds FK
        int pax
    }
```

### 2.3 문서 도메인 (Documentation Domain)

```mermaid
erDiagram
    USER ||--o{ DAILYFLIGHTLOG : "modifies"
    DAILYFLIGHTLOG ||--o{ FLIGHTCREWROUTE : "contains"
    FLIGHTCREWROUTE }o--|| CREWMEMBER : "pic_member"
    FLIGHTCREWROUTE }o--o| CREWMEMBER : "sic_member"
    FLIGHTCREWROUTE }o--|| USER : "dispatcher_is"

    USER {
        string id PK
        string username UK
        string email UK
        string name
        string roleId FK
        string department
        datetime lastLoginAt
        boolean isActive
    }

    DAILYFLIGHTLOG {
        string id PK
        date date
        string modifierId FK
        string morningDuty
        string dayDuty
        string eveningDuty
        string nightDuty
        array flightCrewRouteIds FK
        string performance
        string weather
        string notams
        datetime createdAt
        datetime updatedAt
    }

    FLIGHTCREWROUTE {
        string id PK
        string dailyFlightLogId FK
        string route
        string picId FK
        string sicId FK
        string mechanic
        string dispatcherId FK
    }

    CREWMEMBER {
        string id PK
        string name
        string employeeNumber UK
        string role
        array qualifications
        int totalFlightHours
        string status
    }
```

### 2.4 시스템 도메인 (System Domain)

```mermaid
erDiagram
    USER }o--|| ROLE : "has"
    ROLE ||--o{ PERMISSION : "grants"

    USER {
        string id PK
        string username UK
        string email UK
        string name
        string roleId FK
        string department
        datetime lastLoginAt
        boolean isActive
    }

    ROLE {
        string id PK
        string name
        string description
        array permissionIds FK
    }

    PERMISSION {
        string id PK
        string name
        string module
        string description
    }

    SYSTEMSETTINGS {
        string id PK
        string siteTitle
        string timezone
        string dateFormat
        string notificationEmail
        boolean maintenanceMode
        boolean allowPublicSignup
        datetime updatedAt
    }
```

---

## 3. 엔티티 상세 명세

### 3.1 User (사용자)

| 필드명            | 타입       | 제약조건           | 설명                      |
| -------------- | -------- | -------------- | ----------------------- |
| id             | UUID     | PK             | 사용자 고유 ID                |
| username       | String   | UNIQUE, NOT NULL | 로그인 ID                  |
| email          | String   | UNIQUE, NOT NULL | 이메일 주소                 |
| name           | String   | NOT NULL       | 사용자 성명                 |
| roleId         | UUID     | FK → Role      | 역할 ID                   |
| department     | String   | -              | 부서명                    |
| lastLoginAt    | DateTime | -              | 마지막 로그인 시간           |
| isActive       | Boolean  | NOT NULL       | 활성화 여부 (기본값: true)     |

### 3.2 Role (역할)

| 필드명          | 타입     | 제약조건        | 설명                                           |
| ------------ | ------ | ----------- | -------------------------------------------- |
| id           | UUID   | PK          | 역할 고유 ID                                      |
| name         | String | UNIQUE, NOT NULL | 역할명 (Administrator, Dispatcher, Pilot 등) |
| description  | String | -           | 역할 설명                                      |
| permissionIds | Array  | FK → Permission | 권한 ID 배열                                   |

### 3.3 Permission (권한)

| 필드명      | 타입   | 제약조건        | 설명                                          |
| --------- | ---- | ----------- | ------------------------------------------- |
| id        | UUID | PK          | 권한 고유 ID (P001~P008)                      |
| name      | String | UNIQUE, NOT NULL | 권한명 (view_dashboard, manage_flights 등) |
| module    | Enum | NOT NULL    | 모듈 (Core, Ops, Sales, HR, Admin)          |
| description | String | - | 권한 설명 |

### 3.3.1 SystemSettings (시스템 설정)

| 필드명 | 타입 | 제약조건 | 설명 |
| --- | --- | --- | --- |
| id | UUID | PK | 설정 고유 ID |
| siteTitle | String | NOT NULL | 사이트 제목 |
| timezone | String | NOT NULL | 타임존 (기본값: Asia/Seoul) |
| dateFormat | String | NOT NULL | 날짜 형식 (기본값: YYYY-MM-DD) |
| notificationEmail | String | - | 알림 수신 이메일 |
| maintenanceMode | Boolean | NOT NULL | 유지보수 모드 (기본값: false) |
| allowPublicSignup | Boolean | NOT NULL | 공개 가입 허용 (기본값: false) |
| updatedAt | DateTime | NOT NULL | 수정 일시 |

### 3.4 Aircraft (항공기)

| 필드명               | 타입    | 제약조건         | 설명                       |
| ------------------ | ----- | ------------ | ------------------------ |
| id                 | UUID  | PK           | 항공기 고유 ID               |
| registrationMark   | String | UNIQUE, NOT NULL | 등록부호 (HL####)           |
| model              | Enum  | NOT NULL     | 기종 (AW139, H160 등)      |
| homeBaseCode       | String | FK → Heliport | 정박지 헬기장 코드             |
| status             | Enum  | NOT NULL     | 상태 (available, in-flight, maintenance, grounded) |
| manufacturer       | String | -            | 제조사                     |
| yearOfManufacture  | Int   | -            | 제조년도                    |
| maxPassengers      | Int   | -            | 최대 탑승 인원               |
| maxTakeoffWeight   | Decimal | -          | 최대이륙중량 (kg)             |

### 3.5 CrewMember (승무원)

| 필드명            | 타입    | 제약조건         | 설명                          |
| -------------- | ----- | ------------ | --------------------------- |
| id             | UUID  | PK           | 승무원 고유 ID                  |
| name           | String | NOT NULL     | 성명                         |
| employeeNumber | String | UNIQUE, NOT NULL | 사원번호                      |
| role           | Enum  | NOT NULL     | 역할 (pic, sic, crew)        |
| qualifications | Array | -            | 기종 한정자격 배열 (AW139, H160 등) |
| totalFlightHours | Int | -            | 누적 비행시간                   |
| status         | Enum  | NOT NULL     | 상태 (active, on_leave, retired) |

### 3.6 CrewScheduleEntry (승무원 근무 배정)

| 필드명            | 타입     | 제약조건              | 설명                       |
| -------------- | ------ | --------------- | ------------------------ |
| id             | UUID   | PK              | 근무 배정 고유 ID             |
| crewMemberId   | UUID   | FK → CrewMember | 승무원 ID                  |
| date           | Date   | NOT NULL        | 근무 날짜                  |
| dutyType       | Enum   | NOT NULL        | 근무 유형 (flight, standby, off, training, leave) |
| flightScheduleId | UUID | FK → FlightSchedule | 운항 스케줄 ID (비행 근무 시) |
| startTime      | DateTime | -              | 근무 시작 시간              |
| endTime        | DateTime | -              | 근무 종료 시간              |

### 3.7 Client (고객사)

| 필드명          | 타입    | 제약조건         | 설명                        |
| ------------ | ----- | ------------ | ------------------------- |
| id           | UUID  | PK           | 고객사 고유 ID                |
| name         | String | UNIQUE, NOT NULL | 고객사명                     |
| contactPerson | String | -           | 담당자명                    |
| phone        | String | -            | 연락처 (전화)               |
| email        | String | -            | 이메일 주소                 |
| contractStatus | Enum | NOT NULL    | 계약 상태 (active, pending, expired) |
| totalFlights | Int   | -            | 누적 운항 횟수              |
| totalRevenue | Decimal | -           | 누적 매출액                 |

### 3.8 Heliport (헬기장)

| 필드명     | 타입    | 제약조건         | 설명                            |
| ------- | ----- | ------------ | ----------------------------- |
| id      | UUID  | PK           | 헬기장 고유 ID                    |
| code    | String | UNIQUE, NOT NULL | 헬기장 코드 (IATA 또는 자체 코드)    |
| name    | String | NOT NULL     | 헬기장명                        |
| type    | Enum  | NOT NULL     | 유형 (heliport, hospital, private, offshore) |
| status  | Enum  | NOT NULL     | 상태 (active, inactive)       |
| address | String | -            | 주소                          |
| latitude | Decimal | -           | 위도 (GPS)                     |
| longitude | Decimal | -         | 경도 (GPS)                     |
| elevation | Decimal | -         | 고도 (m)                       |

### 3.9 Passenger (탑승객 마스터 데이터)

| 필드명          | 타입    | 제약조건         | 설명                  |
| ------------ | ----- | ------------ | ------------------- |
| id           | UUID  | PK           | 탑승객 고유 ID          |
| name         | String | NOT NULL     | 성명                |
| contact      | String | -            | 연락처              |
| group        | Enum  | NOT NULL     | 그룹 (internal, external) |
| consentStatus | Enum | NOT NULL    | 동의 상태 (agreed, pending, withdrawn) |
| dataExpiryDate | Date | -           | 데이터 만료일           |
| deleteFlag   | Boolean | NOT NULL    | 삭제 플래그 (soft delete) |

### 3.10 Reservation (예약)

| 필드명             | 타입       | 제약조건         | 설명                              |
| -------------- | -------- | ------------ | ------------------------------- |
| id             | UUID     | PK           | 예약 고유 ID                       |
| reservationNumber | String | UNIQUE, NOT NULL | 예약 번호 (조직 내 고유)              |
| clientId       | UUID     | FK → Client  | 고객사 ID                         |
| flightPurpose  | Enum     | NOT NULL     | 비행 목적 (VIP, Medical, Cargo, Survey, Training, Charter, Emergency) |
| permitStatus   | Enum     | NOT NULL     | 허가 상태 (Requested, Quoting, Quoted, Holding, Confirmed, Executed, Canceled) |
| flightSegmentIds | Array  | FK → FlightSegment | 세그먼트 ID 배열                   |
| passengerInfoIds | Array  | FK → PassengerInfo | 탑승객 정보 ID 배열                 |
| memo           | String   | -            | 메모                            |
| createdAt      | DateTime | NOT NULL     | 생성 일시                        |
| updatedAt      | DateTime | NOT NULL     | 수정 일시                        |

### 3.11 FlightSegment (예약 내 개별 운항편)

| 필드명          | 타입     | 제약조건          | 설명                |
| ------------ | ------ | ------------ | ------------------- |
| id           | UUID   | PK           | 세그먼트 고유 ID       |
| reservationId | UUID  | FK → Reservation | 예약 ID             |
| aircraft     | String | NOT NULL     | 항공기 등록부호        |
| origin       | String | FK → Heliport | 출발지 헬기장 코드      |
| destination  | String | FK → Heliport | 목적지 헬기장 코드      |
| departureTime | DateTime | NOT NULL    | 예정 출발 시간        |
| arrivalTime  | DateTime | NOT NULL    | 예정 도착 시간        |
| flightStatus | Enum   | -            | 운항 상태           |
| pax          | Int    | -            | 탑승 인원           |
| passengerIds | Array  | FK → PassengerInfo | 탑승객 정보 ID 배열    |

### 3.12 FlightSchedule (확정 운항 스케줄)

| 필드명               | 타입     | 제약조건          | 설명                          |
| ------------------ | ------ | ------------ | --------------------------- |
| id                 | UUID   | PK           | 운항 스케줄 고유 ID               |
| reservationId      | UUID   | FK → Reservation | 예약 ID (nullable)            |
| segmentId          | UUID   | FK → FlightSegment | 세그먼트 ID (nullable)         |
| aircraft           | String | FK → Aircraft | 항공기 등록부호 (필수)            |
| picId              | UUID   | FK → CrewMember | 기장(PIC) ID (필수)            |
| sicId              | UUID   | FK → CrewMember | 부기장(SIC) ID (선택)          |
| origin             | String | FK → Heliport | 출발지 헬기장 코드               |
| destination        | String | FK → Heliport | 목적지 헬기장 코드               |
| etd                | DateTime | NOT NULL    | 예정 출발 시각                  |
| eta                | DateTime | NOT NULL    | 예정 도착 시각                  |
| ete                | Int    | -            | 예상 비행 시간 (분 단위)          |
| atd                | DateTime | -            | 실제 출발 시각                  |
| ata                | DateTime | -            | 실제 도착 시각                  |
| flightStatus       | Enum   | NOT NULL     | 운항 상태 (pending, planned, confirmed, in-flight, finished, canceled) |
| fuelDeparture      | Decimal | -            | 출발 시 연료량 (L)              |
| fuelArrival        | Decimal | -            | 도착 시 연료량 (L)              |
| fuelConsumption    | Decimal | -            | 연료 소비량 (L)               |
| delayReason        | String | -            | 지연 사유                     |
| passengerInfoIds   | Array  | FK → PassengerInfo | 탑승객 정보 ID 배열             |
| pax                | Int    | -            | 탑승 인원                     |

### 3.13 PassengerInfo (탑승객 스냅샷)

| 필드명     | 타입   | 제약조건    | 설명                    |
| ------- | ---- | ------ | --------------------- |
| id      | UUID | PK     | 탑승객 정보 고유 ID         |
| name    | String | NOT NULL | 성명                   |
| contact | String | -     | 연락처                 |
| seatNumber | String | - | 좌석 번호 (예약/운항 시점)  |
| sourcePassengerId | UUID | FK → Passenger | 원본 탑승객 ID |

### 3.14 DailyFlightLog (일일 운항 일지)

| 필드명              | 타입     | 제약조건         | 설명                       |
| -------------- | ------ | ------------ | ------------------------ |
| id             | UUID   | PK           | 일지 고유 ID                |
| date           | Date   | UNIQUE, NOT NULL | 기준 날짜                  |
| modifierId     | UUID   | FK → User    | 수정자 ID                  |
| morningDuty    | String | -            | 아침 근무 인원 기록          |
| dayDuty        | String | -            | 낮 근무 인원 기록            |
| eveningDuty    | String | -            | 저녁 근무 인원 기록          |
| nightDuty      | String | -            | 야간 근무 인원 기록          |
| flightCrewRouteIds | Array | FK → FlightCrewRoute | 노선별 승무원 기록 ID 배열  |
| performance    | String | -            | 운항 성과 기록              |
| weather        | String | -            | 기상 정보 기록              |
| notams         | String | -            | NOTAM 기록              |
| createdAt      | DateTime | NOT NULL     | 생성 일시                  |
| updatedAt      | DateTime | NOT NULL     | 수정 일시                  |

### 3.15 FlightCrewRoute (노선별 승무원 기록)

| 필드명            | 타입   | 제약조건          | 설명                   |
| -------------- | ---- | ------------ | -------------------- |
| id             | UUID | PK           | 노선 기록 고유 ID        |
| dailyFlightLogId | UUID | FK → DailyFlightLog | 일일 운항 일지 ID      |
| route          | String | NOT NULL     | 노선명 (출발지-목적지)    |
| picId          | UUID | FK → CrewMember | 기장(PIC) ID          |
| sicId          | UUID | FK → CrewMember | 부기장(SIC) ID (선택)  |
| mechanic       | String | -            | 정비사명               |
| dispatcherId   | UUID | FK → User    | 디스패처 ID            |

---

## 4. 관계 명세

| 관계명                  | 카디널리티    | 설명                                                    |
| -------------------- | --------- | ----------------------------------------------------- |
| User → Role          | * : 1     | 사용자는 하나의 역할을 보유                                    |
| Role → Permission    | * : *     | 역할은 여러 권한을 가질 수 있고, 권한은 여러 역할에 할당 가능        |
| Client → Reservation | 1 : *     | 고객사는 여러 예약을 생성                                    |
| Reservation → FlightSegment | 1 : * | 예약은 여러 세그먼트를 포함 (편도/왕복/다구간 지원)              |
| Reservation → PassengerInfo | 1 : * | 예약은 여러 탑승객 정보를 포함                               |
| FlightSegment → FlightSchedule | 1 : 0..1 | 세그먼트는 최대 1개의 스케줄로 전환 (선택적)                  |
| FlightSchedule → Aircraft | * : 1 | 여러 스케줄이 하나의 항공기를 사용                           |
| FlightSchedule → CrewMember (PIC) | * : 1 | 여러 스케줄이 하나의 기장을 배정 (필수)                      |
| FlightSchedule → CrewMember (SIC) | * : 0..1 | 여러 스케줄이 하나의 부기장을 배정 (선택)                     |
| FlightSchedule → Heliport (Origin) | * : 1 | 여러 스케줄이 하나의 출발지 헬기장 사용                       |
| FlightSchedule → Heliport (Destination) | * : 1 | 여러 스케줄이 하나의 목적지 헬기장 사용                       |
| FlightSchedule → PassengerInfo | 1 : * | 스케줄은 여러 탑승객 정보를 포함                             |
| Passenger → PassengerInfo | 1 : * | 탑승객 원본은 여러 스냅샷을 생성 (과거 운항 기록)               |
| Aircraft → Heliport (HomeBase) | * : 1 | 여러 항공기가 하나의 정박지 헬기장 사용                       |
| CrewMember → CrewScheduleEntry | 1 : * | 승무원은 여러 근무 배정을 가짐                               |
| CrewScheduleEntry → FlightSchedule | * : 0..1 | 근무 배정은 최대 1개의 운항 스케줄 포함 (비행 근무 시)         |
| DailyFlightLog → User (Modifier) | * : 1 | 여러 일지가 하나의 사용자에 의해 수정됨                       |
| DailyFlightLog → FlightCrewRoute | 1 : * | 일지는 여러 노선별 승무원 기록을 포함                         |
| FlightCrewRoute → CrewMember (PIC) | * : 1 | 여러 노선 기록이 하나의 기장을 참조                          |
| FlightCrewRoute → CrewMember (SIC) | * : 0..1 | 여러 노선 기록이 하나의 부기장을 참조 (선택)                  |
| FlightCrewRoute → User (Dispatcher) | * : 1 | 여러 노선 기록이 하나의 디스패처를 참조                       |

---

## 5. 주요 비즈니스 규칙

### 5.1 승무원 배정 규칙

**규칙 B-001**: 기종 한정자격 보유 필수
- FlightSchedule에 CrewMember를 배정할 때, 해당 CrewMember는 aircraft 필드의 기종에 대한 한정자격을 반드시 보유해야 함
- 예: AW139 운항에는 AW139 한정을 보유한 기장만 배정 가능

**규칙 B-002**: 시간대별 중복 배정 금지
- 동일 시간대(겹치는 ETD~ETA)에 한 CrewMember를 여러 FlightSchedule에 배정할 수 없음
- CrewScheduleEntry의 dutyType별 시간 충돌 검증 필요

**규칙 B-003**: PIC 필수, SIC 선택
- FlightSchedule.picId는 필수 필드 (NOT NULL)
- FlightSchedule.sicId는 선택 필드 (nullable)
- 기종 및 운항 조건에 따라 SIC 배정 판단

### 5.2 항공기 배정 규칙

**규칙 B-004**: 상태 기반 배정 가능성
- Aircraft.status가 'available'인 경우에만 FlightSchedule 배정 가능
- 'maintenance', 'grounded' 상태의 항공기는 배정 불가
- 'in-flight' 상태의 항공기는 새 운항 배정 불가 (현재 운행 중)

**규칙 B-005**: 시간대별 중복 배정 금지
- 동일 시간대(겹치는 ETD~ETA)에 한 Aircraft를 여러 FlightSchedule에 배정할 수 없음

### 5.3 예약 → 스케줄 전환 규칙

**규칙 B-006**: Confirmed 상태에서만 스케줄 생성
- Reservation.permitStatus가 'Confirmed' 상태일 때만 디스패처가 FlightSchedule을 생성 가능
- FlightSegment 기반으로 FlightSchedule이 생성되며, reservationId와 segmentId로 원본 추적

**규칙 B-007**: 스케줄 독립 생성 허용
- FlightSchedule을 예약 없이 직접 생성할 수 있음 (reservationId = null)
- 이 경우 segmentId도 null이며, 예약과 무관한 독립 스케줄

**규칙 B-008**: 예약 취소 시 스케줄 취소
- Reservation.permitStatus가 'Canceled'로 전환되면, 연관된 모든 FlightSchedule은 'canceled' 상태로 변경
- 이에 따라 연관된 CrewScheduleEntry는 삭제됨

**규칙 B-009**: 모든 세그먼트 완료 시 예약 자동 완료
- Reservation의 모든 FlightSchedule이 'finished'가 되면, Reservation.permitStatus는 자동으로 'Executed'로 전환

### 5.4 운항 상태 전환 규칙

**규칙 B-010**: Pending → Planned 자동 전환
- FlightSchedule.flightStatus가 'pending'에서, Aircraft와 PIC가 모두 배정되면 자동으로 'planned'로 전환

**규칙 B-011**: Planned → Confirmed 조건부 전환
- 'planned'에서 'confirmed'로 전환하려면 항공기, PIC 배정 및 운항 허가가 완료되어야 함

**규칙 B-012**: ATD 기록 시 In-Flight 전환
- FlightSchedule.atd (실제 출발 시각)가 기록되면 flightStatus는 자동으로 'in-flight'로 전환

**규칙 B-013**: ATA 기록 시 Finished 전환
- FlightSchedule.ata (실제 도착 시각)가 기록되면 flightStatus는 자동으로 'finished'로 전환
- 이때 CrewMember.totalFlightHours 자동 갱신

**규칙 B-014**: 취소 상태 전환
- FlightSchedule은 'in-flight' 상태를 제외한 모든 상태에서 'canceled'로 전환 가능
- 취소 시 연관된 CrewScheduleEntry는 삭제됨

### 5.5 탑승객 정보 관리 규칙

**규칙 B-015**: PassengerInfo는 스냅샷
- Reservation 또는 FlightSchedule 생성 시, Passenger 원본 데이터를 복사하여 PassengerInfo 레코드 생성
- 이후 Passenger 원본이 수정되어도 과거 운항 기록의 PassengerInfo는 변경되지 않음

**규칙 B-016**: 탑승객 정보 일관성
- Reservation.passengerInfoIds와 FlightSegment.passengerIds는 동일하거나 FlightSegment의 부분집합
- FlightSchedule.passengerInfoIds는 해당 FlightSegment.passengerIds와 일치

### 5.6 헬기장 운영 규칙

**규칙 B-017**: 비활성 헬기장 차단
- Heliport.status가 'inactive'인 경우, 해당 헬기장을 origin 또는 destination으로 사용하는 신규 예약/스케줄 생성 불가
- 기존 스케줄은 영향받지 않음 (이미 생성된 운항)

### 5.7 승무원 근무 관리 규칙

**규칙 B-018**: CrewScheduleEntry 자동 관리
- FlightSchedule 생성 시, PIC 및 SIC가 배정되면 해당 CrewMember의 CrewScheduleEntry가 자동으로 생성됨 (dutyType = 'flight')
- FlightSchedule 취소 시, 해당 CrewScheduleEntry는 삭제됨 (다시 근무 배정 가능)

### 5.8 데이터 무결성 규칙

**규칙 B-019**: 비행시간 자동 갱신
- FlightSchedule.flightStatus가 'finished'가 되면, PIC 및 SIC의 CrewMember.totalFlightHours에 실제 비행시간(ATA - ATD)을 추가

**규칙 B-020**: Soft Delete 적용
- Passenger.deleteFlag를 통해 소프트 삭제 구현
- dataExpiryDate가 경과한 Passenger는 자동 삭제 처리 가능

**규칙 B-021**: 일일 운항 일지 중복 방지
- DailyFlightLog는 date 필드가 UNIQUE
- 동일 날짜에 여러 일지 생성 불가 (수정만 가능)

---

## 6. 데이터 타입 정의

### 열거형 (Enum)

**FlightPurpose** (예약 비행 목적)
- VIP: 경영진 및 고위급 인사 운송
- Medical: 의료 목적 (환자 수송, 장기 운반)
- Cargo: 화물/장비 운송
- Survey: 촬영, 측량, 감시
- Training: 승무원 교육 및 훈련
- Charter: 일반 전세 운항
- Emergency: 긴급 구조 및 응급 의료

**PermitStatus** (예약 허가 상태)
- Requested: 고객 요청 접수
- Quoting: 내부 검토 및 견적 작성
- Quoted: 견적 제시 완료
- Holding: 고객 승인 대기
- Confirmed: 허가 확정
- Executed: 운항 실행 완료
- Canceled: 취소 (어느 단계에서든 가능)

**FlightStatus** (운항 상태)
- pending: FlightSchedule 생성 직후 기본 상태
- planned: 필수 정보(항공기, 기장) 충족
- confirmed: 항공기, 기장, 허가 모두 확정
- in-flight: 실제 출발 완료 (ATD 기록)
- finished: 도착 완료 (ATA 기록)
- canceled: 취소

**AircraftStatus** (항공기 상태)
- available: 운항 가능
- in-flight: 운행 중
- maintenance: 정기/비정기 정비 중
- grounded: 안전상 이유로 운항 금지

**CrewRole** (승무원 역할)
- pic: Pilot in Command (기장)
- sic: Second in Command (부기장)
- crew: 일반 승무원

**DutyType** (승무원 근무 유형)
- flight: 비행 근무
- standby: 대기 근무
- off: 휴무
- training: 교육 훈련
- leave: 휴가

**ContractStatus** (고객 계약 상태)
- pending: 협상 중
- active: 계약 체결
- expired: 계약 만료

**HeliportType** (헬기장 유형)
- heliport: 공식 헬기장 (공항, 항공사 시설)
- hospital: 의료 시설 헬기장 (병원, 응급의료센터)
- private: 민간 시설 헬기장 (기업, 호텔)
- offshore: 해상 플랫폼 헬기장 (석유, 가스 시설)

**HeliportStatus** (헬기장 운영 상태)
- active: 운영 중
- inactive: 비활성

**PermissionModule** (권한 모듈)
- Core: 시스템 기본 기능 (대시보드)
- Ops: 운항 관련 기능 (스케줄, 비행계획서)
- Sales: 영업 관련 기능 (예약, 고객 관리)
- HR: 인사 관련 기능 (승무원 관리)
- Admin: 시스템 관리 기능 (설정, 권한)

**PassengerGroup** (탑승객 그룹)
- internal: 내부 임직원
- external: 외부 고객

**ConsentStatus** (개인정보 동의 상태)
- agreed: 동의함
- pending: 대기 중
- withdrawn: 철회함

---

## 7. 중요 관계 시각화

### 7.1 예약에서 운항까지의 데이터 흐름

```
Client (고객사)
    ↓ (예약 생성)
Reservation (예약)
    ├─ PermitStatus: Requested → ... → Confirmed
    ├─ FlightSegment[] (세그먼트 정의)
    │   └─ Passenger[] (탑승객 목록)
    │
    └─ → (Confirmed 상태에서) 디스패처가 수동으로
        FlightSchedule 생성 (FlightSegment 기반)
            ├─ Aircraft (항공기 배정)
            ├─ CrewMember.PIC (기장 배정)
            ├─ CrewMember.SIC (부기장 배정, 선택)
            ├─ Heliport (출발지, 목적지)
            ├─ PassengerInfo[] (탑승객 스냅샷)
            │
            └─ → (운항 실행)
                ATD 기록 → FlightStatus: in-flight
                ATA 기록 → FlightStatus: finished
                    └─ CrewMember.totalFlightHours 갱신
                    └─ Reservation.permitStatus: Executed (모든 세그먼트 완료 시)
```

### 7.2 승무원 배정 데이터 흐름

```
CrewMember (승무원)
    ├─ qualifications[] (기종 한정)
    ├─ totalFlightHours (누적 비행 시간)
    │
    ├─ FlightSchedule에 PIC/SIC로 배정
    │   └─ CrewScheduleEntry 자동 생성 (dutyType: flight)
    │
    ├─ (선택) DailyFlightLog에 PIC/SIC로 기록
    │   └─ FlightCrewRoute (노선별 승무원 기록)
    │
    └─ FlightSchedule 완료 (finished) 시
        └─ totalFlightHours 자동 갱신
```

### 7.3 일일 운항 일지 데이터 흐름

```
DailyFlightLog (일일 운항 일지)
    ├─ date (기준 날짜)
    ├─ modifierId → User (수정자)
    ├─ morningDuty, dayDuty, eveningDuty, nightDuty (근무 배정)
    │
    └─ FlightCrewRoute[] (노선별 승무원 기록)
        ├─ route (노선명, FlightSchedule과 대응)
        ├─ picId → CrewMember
        ├─ sicId → CrewMember
        ├─ mechanic (정비사 이름)
        └─ dispatcherId → User
        
    ├─ performance (운항 성과)
    ├─ weather (기상 정보)
    └─ notams (공지사항)
```

---

## 8. 제약조건 및 인덱스 전략

### 8.1 Unique Constraints

- User.username (로그인 ID)
- User.email (이메일)
- Role.name (역할명)
- Permission.name (권한명)
- Aircraft.registrationMark (등록부호)
- CrewMember.employeeNumber (사원번호)
- Client.name (고객사명)
- Heliport.code (헬기장 코드)
- Reservation.reservationNumber (예약 번호)
- DailyFlightLog.date (일지 기준 날짜)

### 8.2 Foreign Key Constraints

모든 FK 관계는 ON DELETE 정책을 다음과 같이 설정:

| 관계                           | ON DELETE 정책   | 설명                                    |
| ----------------------------- | ------------- | ------------------------------------- |
| Reservation → Client          | CASCADE       | 고객 삭제 시 예약도 삭제 (또는 RESTRICT)  |
| FlightSchedule → Reservation  | SET NULL      | 예약 삭제 시 스케줄의 reservationId = NULL |
| FlightSchedule → FlightSegment | SET NULL     | 세그먼트 삭제 시 스케줄의 segmentId = NULL |
| CrewScheduleEntry → FlightSchedule | CASCADE | 스케줄 취소/삭제 시 근무 배정 삭제      |
| DailyFlightLog → FlightCrewRoute | CASCADE     | 일지 삭제 시 노선 기록도 삭제           |

### 8.3 인덱스 전략

**주요 인덱스**:
- User.username, User.email (로그인/검색)
- Aircraft.registrationMark (항공기 검색)
- CrewMember.employeeNumber (승무원 검색)
- Reservation.reservationNumber (예약 검색)
- Reservation.clientId (고객별 예약 조회)
- FlightSchedule.aircraft (항공기별 스케줄)
- FlightSchedule.picId, FlightSchedule.sicId (승무원별 스케줄)
- FlightSchedule.origin, FlightSchedule.destination (노선별 조회)
- FlightSchedule.flightStatus (상태별 집계)
- DailyFlightLog.date (일자별 조회)
- CrewScheduleEntry.crewMemberId, CrewScheduleEntry.date (승무원 근무 조회)

---

## 9. 선택적 확장 엔티티

향후 요구사항에 따라 추가할 수 있는 엔티티:

### 9.1 Maintenance (정비 기록)

항공기 정비 이력 및 예정 정비 관리

```
Maintenance {
    id (PK)
    aircraftId (FK → Aircraft)
    maintenanceType (routine, repair, inspection)
    startDate
    endDate
    description
    cost
}
```

### 9.2 FlightCost (운항 비용)

운항별 비용 내역 및 매출 추적

```
FlightCost {
    id (PK)
    flightScheduleId (FK → FlightSchedule)
    costType (fuel, crew, rental, etc)
    amount
    currency
}
```

### 9.3 Document (운항 관련 문서)

브리핑, 비행계획서, W&B 등 문서 관리

```
Document {
    id (PK)
    flightScheduleId (FK → FlightSchedule)
    documentType (briefing, fpl, wb, etc)
    filePath
    status (draft, approved, executed)
    createdBy (FK → User)
    createdAt
}
```

### 9.4 AircraftMaintenanceSchedule (정비 계획)

항공기별 정기 정비 및 예정 정비 계획

```
AircraftMaintenanceSchedule {
    id (PK)
    aircraftId (FK → Aircraft)
    maintenanceType
    scheduledDate
    lastCompletedDate
    nextDueDate
}
```

---

## 10. 마이그레이션 및 배포 고려사항

### 10.1 데이터 마이그레이션 전략

1. **초기 데이터 로드**: User, Role, Permission, Aircraft, Heliport, CrewMember, Client 등 마스터 데이터 먼저 로드
2. **이력 데이터 마이그레이션**: 기존 시스템의 Reservation, FlightSchedule 등 운영 데이터 이관
3. **스냅샷 생성**: PassengerInfo 스냅샷 데이터 생성 (기존 Passenger 데이터 기반)
4. **검증**: 모든 FK 관계 및 제약조건 검증

### 10.2 버전 관리

ERD는 도메인 정의서와 함께 관리되며, 새로운 엔티티 추가 시:
1. 도메인 정의서(1-domain-definition.md)에 먼저 엔티티 정의
2. ERD(6-erd.md)에 다이어그램 및 명세 반영
3. 백엔드 API 스펙(Swagger) 동기화
4. 프론트엔드 타입 정의(TypeScript) 동기화

### 10.3 검증 체크리스트

- [ ] 모든 PK 필드 정의 완료
- [ ] 모든 FK 관계 정의 및 타입 일치 확인
- [ ] 필수(NOT NULL) 필드 명확하게 표시
- [ ] 카디널리티(1:1, 1:*, *:*) 정확함
- [ ] Soft Delete 필드 필요 엔티티에 정의
- [ ] 타임스탬프(createdAt, updatedAt) 적절하게 정의
- [ ] 상태 필드의 열거형 값 명확함
- [ ] 비즈니스 규칙과 일치하는 구조

---

## 11. 참고 자료

- [도메인 정의서](./1-domain-definition.md) — 엔티티 상세 정의 및 비즈니스 규칙
- [PRD](./2-prd.md) — 제품 요구사항 및 기술 스택
- [사용자 시나리오](./3-user-scenario.md) — 사용자 관점의 기능 요구사항
- [프로젝트 구조](./4-project-structure.md) — 코드 구조 및 구현 원칙

---

**문서 제어**

| 항목          | 내용                                    |
| ----------- | ------------------------------------- |
| 최종 검토일     | 2026-04-17                            |
| 다음 검토 예정일 | 백엔드 API 스펙 확정 후                    |
| 담당자         | junghoon                              |
| 승인 상태      | 검토 중                                |
