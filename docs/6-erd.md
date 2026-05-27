# AirDeck ERD (Entity Relationship Diagram)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 2.2.0      |
| 작성일      | 2026-04-20 |
| 최종 수정일 | 2026-04-28 |
| 작성자      | junghoon   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [프로젝트 구조](./4-project-structure.md)

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----- | ---------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0.0 | 2026-04-16 | junghoon | 최초 작성                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 1.1.0 | 2026-04-17 | junghoon | 검토 기반 수정: 카디널리티, SystemSettings, ete 타입, 관계 누락, FK 정책 수정                                                                                                                                                                                                                                                                                                                                                                              |
| 2.0.0 | 2026-04-20 | junghoon | snake_case 전면 개편, 20개 테이블 구조로 재설계 (USER/ROLE/PERMISSION 제거, briefing_sheet/weight_balance 등 신규 테이블 추가)                                                                                                                                                                                                                                                                                                                            |
| 2.0.1 | 2026-04-21 | junghoon | status/enum 값 대/소문자 정렬 (lowercase → UPPERCASE + underscore), BE 반환값 합의 반영                                                                                                                                                                                                                                                                                                                                                                    |
| 2.0.2 | 2026-04-24 | junghoon | (예정) 7개 테이블 PK 비즈니스 키 전환 반영 — `aircraft_info.registration_no`, `crew_member.employee_no`, `customer_company.business_no`, `customer_passenger.email`, `heliport_info.heliport_code`, `reservation_contract.contract_no`, `frontend_setting.setting_key`. ERD 본문 필드 테이블/mermaid 의 `uuid id PK` 표기 일괄 교체는 다음 개정에서 진행.                                                                                                  |
| 2.2.0 | 2026-04-28 | junghoon | reservation_schedule / flight_passenger_manifest / operation_crew 3종 엔티티 제거 — reservation_contract 가 operation_schedule 에 1:N 직결, 탑승객 명단과 승무원 배정은 operation_schedule.passengers[] / crew_assignments[] 임베디드 리스트로 통합 (B-016 스냅샷 의미는 name_snapshot/contact_snapshot 복사로 보존).                                                                                                                                      |
| 2.3.0 | 2026-05-13 | junghoon | customer_passenger / aircraft_info / crew_member 3종 엔티티에 프로필 사진 컬럼 3개씩 추가 — `profile_photo` (bytea, binary), `profile_photo_content_type` (image/jpeg\|png\|webp), `profile_photo_updated_at` (timestamp). BE 가 `/api/v1/{resource}/{id}/photo` GET/PUT/DELETE endpoint 9종 신설(2026-05-13 sync-api 감지) + FE apply-ui 로 detail-panel·list-card 통합 완료. file_metadata 별도 테이블 신설 없이 각 리소스 테이블에 컬럼 추가 방식 채택. |
| 2.4.0 | 2026-05-21 | junghoon | `system_event_log` 정의를 BE swagger `SystemEventLog` (2026-04-23 wide schema 확장본) 기준으로 정합 갱신 — audit-only 9필드(event_type/entity_type/entity_id/action/changes/user_id/user_ip/event_time/created_at) → audit+notification 통합 17필드(event_category/severity/source_table/source_id/title/description/old_value/new_value/ip_address/user_agent/action_by/action_at/is_read/read_at/target_users/is_deleted). §3.20 표·메인 mermaid 블록·§6 enum 정의 동시 갱신. 알림(notification) 기능 통합 결정으로 severity/is_read/read_at/target_users 신규 — `event_category` enum 안정화·`target_users` 직렬화 형식 등 4항목은 BE 협의 미확정으로 todo.md 에 이관. |

---

## 1. 전체 ERD 개요

다음은 AirDeck 시스템의 모든 엔티티와 관계를 포함한 전체 Entity Relationship Diagram입니다.

```mermaid
erDiagram
    %% 영업/계약 도메인
    customer_company ||--o{ reservation_contract : "makes"
    reservation_contract ||--o{ operation_schedule : "produces"
    customer_passenger }o..o{ operation_schedule : "boards (passengers[] 임베디드)"

    %% 운항 도메인
    operation_schedule ||--|| operation_flightplan : "has"
    operation_schedule ||--o{ weight_balance : "documents"
    operation_schedule ||--|| briefing_sheet : "has"
    operation_schedule }o--|| daily_operation_log : "belongs_to"
    weather_cache ||--o{ briefing_sheet : "references"

    %% 자원 도메인
    aircraft_info ||--o{ operation_schedule : "operates"
    crew_member ||--o{ crew_experience : "has"
    crew_member }o..o{ operation_schedule : "assigned (crew_assignments[] 임베디드)"
    heliport_info ||--o{ heliport_clearance : "grants"
    heliport_info ||--o{ operation_schedule : "origin"
    heliport_info ||--o{ operation_schedule : "destination"

    %% 파일 메타데이터
    file_metadata ||--|| briefing_sheet : "documents"
    file_metadata ||--|| operation_flightplan : "documents"
    file_metadata ||--|| weight_balance : "documents"
    file_metadata ||--|| daily_operation_log : "documents"

    %% 독립 엔티티 (관계 없음): app_setting, system_event_log, transaction_log
    %% v2.2.0: reservation_schedule, flight_passenger_manifest, operation_crew 제거
    %% → 탑승객/승무원은 operation_schedule 의 임베디드 리스트(passengers[]/crew_assignments[]) 로 통합
```

---

## 2. 도메인별 ERD

### 2.1 영업/계약 도메인 (Sales Domain)

```mermaid
erDiagram
    customer_company ||--o{ reservation_contract : "makes"
    reservation_contract ||--o{ operation_schedule : "produces"
    customer_passenger }o..o{ operation_schedule : "boards (passengers[] 임베디드)"

    customer_company {
        uuid id PK
        string company_name UK
        string business_registration_number UK
        string representative_name
        string phone
        string email
        string headquarters_address
        string business_type
        string status
        datetime created_at
        datetime updated_at
    }

    reservation_contract {
        uuid id PK
        uuid customer_company_id FK
        string contract_number UK
        string contract_type
        date contract_start_date
        date contract_end_date
        string status
        decimal estimated_cost
        string notes
        datetime created_at
        datetime updated_at
    }

    customer_passenger {
        uuid id PK
        string name
        string contact
        string group
        string consent_status
        date data_expiry_date
        datetime deleted_at
        datetime created_at
        datetime updated_at
    }

    %% v2.2.0: reservation_schedule, flight_passenger_manifest 제거
    %% 탑승객 명단은 operation_schedule.passengers[] (name_snapshot/contact_snapshot 복사 보존)
```

### 2.2 운항 도메인 (Operations Domain)

```mermaid
erDiagram
    operation_schedule ||--|| operation_flightplan : "has"
    operation_schedule ||--o{ weight_balance : "documents"
    operation_schedule ||--|| briefing_sheet : "has"
    operation_schedule }o--|| daily_operation_log : "belongs_to"
    aircraft_info ||--o{ operation_schedule : "operates"
    heliport_info ||--o{ operation_schedule : "origin"
    heliport_info ||--o{ operation_schedule : "destination"
    weather_cache ||--o{ briefing_sheet : "references"
    reservation_contract ||--o{ operation_schedule : "produces"

    operation_schedule {
        uuid id PK
        uuid reservation_contract_id FK
        uuid aircraft_info_id FK
        string origin_heliport_id FK
        string destination_heliport_id FK
        datetime estimated_departure
        datetime estimated_arrival
        int estimated_flight_time
        datetime actual_departure
        datetime actual_arrival
        string status
        decimal fuel_departure
        decimal fuel_arrival
        decimal fuel_consumption
        string delay_reason
        int passenger_count
        string notes
        json crew_assignments "임베디드: [{crew_member_id, role(pic/sic/crew), duty_notes}]"
        json passengers "임베디드 스냅샷: [{customer_passenger_id, name_snapshot, contact_snapshot, seat_number, notes}]"
        datetime created_at
        datetime updated_at
    }

    operation_flightplan {
        uuid id PK
        uuid operation_schedule_id FK
        uuid file_metadata_id FK
        string fpl_identifier
        string departure_airfield
        string destination_airfield
        string aircraft_type
        string proposed_departure_time
        string proposed_cruise_level
        string route
        int endurance_time
        string alternate_airfield
        string remarks
        string status
        datetime created_at
        datetime updated_at
    }

    briefing_sheet {
        uuid id PK
        uuid operation_schedule_id FK
        uuid weather_cache_id FK
        uuid file_metadata_id FK
        string weather_summary
        string notam_summary
        string route_summary
        string hazards_and_notes
        datetime created_at
        datetime updated_at
    }

    weight_balance {
        uuid id PK
        uuid operation_schedule_id FK
        uuid file_metadata_id FK
        string wb_document_number
        decimal total_weight
        decimal center_of_gravity
        decimal max_allowable_weight
        decimal max_forward_cg
        decimal max_aft_cg
        string status
        datetime calculated_at
        datetime created_at
        datetime updated_at
    }

    daily_operation_log {
        uuid id PK
        date operation_date UK
        uuid file_metadata_id FK
        string morning_duty_summary
        string day_duty_summary
        string evening_duty_summary
        string night_duty_summary
        string weather_observations
        string notam_observations
        string performance_notes
        datetime created_at
        datetime updated_at
    }
```

### 2.3 자원 도메인 (Resource Domain)

```mermaid
erDiagram
    aircraft_info ||--o{ operation_schedule : "operates"
    crew_member ||--o{ crew_experience : "has"
    crew_member }o..o{ operation_schedule : "assigned (crew_assignments[] 임베디드)"
    heliport_info ||--o{ heliport_clearance : "grants"
    heliport_info ||--o{ operation_schedule : "serves"

    aircraft_info {
        uuid id PK
        string registration_mark UK
        string aircraft_type
        string manufacturer
        int year_of_manufacture
        int max_passengers
        decimal max_takeoff_weight
        string home_base_heliport_id FK
        string status
        string fuel_type
        decimal fuel_capacity
        datetime last_maintenance_date
        datetime next_maintenance_date
        string notes
        datetime created_at
        datetime updated_at
    }

    crew_member {
        uuid id PK
        string employee_number UK
        string name
        string date_of_birth
        string phone
        string email
        string address
        string license_type
        string license_number
        date license_expiry_date
        string status
        int total_flight_hours
        datetime created_at
        datetime updated_at
    }

    crew_experience {
        uuid id PK
        uuid crew_member_id FK
        string aircraft_type
        int total_hours
        int total_landings
        date last_flight_date
        string qualification_status
        datetime created_at
        datetime updated_at
    }

    heliport_info {
        uuid id PK
        string heliport_code UK
        string heliport_name
        string heliport_type
        string status
        string address
        decimal latitude
        decimal longitude
        decimal elevation
        string operating_hours
        string contact_phone
        string contact_email
        string remarks
        datetime created_at
        datetime updated_at
    }

    heliport_clearance {
        uuid id PK
        uuid heliport_info_id FK
        date clearance_date
        string clearance_type
        string authorized_aircraft_types
        datetime valid_from
        datetime valid_until
        string clearance_status
        string issued_by
        string remarks
        datetime created_at
        datetime updated_at
    }
```

### 2.4 공통/시스템 도메인 (System Domain)

```mermaid
erDiagram
    file_metadata ||--|| briefing_sheet : "documents"
    file_metadata ||--|| operation_flightplan : "documents"
    file_metadata ||--|| weight_balance : "documents"
    file_metadata ||--|| daily_operation_log : "documents"

    file_metadata {
        uuid id PK
        string file_name
        string file_path
        string file_type
        bigint file_size
        string content_hash
        string upload_status
        string document_type
        uuid uploaded_by_user_id FK
        datetime uploaded_at
        datetime created_at
        datetime updated_at
    }

    app_setting {
        uuid id PK
        string setting_key UK
        string setting_value
        string setting_type
        string description
        datetime updated_at
    }

    weather_cache {
        uuid id PK
        string location_code
        datetime request_time
        string weather_json
        string data_source
        datetime valid_until
        datetime created_at
    }

    system_event_log {
        uuid id PK
        string event_category
        string severity
        string source_table
        uuid source_id
        string title
        string description
        text old_value
        text new_value
        string ip_address
        string user_agent
        string action_by
        datetime action_at
        boolean is_read
        datetime read_at
        string target_users
        boolean is_deleted
    }

    transaction_log {
        uuid id PK
        string endpoint
        string target_id
        string action
        string user_id
        datetime time
        json context
    }
```

---

## 3. 엔티티 상세 명세

### 3.1 customer_company (거래처)

거래처 정보 (전세 예약 고객사, 법인/단체).

| 필드명                       | 타입         | 제약조건         | 설명                               |
| ---------------------------- | ------------ | ---------------- | ---------------------------------- |
| id                           | UUID         | PK               | 거래처 고유 ID                     |
| company_name                 | String       | UNIQUE, NOT NULL | 회사명                             |
| business_registration_number | String       | UNIQUE, NOT NULL | 사업자 등록번호                    |
| representative_name          | String       | -                | 대표자 성명                        |
| phone                        | String       | -                | 대표 연락처                        |
| email                        | String       | -                | 이메일 주소                        |
| headquarters_address         | String       | -                | 본사 주소                          |
| business_type                | String       | -                | 사업 분야                          |
| status                       | String(Enum) | NOT NULL         | 상태 (ACTIVE, SUSPENDED, INACTIVE) |
| created_at                   | DateTime     | NOT NULL         | 생성 일시                          |
| updated_at                   | DateTime     | NOT NULL         | 수정 일시                          |

### 3.2 reservation_contract (예약 계약)

전세 예약 계약 (기간 단위, 여러 스케줄을 묶음).

| 필드명              | 타입         | 제약조건                        | 설명                                                    |
| ------------------- | ------------ | ------------------------------- | ------------------------------------------------------- |
| id                  | UUID         | PK                              | 계약 고유 ID                                            |
| customer_company_id | UUID         | FK → customer_company, NOT NULL | 거래처 ID                                               |
| contract_number     | String       | UNIQUE, NOT NULL                | 계약 번호                                               |
| contract_type       | String(Enum) | NOT NULL                        | 계약 유형 (single_trip, package, monthly, custom)       |
| contract_start_date | Date         | NOT NULL                        | 계약 시작일                                             |
| contract_end_date   | Date         | NOT NULL                        | 계약 종료일                                             |
| status              | String(Enum) | NOT NULL                        | 상태 (DRAFT, CONFIRMED, EXECUTING, COMPLETED, CANCELED) |
| estimated_cost      | Decimal      | -                               | 예상 비용                                               |
| notes               | String       | -                               | 특수 요구사항 메모                                      |
| created_at          | DateTime     | NOT NULL                        | 생성 일시                                               |
| updated_at          | DateTime     | NOT NULL                        | 수정 일시                                               |

### 3.3 reservation_schedule (예약 스케줄) — ⚠️ **DEPRECATED (2026-04-23)**

> **이 테이블은 제거되었습니다.** `operation_schedule`(§3.11)로 병합.
> 엔드포인트 `/api/v1/reservation-schedules/*` 및 `/api/v1/reservation-contracts/{id}/schedules/*` 폐기, `ScheduleCreateFlatRequest`·`ScheduleFullResponse` 스키마 제거.
> reservation↔operation_schedule 연결 FK는 후속 작업 #5에서 추가 예정.

~~예약 계약 내 개별 운항편.~~ _(historical)_

| 필드명                    | 타입         | 제약조건                            | 설명                                                      |
| ------------------------- | ------------ | ----------------------------------- | --------------------------------------------------------- |
| id                        | UUID         | PK                                  | 예약 스케줄 고유 ID                                       |
| reservation_contract_id   | UUID         | FK → reservation_contract, NOT NULL | 계약 ID                                                   |
| operation_schedule_id     | UUID         | FK → operation_schedule             | 운항 스케줄 ID (실제 배차편)                              |
| estimated_departure       | DateTime     | NOT NULL                            | 예정 출발 시각                                            |
| estimated_arrival         | DateTime     | NOT NULL                            | 예정 도착 시각                                            |
| origin                    | String       | NOT NULL                            | 출발지 (헬리포트 코드)                                    |
| destination               | String       | NOT NULL                            | 목적지 (헬리포트 코드)                                    |
| estimated_passenger_count | Int          | -                                   | 예상 탑승 인원                                            |
| status                    | String(Enum) | NOT NULL                            | 상태 (PENDING, CONFIRMED, EXECUTING, COMPLETED, CANCELED) |
| created_at                | DateTime     | NOT NULL                            | 생성 일시                                                 |
| updated_at                | DateTime     | NOT NULL                            | 수정 일시                                                 |

### 3.4 customer_passenger (탑승객 마스터)

탑승객 마스터 (내·외부 인물 정보), soft delete 지원.

| 필드명                     | 타입         | 제약조건 | 설명                                                            |
| -------------------------- | ------------ | -------- | --------------------------------------------------------------- |
| id                         | UUID         | PK       | 탑승객 고유 ID                                                  |
| name                       | String       | NOT NULL | 성명                                                            |
| contact                    | String       | -        | 연락처                                                          |
| group                      | String(Enum) | NOT NULL | 그룹 (internal, external)                                       |
| consent_status             | String(Enum) | NOT NULL | 개인정보 동의 상태 (AGREED, PENDING, WITHDRAWN)                 |
| data_expiry_date           | Date         | -        | 데이터 만료일                                                   |
| profile_photo              | Bytea        | -        | 프로필 사진 binary (image/jpeg·png·webp, ≤5MB). 2026-05-13 신설 |
| profile_photo_content_type | String       | -        | 사진 MIME type. 2026-05-13 신설                                 |
| profile_photo_updated_at   | DateTime     | -        | 사진 최종 갱신 시각 (cache busting 키). 2026-05-13 신설         |
| deleted_at                 | DateTime     | -        | 소프트 삭제 시각 (NULL = 활성)                                  |
| created_at                 | DateTime     | NOT NULL | 생성 일시                                                       |
| updated_at                 | DateTime     | NOT NULL | 수정 일시                                                       |

### 3.5 flight_passenger_manifest (운항 탑승객 명단) — ⚠️ **DEPRECATED (2026-04-28)**

> **이 테이블은 제거되었습니다 (v2.2.0).** `operation_schedule.passengers[]` 임베디드 리스트로 통합되었습니다.
> 각 항목 구조: `{ customer_passenger_id, name_snapshot, contact_snapshot, seat_number, notes }`.
> 운항 시점의 스냅샷 의미는 `name_snapshot`/`contact_snapshot` 필드에 운항 당시 값을 복사 보존하는 방식으로 유지 (B-016).

### 3.6 aircraft_info (기체 정보)

기체 정보.

| 필드명                     | 타입         | 제약조건           | 설명                                                          |
| -------------------------- | ------------ | ------------------ | ------------------------------------------------------------- |
| id                         | UUID         | PK                 | 기체 고유 ID                                                  |
| registration_mark          | String       | UNIQUE, NOT NULL   | 등록부호 (HL####)                                             |
| aircraft_type              | String(Enum) | NOT NULL           | 기종 (AW139, H160 등)                                         |
| manufacturer               | String       | -                  | 제조사                                                        |
| year_of_manufacture        | Int          | -                  | 제조년도                                                      |
| max_passengers             | Int          | -                  | 최대 탑승 인원                                                |
| max_takeoff_weight         | Decimal      | -                  | 최대이륙중량 (kg)                                             |
| home_base_heliport_id      | String       | FK → heliport_info | 정박지 헬리포트 코드                                          |
| status                     | String(Enum) | NOT NULL           | 상태 (AVAILABLE, IN_FLIGHT, MAINTENANCE, GROUNDED)            |
| fuel_type                  | String       | -                  | 연료 종류 (Jet-A1 등)                                         |
| fuel_capacity              | Decimal      | -                  | 연료 용량 (L)                                                 |
| last_maintenance_date      | DateTime     | -                  | 마지막 정비일                                                 |
| next_maintenance_date      | DateTime     | -                  | 다음 정비 예정일                                              |
| notes                      | String       | -                  | 비고                                                          |
| profile_photo              | Bytea        | -                  | 기단 사진 binary (image/jpeg·png·webp, ≤5MB). 2026-05-13 신설 |
| profile_photo_content_type | String       | -                  | 사진 MIME type. 2026-05-13 신설                               |
| profile_photo_updated_at   | DateTime     | -                  | 사진 최종 갱신 시각 (cache busting 키). 2026-05-13 신설       |
| created_at                 | DateTime     | NOT NULL           | 생성 일시                                                     |
| updated_at                 | DateTime     | NOT NULL           | 수정 일시                                                     |

### 3.7 crew_member (승무원)

승무원 정보 (기장, 부기장, 기술진).

| 필드명                     | 타입         | 제약조건         | 설명                                                          |
| -------------------------- | ------------ | ---------------- | ------------------------------------------------------------- |
| id                         | UUID         | PK               | 승무원 고유 ID                                                |
| employee_number            | String       | UNIQUE, NOT NULL | 사원번호                                                      |
| name                       | String       | NOT NULL         | 성명                                                          |
| date_of_birth              | String       | -                | 생년월일                                                      |
| phone                      | String       | -                | 연락처                                                        |
| email                      | String       | -                | 이메일                                                        |
| address                    | String       | -                | 주소                                                          |
| license_type               | String(Enum) | NOT NULL         | 면허 종류 (ATPL, CPL, PPL 등)                                 |
| license_number             | String       | NOT NULL         | 면허 번호                                                     |
| license_expiry_date        | Date         | NOT NULL         | 면허 만료일                                                   |
| status                     | String(Enum) | NOT NULL         | 상태 (ACTIVE, ON_LEAVE, RETIRED)                              |
| total_flight_hours         | Int          | -                | 누적 비행 시간                                                |
| profile_photo              | Bytea        | -                | 얼굴 사진 binary (image/jpeg·png·webp, ≤5MB). 2026-05-13 신설 |
| profile_photo_content_type | String       | -                | 사진 MIME type. 2026-05-13 신설                               |
| profile_photo_updated_at   | DateTime     | -                | 사진 최종 갱신 시각 (cache busting 키). 2026-05-13 신설       |
| created_at                 | DateTime     | NOT NULL         | 생성 일시                                                     |
| updated_at                 | DateTime     | NOT NULL         | 수정 일시                                                     |

### 3.8 crew_experience (승무원 기종별 경력)

승무원 기종별 비행 경력 (자격 검증에 사용).

| 필드명               | 타입         | 제약조건                   | 설명                                      |
| -------------------- | ------------ | -------------------------- | ----------------------------------------- |
| id                   | UUID         | PK                         | 경력 레코드 ID                            |
| crew_member_id       | UUID         | FK → crew_member, NOT NULL | 승무원 ID                                 |
| aircraft_type        | String(Enum) | NOT NULL                   | 기종 (AW139, H160 등)                     |
| total_hours          | Int          | -                          | 해당 기종 누적 시간                       |
| total_landings       | Int          | -                          | 해당 기종 누적 착륙 회수                  |
| last_flight_date     | Date         | -                          | 마지막 운항 날짜                          |
| qualification_status | String(Enum) | NOT NULL                   | 자격 상태 (QUALIFIED, EXPIRED, SUSPENDED) |
| created_at           | DateTime     | NOT NULL                   | 생성 일시                                 |
| updated_at           | DateTime     | NOT NULL                   | 수정 일시                                 |

### 3.9 heliport_info (헬리포트)

헬리포트 (이·착륙장) 정보.

| 필드명          | 타입         | 제약조건         | 설명                                         |
| --------------- | ------------ | ---------------- | -------------------------------------------- |
| id              | String       | PK               | 헬리포트 코드 (UK)                           |
| heliport_code   | String       | UNIQUE, NOT NULL | 헬리포트 코드 (IATA 또는 자체)               |
| heliport_name   | String       | NOT NULL         | 헬리포트명                                   |
| heliport_type   | String(Enum) | NOT NULL         | 유형 (heliport, hospital, private, offshore) |
| status          | String(Enum) | NOT NULL         | 상태 (ACTIVE, INACTIVE)                      |
| address         | String       | -                | 주소                                         |
| latitude        | Decimal      | -                | 위도 (GPS)                                   |
| longitude       | Decimal      | -                | 경도 (GPS)                                   |
| elevation       | Decimal      | -                | 고도 (m)                                     |
| operating_hours | String       | -                | 운영 시간                                    |
| contact_phone   | String       | -                | 연락처 (전화)                                |
| contact_email   | String       | -                | 연락처 (이메일)                              |
| remarks         | String       | -                | 비고                                         |
| created_at      | DateTime     | NOT NULL         | 생성 일시                                    |
| updated_at      | DateTime     | NOT NULL         | 수정 일시                                    |

### 3.10 heliport_clearance (헬리포트 인가)

헬리포트 이·착륙 허가 이력.

| 필드명                    | 타입         | 제약조건                     | 설명                                   |
| ------------------------- | ------------ | ---------------------------- | -------------------------------------- |
| id                        | UUID         | PK                           | 인가 레코드 ID                         |
| heliport_info_id          | String       | FK → heliport_info, NOT NULL | 헬리포트 코드                          |
| clearance_date            | Date         | NOT NULL                     | 인가 날짜                              |
| clearance_type            | String(Enum) | NOT NULL                     | 인가 유형 (takeoff, landing, both)     |
| authorized_aircraft_types | String       | -                            | 허가 기종 (쉼표 구분)                  |
| valid_from                | DateTime     | NOT NULL                     | 유효 시작일시                          |
| valid_until               | DateTime     | NOT NULL                     | 유효 종료일시                          |
| clearance_status          | String(Enum) | NOT NULL                     | 인가 상태 (ACTIVE, EXPIRED, SUSPENDED) |
| issued_by                 | String       | -                            | 발급 기관                              |
| remarks                   | String       | -                            | 비고                                   |
| created_at                | DateTime     | NOT NULL                     | 생성 일시                              |
| updated_at                | DateTime     | NOT NULL                     | 수정 일시                              |

### 3.11 operation_schedule (운항 스케줄)

실제 운항 스케줄 (계약에서 확정되어 배차된 편). v2.2.0 부터 승무원 배정과 탑승객 명단을 임베디드 리스트로 보유.

| 필드명                  | 타입         | 제약조건                     | 설명                                                                                                                                           |
| ----------------------- | ------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| id                      | UUID         | PK                           | 운항 스케줄 고유 ID                                                                                                                            |
| reservation_contract_id | UUID         | FK → reservation_contract    | 예약 계약 ID (nullable, B-007 독립 생성 허용)                                                                                                  |
| aircraft_info_id        | UUID         | FK → aircraft_info, NOT NULL | 기체 ID                                                                                                                                        |
| origin_heliport_id      | String       | FK → heliport_info, NOT NULL | 출발지 헬리포트 코드                                                                                                                           |
| destination_heliport_id | String       | FK → heliport_info, NOT NULL | 목적지 헬리포트 코드                                                                                                                           |
| estimated_departure     | DateTime     | NOT NULL                     | 예정 출발 시각                                                                                                                                 |
| estimated_arrival       | DateTime     | NOT NULL                     | 예정 도착 시각                                                                                                                                 |
| estimated_flight_time   | Int          | -                            | 예정 비행 시간 (분)                                                                                                                            |
| actual_departure        | DateTime     | -                            | 실제 출발 시각 (ATD)                                                                                                                           |
| actual_arrival          | DateTime     | -                            | 실제 도착 시각 (ATA)                                                                                                                           |
| status                  | String(Enum) | NOT NULL                     | 운항 상태 (PENDING, PLANNED, CONFIRMED, IN_FLIGHT, FINISHED, CANCELED)                                                                         |
| fuel_departure          | Decimal      | -                            | 출발 시 연료량 (L)                                                                                                                             |
| fuel_arrival            | Decimal      | -                            | 도착 시 연료량 (L)                                                                                                                             |
| fuel_consumption        | Decimal      | -                            | 연료 소비량 (L)                                                                                                                                |
| delay_reason            | String       | -                            | 지연 사유                                                                                                                                      |
| passenger_count         | Int          | -                            | 탑승 인원                                                                                                                                      |
| notes                   | String       | -                            | 운항 기록 메모                                                                                                                                 |
| crew_assignments        | JSON Array   | -                            | 임베디드 승무원 배정 리스트. 항목: `{ crew_member_id (FK), role (pic/sic/crew), duty_notes }`. PIC 1건 필수(B-003), SIC 0~1건.                 |
| passengers              | JSON Array   | -                            | 임베디드 탑승객 스냅샷 리스트. 항목: `{ customer_passenger_id (FK), name_snapshot, contact_snapshot, seat_number, notes }`. B-016 스냅샷 보존. |
| created_at              | DateTime     | NOT NULL                     | 생성 일시                                                                                                                                      |
| updated_at              | DateTime     | NOT NULL                     | 수정 일시                                                                                                                                      |

### 3.12 operation_crew (운항 승무원 배정) — ⚠️ **DEPRECATED (2026-04-28)**

> **이 테이블은 제거되었습니다 (v2.2.0).** `operation_schedule.crew_assignments[]` 임베디드 리스트로 통합되었습니다.
> 각 항목 구조: `{ crew_member_id, role (pic/sic/crew), duty_notes }`.
> 비즈니스 규칙(B-001 ~ B-003): PIC 1건 필수, SIC 0~1건, 동일 시간대 중복 금지, 기종 한정자격(`crew_experience.qualification_status='QUALIFIED'`) 보유 필수.

### 3.13 operation_flightplan (비행 계획서)

비행 계획서 (FPL — 국제 양식 기반).

| 필드명                  | 타입         | 제약조건                          | 설명                                          |
| ----------------------- | ------------ | --------------------------------- | --------------------------------------------- |
| id                      | UUID         | PK                                | 비행계획 고유 ID                              |
| operation_schedule_id   | UUID         | FK → operation_schedule, NOT NULL | 운항 스케줄 ID                                |
| file_metadata_id        | UUID         | FK → file_metadata                | 파일 메타데이터 ID                            |
| fpl_identifier          | String       | -                                 | FPL 식별자                                    |
| departure_airfield      | String       | -                                 | 출발 비행장 (ICAO 코드)                       |
| destination_airfield    | String       | -                                 | 목적지 비행장 (ICAO 코드)                     |
| aircraft_type           | String(Enum) | NOT NULL                          | 기종                                          |
| proposed_departure_time | String       | -                                 | 제안 출발 시각 (UTC)                          |
| proposed_cruise_level   | String       | -                                 | 제안 순항 고도 (FL)                           |
| route                   | String       | -                                 | 비행 경로                                     |
| endurance_time          | Int          | -                                 | 내구 시간 (분)                                |
| alternate_airfield      | String       | -                                 | 대체 비행장                                   |
| remarks                 | String       | -                                 | 특수 비고                                     |
| status                  | String(Enum) | NOT NULL                          | 상태 (DRAFT, FILED, APPROVED, ACTIVE, CLOSED) |
| created_at              | DateTime     | NOT NULL                          | 생성 일시                                     |
| updated_at              | DateTime     | NOT NULL                          | 수정 일시                                     |

### 3.14 briefing_sheet (운항 브리핑 자료)

운항 브리핑 자료 (기상/NOTAM/지도 요약).

| 필드명                | 타입     | 제약조건                          | 설명                  |
| --------------------- | -------- | --------------------------------- | --------------------- |
| id                    | UUID     | PK                                | 브리핑 고유 ID        |
| operation_schedule_id | UUID     | FK → operation_schedule, NOT NULL | 운항 스케줄 ID        |
| weather_cache_id      | UUID     | FK → weather_cache                | 기상 캐시 ID          |
| file_metadata_id      | UUID     | FK → file_metadata                | 파일 메타데이터 ID    |
| weather_summary       | String   | -                                 | 기상 요약             |
| notam_summary         | String   | -                                 | NOTAM 요약            |
| route_summary         | String   | -                                 | 경로 요약 및 안내     |
| hazards_and_notes     | String   | -                                 | 위험 요소 및 주의사항 |
| created_at            | DateTime | NOT NULL                          | 생성 일시             |
| updated_at            | DateTime | NOT NULL                          | 수정 일시             |

### 3.15 weight_balance (중량 및 평형)

중량 및 평형 (W&B) — 이륙 안전 계산 (문서 형태).

| 필드명                | 타입         | 제약조건                          | 설명                                         |
| --------------------- | ------------ | --------------------------------- | -------------------------------------------- |
| id                    | UUID         | PK                                | W&B 고유 ID                                  |
| operation_schedule_id | UUID         | FK → operation_schedule, NOT NULL | 운항 스케줄 ID                               |
| file_metadata_id      | UUID         | FK → file_metadata                | 파일 메타데이터 ID                           |
| wb_document_number    | String       | -                                 | W&B 문서 번호                                |
| total_weight          | Decimal      | -                                 | 총 중량 (kg)                                 |
| center_of_gravity     | Decimal      | -                                 | 무게 중심 위치 (cm)                          |
| max_allowable_weight  | Decimal      | -                                 | 최대 허용 중량 (kg)                          |
| max_forward_cg        | Decimal      | -                                 | 최대 전방 CG (cm)                            |
| max_aft_cg            | Decimal      | -                                 | 최대 후방 CG (cm)                            |
| status                | String(Enum) | NOT NULL                          | 상태 (DRAFT, CALCULATED, APPROVED, EXECUTED) |
| calculated_at         | DateTime     | -                                 | 계산 일시                                    |
| created_at            | DateTime     | NOT NULL                          | 생성 일시                                    |
| updated_at            | DateTime     | NOT NULL                          | 수정 일시                                    |

### 3.16 daily_operation_log (일일 운항 로그)

일일 운항 로그 (하루 운항 실적 요약).

| 필드명               | 타입     | 제약조건           | 설명               |
| -------------------- | -------- | ------------------ | ------------------ |
| id                   | UUID     | PK                 | 로그 고유 ID       |
| operation_date       | Date     | UNIQUE, NOT NULL   | 기준 운항 날짜     |
| file_metadata_id     | UUID     | FK → file_metadata | 파일 메타데이터 ID |
| morning_duty_summary | String   | -                  | 아침 근무 요약     |
| day_duty_summary     | String   | -                  | 낮 근무 요약       |
| evening_duty_summary | String   | -                  | 저녁 근무 요약     |
| night_duty_summary   | String   | -                  | 야간 근무 요약     |
| weather_observations | String   | -                  | 기상 관찰사항      |
| notam_observations   | String   | -                  | NOTAM 관찰사항     |
| performance_notes    | String   | -                  | 운항 성과 기록     |
| created_at           | DateTime | NOT NULL           | 생성 일시          |
| updated_at           | DateTime | NOT NULL           | 수정 일시          |

### 3.17 weather_cache (기상 API 캐시)

외부 기상 API 응답 캐시.

| 필드명        | 타입     | 제약조건 | 설명                          |
| ------------- | -------- | -------- | ----------------------------- |
| id            | UUID     | PK       | 캐시 레코드 ID                |
| location_code | String   | NOT NULL | 위치 코드 (헬리포트 코드 등)  |
| request_time  | DateTime | NOT NULL | 요청 시각                     |
| weather_json  | Text     | NOT NULL | API 응답 JSON                 |
| data_source   | String   | -        | 데이터 출처 (기상청, AVWX 등) |
| valid_until   | DateTime | NOT NULL | 캐시 유효 기간                |
| created_at    | DateTime | NOT NULL | 생성 일시                     |

### 3.18 file_metadata (파일 메타데이터)

파일 메타데이터 (업로드 문서 정보).

| 필드명              | 타입         | 제약조건                             | 설명                                     |
| ------------------- | ------------ | ------------------------------------ | ---------------------------------------- |
| id                  | UUID         | PK                                   | 메타데이터 고유 ID                       |
| file_name           | String       | NOT NULL                             | 파일명                                   |
| file_path           | String       | NOT NULL                             | 저장 경로                                |
| file_type           | String       | NOT NULL                             | 파일 타입 (pdf, docx 등)                 |
| file_size           | BigInt       | NOT NULL                             | 파일 크기 (bytes)                        |
| content_hash        | String       | -                                    | 파일 해시값 (중복 방지)                  |
| upload_status       | String(Enum) | NOT NULL                             | 업로드 상태 (PENDING, COMPLETED, FAILED) |
| document_type       | String(Enum) | NOT NULL                             | 문서 종류 (briefing, fpl, wb, log)       |
| uploaded_by_user_id | UUID         | FK → (User 테이블, 인증 시스템 외부) | 업로드자 ID                              |
| uploaded_at         | DateTime     | NOT NULL                             | 업로드 일시                              |
| created_at          | DateTime     | NOT NULL                             | 생성 일시                                |
| updated_at          | DateTime     | NOT NULL                             | 수정 일시                                |

### 3.19 app_setting (시스템 설정)

시스템 설정 (관계 없음, 독립).

| 필드명        | 타입     | 제약조건         | 설명                                   |
| ------------- | -------- | ---------------- | -------------------------------------- |
| id            | UUID     | PK               | 설정 ID                                |
| setting_key   | String   | UNIQUE, NOT NULL | 설정 키 (구분값)                       |
| setting_value | String   | NOT NULL         | 설정 값                                |
| setting_type  | String   | -                | 설정 타입 (string, number, boolean 등) |
| description   | String   | -                | 설명                                   |
| updated_at    | DateTime | NOT NULL         | 수정 일시                              |

### 3.20 system_event_log (감사 로그 + 알림 통합)

감사 로그(audit) + 알림(notification) 통합 wide schema (관계 없음).

> BE swagger `SystemEventLog` (`src/types/api.ts:5074`) 기준. 2026-04-23 BE 가 audit-only 에서 알림 기능(`severity`, `is_read`, `read_at`, `target_users`)을 통합한 wide schema 로 확장. 본 표는 2026-05-21 BE 정합 갱신본.

| 필드명         | 타입     | 제약조건 | 설명                                                                                             |
| -------------- | -------- | -------- | ------------------------------------------------------------------------------------------------ |
| id             | UUID     | PK       | 로그 고유 ID                                                                                     |
| event_category | String   | -        | 이벤트 분류 (BE free-string. 예: SCHEDULE_STATUS_CHANGE / FLIGHT_HOURS_ACCRUED 등 — 미확정 enum) |
| severity       | String   | -        | 심각도 (INFO / WARN / ERROR / CRITICAL / DEBUG — `lib/status.ts:EVENT_SEVERITY` 매핑)            |
| source_table   | String   | -        | 변경된 entity 의 테이블명 (예: `operation_schedule`)                                             |
| source_id      | UUID     | -        | 변경된 entity 의 ID (FK 제약 없음 — soft 참조)                                                   |
| title          | String   | -        | 이벤트 요약 제목                                                                                 |
| description    | String   | -        | 이벤트 상세 설명                                                                                 |
| old_value      | Text     | -        | 변경 전 값 (JSON 또는 직렬화 문자열)                                                             |
| new_value      | Text     | -        | 변경 후 값 (JSON 또는 직렬화 문자열)                                                             |
| ip_address     | String   | -        | 클라이언트 IP                                                                                    |
| user_agent     | String   | -        | 클라이언트 User-Agent                                                                            |
| action_by      | String   | -        | 동작 수행 사용자 (JWT subject — Keycloak user id)                                                |
| action_at      | DateTime | -        | 이벤트 발생 시각                                                                                 |
| is_read        | Boolean  | -        | 읽음 여부 (알림 기능 — BE 측 사용자 범위는 협의 미확정)                                          |
| read_at        | DateTime | -        | 읽음 처리 시각                                                                                   |
| target_users   | String   | -        | 알림 대상 사용자 (직렬화 형식 미확정 — CSV / JSON / 단일 id 가능)                                |
| is_deleted     | Boolean  | -        | soft delete 플래그                                                                               |

**미확정 (BE 협의 대기)**:
- `event_category` enum 안정화 여부 (FE 의 `lib/status.ts` 는 free-string 으로 처리 중)
- `severity` 도메인 (현재 FE 는 INFO/WARN/ERROR/CRITICAL/DEBUG 가정)
- `is_read` / `read_at` 의 사용자 단위 (글로벌 vs 사용자별)
- `target_users` 직렬화 형식

### 3.21 transaction_log (트랜잭션 로그)

HTTP 트랜잭션 단위의 raw 로그 (endpoint × action × targetId, 관계 없음). system_event_log 가 의미 단위의 비즈니스 이벤트(event_category — 스케줄 상태 변경·비행시간 누적/감산·만료 경고 등) + 사용자 알림(severity/is_read/target_users) 까지 통합한 wide schema 인 반면, transaction_log 는 변경 endpoint 호출 자체를 raw 하게 적재하여 row 단위 변경 이력(history) 조회와 endpoint/action distinct 메타 조회를 지원한다.

| 필드명    | 타입         | 제약조건 | 설명                                          |
| --------- | ------------ | -------- | --------------------------------------------- |
| id        | UUID         | PK       | 로그 고유 ID                                  |
| endpoint  | String       | NOT NULL | 호출된 API endpoint (prefix 검색 대상)        |
| target_id | String       | -        | 대상 row 식별자 (UUID 또는 자연키 — string 단일화) |
| action    | String(Enum) | NOT NULL | HTTP method (POST, PUT, PATCH, DELETE)        |
| user_id   | String       | -        | 호출 사용자 ID                                |
| time      | DateTime     | NOT NULL | 호출 시각                                     |
| context   | JSON         | -        | 추가 컨텍스트 (자유 key/value)                |

**제공 endpoint**:

- `GET /api/v1/system/transaction-logs` — userId / endpoint prefix / action / time range 필터 검색
- `GET /api/v1/system/transaction-logs/history` — endpoint + targetId 기반 row 변경 이력 (action/userId 선택)
- `GET /api/v1/system/transaction-logs/endpoints` — 누적된 endpoint distinct 목록
- `GET /api/v1/system/transaction-logs/actions` — 사용 가능한 action enum 목록

---

## 4. 관계 명세

| 관계명                                               | 카디널리티   | 설명                                                                                                                          |
| ---------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| customer_company → reservation_contract              | 1 : \*       | 거래처는 여러 계약을 체결                                                                                                     |
| reservation_contract → operation_schedule            | 1 : \*       | **v2.2.0**: 계약 1건이 여러 운항편을 직접 보유 (`operation_schedule.reservation_contract_id`, nullable, B-007 독립 생성 허용) |
| ~~reservation_contract → reservation_schedule~~      | ~~1 : \*~~   | ⚠️ **제거됨 (v2.2.0)** — reservation_schedule 테이블 drop                                                                     |
| ~~reservation_schedule → operation_schedule~~        | ~~1 : 0..1~~ | ⚠️ **제거됨 (v2.2.0)** — 동일                                                                                                 |
| customer_passenger ↘ operation_schedule.passengers[] | _ : _        | **v2.2.0**: 임베디드 리스트 참조. 운항 시점 스냅샷 (name_snapshot/contact_snapshot 복사)                                      |
| ~~customer_passenger ↔ flight_passenger_manifest~~   | ~~_ : _~~    | ⚠️ **제거됨 (v2.2.0)** — 임베디드 통합                                                                                        |
| crew_member ↘ operation_schedule.crew_assignments[]  | _ : _        | **v2.2.0**: 임베디드 리스트 참조. 동일 시간대 중복 금지(B-002)                                                                |
| ~~operation_schedule → operation_crew~~              | ~~1 : \*~~   | ⚠️ **제거됨 (v2.2.0)** — 임베디드 통합                                                                                        |
| ~~crew_member → operation_crew~~                     | ~~1 : \*~~   | ⚠️ **제거됨 (v2.2.0)** — 임베디드 통합                                                                                        |
| operation_schedule → operation_flightplan            | 1 : 1        | 운항은 정확히 1개의 비행계획서 보유                                                                                           |
| operation_schedule → weight_balance                  | 1 : \*       | 운항은 여러 W&B 이력을 가질 수 있음                                                                                           |
| operation_schedule → briefing_sheet                 | 1 : 1        | 운항은 정확히 1개의 브리핑 자료 보유                                                                                          |
| operation_schedule → daily_operation_log             | \* : 1       | 여러 운항이 1일 로그에 속함                                                                                                   |
| aircraft_info → operation_schedule                   | 1 : \*       | 기체는 여러 운항에 배정                                                                                                       |
| crew_member → crew_experience                        | 1 : \*       | 승무원은 여러 기종별 경력 보유                                                                                                |
| heliport_info → heliport_clearance                   | 1 : \*       | 헬리포트는 여러 인가 이력 보유                                                                                                |
| heliport_info → operation_schedule (origin)          | 1 : \*       | 헬리포트는 여러 운항의 출발지                                                                                                 |
| heliport_info → operation_schedule (destination)     | 1 : \*       | 헬리포트는 여러 운항의 목적지                                                                                                 |
| weather_cache → briefing_sheet                      | \* : 0..1    | 기상 캐시는 브리핑에 참조될 수 있음                                                                                           |
| file_metadata ↔ 문서 엔티티                          | 1 : 1        | 각 문서(briefing_sheet, operation_flightplan, weight_balance, daily_operation_log)는 파일 메타데이터 1개 소유                |

---

## 5. 주요 비즈니스 규칙

### 5.1 승무원 배정 규칙

**규칙 B-001**: 기종 한정자격 보유 필수

- operation_schedule.crew_assignments[] 에 crew_member 를 추가할 때, 해당 crew_member 는 operation_schedule 의 기체 기종에 대한 crew_experience 레코드를 반드시 보유해야 함
- qualification_status 가 QUALIFIED 인 경우만 추가 가능

**규칙 B-002**: 시간대별 중복 배정 금지

- 동일 시간대(겹치는 estimated_departure ~ estimated_arrival)에 한 crew_member 가 여러 operation_schedule 의 crew_assignments[] 에 동시 등장할 수 없음

**규칙 B-003**: PIC 필수, SIC 선택

- operation_schedule.crew_assignments[].role 이 'pic' 인 항목은 운항마다 정확히 1건 필수
- operation_schedule.crew_assignments[].role 이 'sic' 인 항목은 선택 (0~1건)

### 5.2 항공기 배정 규칙

**규칙 B-004**: 상태 기반 배정 가능성

- aircraft_info.status가 AVAILABLE인 경우에만 operation_schedule 배정 가능
- MAINTENANCE, GROUNDED 상태의 항공기는 배정 불가

**규칙 B-005**: 시간대별 중복 배정 금지

- 동일 시간대(겹치는 estimated_departure ~ estimated_arrival)에 한 aircraft_info를 여러 operation_schedule에 배정할 수 없음

### 5.3 예약 → 스케줄 전환 규칙

**규칙 B-006**: Confirmed 상태에서만 스케줄 생성

- reservation_contract.status 가 CONFIRMED 일 때, 디스패처가 해당 계약에 연결된 operation_schedule 을 생성 가능
- operation_schedule.reservation_contract_id 로 계약-운항 관계 추적

**규칙 B-007**: 스케줄 독립 생성 허용

- operation_schedule 을 계약 없이 직접 생성할 수 있음 (reservation_contract_id = NULL)

**규칙 B-008**: 예약 취소 시 스케줄 상태 변경

- reservation_contract.status 가 CANCELED 로 전환되면, 연관된 모든 operation_schedule 은 CANCELED 상태로 변경

**규칙 B-009**: 모든 스케줄 완료 시 계약 자동 완료

- reservation_contract 에 연결된 모든 operation_schedule 이 FINISHED 가 되면, reservation_contract.status 는 자동으로 COMPLETED 로 전환 가능

### 5.4 운항 상태 전환 규칙

**규칙 B-010**: PENDING → PLANNED 자동 전환

- operation_schedule 생성 직후 상태는 PENDING
- aircraft_info_id 와 PIC(`crew_assignments[].role='pic'` 항목 1건) 가 모두 배정되면 자동으로 PLANNED 로 전환

**규칙 B-011**: PLANNED → CONFIRMED 조건부 전환

- PLANNED에서 CONFIRMED로 전환하려면 운항 허가(비행계획서 승인 등)가 완료되어야 함

**규칙 B-012**: ATD 기록 시 IN_FLIGHT 전환

- operation_schedule.actual_departure (ATD)가 기록되면 status는 자동으로 IN_FLIGHT로 전환

**규칙 B-013**: ATA 기록 시 FINISHED 전환

- operation_schedule.actual_arrival (ATA) 가 기록되면 status 는 자동으로 FINISHED 로 전환
- 이때 crew_assignments[] 의 PIC 및 SIC crew_member.total_flight_hours 자동 갱신 (실제 비행시간 = ATA - ATD)

**규칙 B-014**: 취소 상태 전환

- operation_schedule은 IN_FLIGHT 상태를 제외한 모든 상태에서 CANCELED로 전환 가능

### 5.5 탑승객 정보 관리 규칙

**규칙 B-015**: 탑승객 마스터는 원본 데이터 보유

- customer_passenger는 개인 정보의 원본
- soft delete 적용: deleted_at 필드로 논리적 삭제

**규칙 B-016**: 운항 탑승객 명단은 스냅샷 (임베디드)

- operation_schedule 생성/탑승 확정 시, 해당 운항의 탑승객을 operation_schedule.passengers[] 에 임베디드 항목으로 기록
- 각 항목은 customer_passenger_id 외에도 name_snapshot, contact_snapshot 을 함께 복사 보존
- 이후 customer_passenger 원본이 변경/삭제되어도 과거 운항 기록의 passengers[] 는 변경되지 않음 (규제 제출용 증거 자료)

**규칙 B-017**: 탑승객 정보 일관성

- operation_schedule.passengers[] 의 탑승객 목록은 운항 확정 시점에 reservation_contract 합의된 탑승객 리스트와 일치해야 함

### 5.6 헬리포트 운영 규칙

**규칙 B-018**: 비활성 헬리포트 차단

- heliport_info.status가 INACTIVE인 경우, 해당 헬리포트를 origin 또는 destination으로 사용하는 신규 예약/스케줄 생성 불가
- 기존 스케줄은 영향받지 않음

**규칙 B-019**: 인가 이력 검증

- operation_schedule 생성 시, origin과 destination의 heliport_clearance가 현재 유효한지 검증
- clearance_status=ACTIVE이고 valid_from ≤ now ≤ valid_until인 레코드 필수

### 5.7 데이터 무결성 규칙

**규칙 B-020**: 비행시간 자동 갱신

- operation_schedule.status 가 FINISHED 가 되면, crew_assignments[] 에 포함된 PIC 및 SIC 의 crew_member.total_flight_hours 에 실제 비행시간(actual_arrival - actual_departure) 을 추가

**규칙 B-021**: 일일 운항 로그 중복 방지

- daily_operation_log는 operation_date 필드가 UNIQUE
- 동일 날짜에 여러 로그 생성 불가 (수정만 가능)

**규칙 B-022**: 탑승객 데이터 만료

- customer_passenger.data_expiry_date가 경과하면, 자동 삭제 처리 또는 별도 아카이빙 가능

---

## 6. 데이터 타입 정의

### 열거형 (Enum)

**aircraft_type**

- AW139: 어그스타웨스트랜드 AW139
- H160: 에어버스 H160
- (조직에서 정의한 다른 기종 추가)

**crew_role** (operation_schedule.crew_assignments[].role)

- pic: Pilot in Command (기장)
- sic: Second in Command (부기장)
- crew: 일반 승무원/기술진

**license_type** (crew_member.license_type)

- ATPL: Airline Transport Pilot
- CPL: Commercial Pilot
- PPL: Private Pilot

**operation_status** (operation_schedule.status)

- PENDING: 생성 직후, 기본 상태
- PLANNED: 기장, 항공기 배정 완료
- CONFIRMED: 모든 허가 완료, 비행계획서 승인
- IN_FLIGHT: 실제 출발 완료 (ATD 기록)
- FINISHED: 도착 완료 (ATA 기록)
- CANCELED: 취소

**reservation_contract_type**

- single_trip: 편도 운항
- package: 패키지 (여러 운항)
- monthly: 월별 구독형
- custom: 사용자 정의

**reservation_contract_status**

- DRAFT: 초안
- CONFIRMED: 확정
- EXECUTING: 운항 진행 중
- COMPLETED: 완료
- CANCELED: 취소

**heliport_type**

- heliport: 공식 헬기장 (공항, 항공사 시설)
- hospital: 의료 시설 헬기장 (병원, 응급의료센터)
- private: 민간 시설 헬기장 (기업, 호텔)
- offshore: 해상 플랫폼 헬기장 (석유, 가스 시설)

**heliport_status**

- ACTIVE: 운영 중
- INACTIVE: 비활성

**aircraft_status**

- AVAILABLE: 운항 가능
- IN_FLIGHT: 운행 중
- MAINTENANCE: 정기/비정기 정비 중
- GROUNDED: 안전상 이유로 운항 금지

**crew_status**

- ACTIVE: 운항 가능
- ON_LEAVE: 휴가 중
- RETIRED: 퇴직

**qualification_status**

- QUALIFIED: 유효 자격
- EXPIRED: 자격 만료
- SUSPENDED: 자격 정지

**customer_group** (customer_passenger.group)

- internal: 내부 임직원
- external: 외부 고객

**consent_status**

- AGREED: 동의함
- PENDING: 대기 중
- WITHDRAWN: 철회함

**customer_company_status**

- ACTIVE: 계약 중
- SUSPENDED: 거래 중단
- INACTIVE: 비활성

**upload_status** (file_metadata.upload_status)

- PENDING: 업로드 진행 중
- COMPLETED: 완료
- FAILED: 실패

**document_type** (file_metadata.document_type)

FE 사용 기준 10종. PK 분류 (sync-api 2026-05-27 BE v0.61.2 — LOGBOOK 의 PK 가 `employeeNo` → `registrationNo` 로 전환):

- _scheduleId 키_: `FPL` / `WB` / `BRIEFING_SHEET` / `PASSENGER_MANIFEST` / `TAKEOFF_LANDING_PERMIT`
- _date 키_: `DAILY_FLIGHT_LOG`
- _employeeNo 키_: `FLIGHT_CAREER_CERTIFICATE` / `FLIGHT_EXPERIENCE_CERTIFICATE` / `FLIGHT_EXPERIENCE_RETENTION`
- _registrationNo 키_: `LOGBOOK` — pilot 단위에서 기단(항공기) 단위로 전환. `DocumentResponse.registrationNo` 정식 필드로 aircraft join.

> BE swagger enum 에 `CREW_INFO` 잔존 (endpoint path 는 이미 제거됨). FE 는 사용 안 함. BE 정리 시점에 enum 도 함께 제거 예정.

**event_category** (system_event_log.event_category)

BE free-string. FE 는 `lib/status.ts` 에서 받은 문자열을 그대로 표시. 관측된 값(미확정 enum):

- SCHEDULE_STATUS_CHANGE: 스케줄 상태 변경
- FLIGHT_HOURS_ACCRUED: 비행시간 누적
- FLIGHT_HOURS_REVERSED: 비행시간 감산
- CREW_LICENSE_EXPIRED_WARN: 면허 만료 경고
- CREW_MEDICAL_EXPIRED_WARN: 신체검사 만료 경고
- SCHEDULE_OVERDUE_WARN: 스케줄 지연 경고

**severity** (system_event_log.severity)

- INFO / WARN / ERROR / CRITICAL / DEBUG (FE `EVENT_SEVERITY` 매핑 — BE 도메인 확정 대기)

---

## 7. 중요 관계 시각화

### 7.1 예약에서 운항까지의 데이터 흐름

```
customer_company (거래처)
    ↓ (계약 체결)
reservation_contract (예약 계약, status: CONFIRMED)
    └─ → (디스패처가 계약 기반으로 운항편 직접 생성, B-006)
        operation_schedule (운항 스케줄, 1:N)
            ├─ origin/destination/estimated_departure/estimated_arrival (편 단위 정보)
            ├─ aircraft_info (기체 배정)
            ├─ crew_assignments[] (임베디드: PIC 필수, SIC/Crew 선택)
            ├─ passengers[] (임베디드 스냅샷: name_snapshot/contact_snapshot 복사)
            ├─ operation_flightplan (비행계획서)
            ├─ briefing_sheet (브리핑 자료)
            ├─ weight_balance (W&B 계산)
            │
            └─ → (실제 운항)
                actual_departure 기록 → status: IN_FLIGHT
                actual_arrival 기록 → status: FINISHED
                    └─ crew_assignments[] PIC/SIC 의 crew_member.total_flight_hours 자동 갱신
                    └─ reservation_contract.status: COMPLETED (계약 내 모든 편 FINISHED 시)
```

### 7.2 승무원 배정 데이터 흐름

```
crew_member (승무원)
    ├─ employee_number, name, license_type
    ├─ total_flight_hours (누적 시간)
    │
    ├─ crew_experience[] (기종별 경력)
    │   ├─ aircraft_type (자격 보유 기종)
    │   ├─ total_hours (기종별 누적 시간)
    │   └─ qualification_status (QUALIFIED 필수)
    │
    ├─ operation_schedule.crew_assignments[] 임베디드 항목으로 배정
    │   └─ { crew_member_id, role (PIC/SIC/CREW), duty_notes }
    │
    └─ operation_schedule.status=FINISHED 시
        └─ total_flight_hours 자동 갱신
```

### 7.3 헬리포트 및 항공기 관점

```
heliport_info (헬리포트)
    ├─ heliport_code, heliport_name
    ├─ status (ACTIVE/INACTIVE)
    │
    ├─ heliport_clearance[] (이·착륙 인가 이력)
    │   ├─ clearance_type (TAKEOFF, LANDING, BOTH)
    │   ├─ valid_from, valid_until
    │   └─ clearance_status (ACTIVE 필수)
    │
    ├─ operation_schedule의 origin
    └─ operation_schedule의 destination

aircraft_info (기체)
    ├─ registration_mark, aircraft_type
    ├─ home_base_heliport_id
    ├─ status (AVAILABLE 필수)
    │
    └─ operation_schedule에 배정
        ├─ 동일 시간대 중복 배정 금지
        └─ status변경에 따라 availability 제어
```

### 7.4 탑승객 관리 데이터 흐름

```
customer_passenger (탑승객 마스터, 원본 데이터)
    ├─ name, contact, group
    ├─ consent_status (AGREED/PENDING/WITHDRAWN)
    ├─ data_expiry_date
    └─ deleted_at (soft delete)

    ↓ (운항 시점에 임베디드 스냅샷 생성)

operation_schedule.passengers[] (운항 탑승객 명단, 임베디드 리스트)
    ├─ customer_passenger_id (원본 참조)
    ├─ name_snapshot, contact_snapshot (운항 당시 값 복사 보존)
    ├─ seat_number, notes
    └─ (스냅샷이므로 이후 원본 변경/삭제와 무관)
```

---

## 8. 제약조건 및 인덱스 전략

### 8.1 Unique Constraints

| 필드                         | 테이블               | 설명                |
| ---------------------------- | -------------------- | ------------------- |
| registration_mark            | aircraft_info        | 항공기 등록부호     |
| employee_number              | crew_member          | 승무원 사원번호     |
| heliport_code                | heliport_info        | 헬리포트 코드       |
| company_name                 | customer_company     | 거래처명            |
| business_registration_number | customer_company     | 사업자 등록번호     |
| contract_number              | reservation_contract | 계약 번호           |
| operation_date               | daily_operation_log  | 일일 로그 기준 날짜 |
| setting_key                  | app_setting          | 시스템 설정 키      |

### 8.2 Foreign Key Constraints

| 관계                                      | ON DELETE | 설명                                                                |
| ----------------------------------------- | --------- | ------------------------------------------------------------------- |
| reservation_contract → customer_company   | RESTRICT  | 고객사 삭제 시 계약 삭제 불가                                       |
| operation_schedule → reservation_contract | SET NULL  | **v2.2.0**: 계약 삭제 시 운항의 계약 참조만 제거 (운항 자체는 보존) |
| operation_flightplan → operation_schedule | CASCADE   | 운항 삭제 시 비행계획서 자동 삭제                                   |
| briefing_sheet → operation_schedule      | CASCADE   | 운항 삭제 시 브리핑 자동 삭제                                       |
| weight_balance → operation_schedule       | CASCADE   | 운항 삭제 시 W&B 자동 삭제                                          |
| daily_operation_log → operation_date      | -         | 날짜는 유니크하며 단일 레코드                                       |
| crew_experience → crew_member             | CASCADE   | 승무원 삭제 시 기종별 경력 자동 삭제                                |
| heliport_clearance → heliport_info        | CASCADE   | 헬리포트 삭제 시 인가 이력 자동 삭제                                |

> **v2.2.0 임베디드 리스트 무결성**: `operation_schedule.crew_assignments[].crew_member_id` / `operation_schedule.passengers[].customer_passenger_id` 는 임베디드 참조이므로 별도 FK 가 아니나, 애플리케이션 레이어에서 유효성 검증(존재·자격·중복) 필수. customer_passenger 는 soft delete 이므로 마스터가 삭제되어도 임베디드 스냅샷은 그대로 보존됨.

### 8.3 인덱스 전략

**성능 인덱스** (조회 최적화):

- aircraft_info.registration_mark (항공기 검색)
- aircraft_info.status (상태별 조회)
- crew_member.employee_number (승무원 검색)
- heliport_info.heliport_code (헬리포트 검색)
- customer_company.company_name (고객사 검색)
- reservation_contract.contract_number (계약 검색)
- reservation_contract.customer_company_id (고객별 계약 조회)
- operation_schedule.status (상태별 집계)
- operation_schedule.estimated_departure (시간 범위 조회)
- operation_schedule.aircraft_info_id (항공기별 스케줄)
- operation_schedule.origin_heliport_id, destination_heliport_id (노선별 조회)
- operation_schedule.reservation_contract_id (계약별 운항 조회)
- daily_operation_log.operation_date (날짜별 조회)

> **v2.2.0 임베디드 리스트 인덱스**: `operation_schedule.crew_assignments[].crew_member_id` / `operation_schedule.passengers[].customer_passenger_id` 는 임베디드 항목이므로 BE 가 사용하는 DB 엔진에 따라 별도 GIN/JSON 경로 인덱스 또는 보조 매핑 테이블 운영이 필요할 수 있음 — 승무원별/탑승객별 운항 이력 조회 성능 검증 후 결정.

---

## 9. 선택적 확장 엔티티

향후 비즈니스 요구사항에 따라 추가 가능:

### 9.1 aircraft_maintenance (항공기 정비 기록)

항공기 정기/비정기 정비 이력 관리.

```
aircraft_maintenance {
    id (PK, UUID)
    aircraft_info_id (FK)
    maintenance_type (routine, repair, inspection)
    maintenance_date (Date)
    description (String)
    cost (Decimal)
    completed_at (DateTime)
}
```

### 9.2 flight_cost (운항 비용)

운항별 상세 비용 내역.

```
flight_cost {
    id (PK, UUID)
    operation_schedule_id (FK)
    cost_type (fuel, crew, rental, maintenance)
    amount (Decimal)
    currency (String)
    cost_date (Date)
}
```

---

## 10. 마이그레이션 및 배포 고려사항

### 10.1 스키마 버전 관리

1. **초기 데이터 로드**: aircraft_info, heliport_info, crew_member, customer_company 등 마스터 데이터 먼저 로드
2. **운영 데이터 이행**: 기존 시스템의 예약/운항 데이터를 새 구조로 변환 — reservation_schedule 데이터는 operation_schedule 로 1:1 이행, flight_passenger_manifest 데이터는 operation_schedule.passengers[] 임베디드로 이행 (이행 시점에 customer_passenger 로부터 name/contact 를 snapshot 으로 복사), operation_crew 데이터는 operation_schedule.crew_assignments[] 로 이행
3. **임베디드 스냅샷 보존**: passengers[].name_snapshot/contact_snapshot 이 이행 시점 마스터 값을 정확히 복사했는지 검증
4. **관계 검증**: 모든 FK 관계 및 제약조건 검증

### 10.2 배포 순서

1. **스키마 생성**: 모든 테이블 및 인덱스 생성 (롤백 계획 수립)
2. **마스터 데이터**: aircraft_info, heliport_info, crew_member, customer_company 로드
3. **운영 데이터**: reservation_contract, operation_schedule (crew_assignments[]/passengers[] 임베디드 포함) 이행
4. **문서 데이터**: operation_flightplan, briefing_sheet, weight_balance, daily_operation_log 이행
5. **검증 및 테스트**: FK, UNIQUE 제약 검증 및 비즈니스 규칙 테스트, 임베디드 스냅샷 무결성 검증

### 10.3 검증 체크리스트

- [ ] v2.2.0 기준 17개 테이블 생성 완료 (reservation_schedule / flight_passenger_manifest / operation_crew 제외)
- [ ] PK, UK, FK 모두 정의 완료
- [ ] operation_schedule.crew_assignments / passengers JSON 컬럼 정의 및 검증 로직 구현
- [ ] NOT NULL 제약 정확함
- [ ] ON DELETE 정책 설정 완료
- [ ] 모든 인덱스 생성 완료
- [ ] 마스터 데이터 로드 완료
- [ ] FK 관계 검증 (무결성 확인)
- [ ] 이력 데이터 마이그레이션 완료
- [ ] 기존 시스템과의 데이터 매핑 검증
- [ ] 백업 및 롤백 계획 수립

---

## 11. 참고 자료

- [도메인 정의서](./1-domain-definition.md) — 엔티티 상세 정의 및 비즈니스 규칙
- [PRD](./2-prd.md) — 제품 요구사항 및 기술 스택
- [프로젝트 구조](./4-project-structure.md) — 코드 구조 및 구현 원칙
- [실행계획](./7-execution-plan.md) — Phase 별 백엔드 API 연동 체크리스트 및 진행 상황 (구 `100-backend-sync.md` 통합)
- [도메인 관계 가이드 (FE 상세 폼 참조)](./10-domain-relations.md) — 본 ERD를 바탕으로 예약/운항/자원 관계·상태 전환·UX 체크포인트를 추린 FE 개발 참조 요약본

---

**문서 제어**

| 항목             | 내용                |
| ---------------- | ------------------- |
| 최종 검토일      | 2026-04-28          |
| 다음 검토 예정일 | 백엔드 구현 완료 후 |
| 담당자           | junghoon            |
| 승인 상태        | 진행 중             |
