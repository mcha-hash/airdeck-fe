# AirDeck ERD (Entity Relationship Diagram)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 2.10.0     |
| 작성일      | 2026-04-20 |
| 최종 수정일 | 2026-08-03 |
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
| 2.5.0 | 2026-06-11 | junghoon | **전면 갱신** — PK 비즈니스 키 완성(registration_no/employee_no/business_no/email/heliport_code/contract_no), operation_schedule → `operational_schedule` 테이블명, crew_assignments/passengers → JSONB embed (CrewResponse/SchedulePassengerEntry), crew role PIC/SIC/MECHANIC (소문자 폐기), 문서 엔티티 1:N+version 이력(fplId/wbId/briefingSheetId는 합성 필드), daily_operation_log 필드 전면 갱신(morning/day/evening/night_duty_summary 폐기, totalFlights/completedFlights/cancelledFlights/delayedFlights/totalFlightTime/totalPassengers/totalFuelConsumed/weatherSummary/issues/remarks/dutyDispatcher/dutyManager/standbyCrew/notamInfo/handoverNotes 신설). 신규 엔티티 추가: military_permit(permitNo PK)/waypoint(waypointCode PK)/ops_clearance(clearanceNo PK)/project_issue(UUID PK). SchedulePassengerEntry 필드 정합(passengerId/passengerName/passengerWeight/baggageWeight/seatNo/boardingStatus), CrewResponse 역할 enum 정합(PIC/SIC/MECHANIC). |
| 2.6.0 | 2026-06-11 | junghoon | BE swagger sync (2026-06-11) — project_issue 엔티티 완전 제거, vip_type 신규 엔티티 추가(PK=code 자연키, customer_passenger FK), operational_schedule divert 필드 추가(divertedYn/divertReason, PATCH /operational-schedules/{id}/divert endpoint), customer_passenger vip_type FK 추가, document_type enum AIRWORTHINESS_CERTIFICATE 추가(감항증명서, 11종 합계). |
| 2.7.0 | 2026-06-23 | junghoon | BE swagger sync (2026-06-23) — operational_schedule 에 `flight_rule`(I/V/Y/Z, ICAO FPL Field 8, flightplan.flight_rules 동기화 소유처)·`flight_type`(FERRY/NORMAL, W&B 수하물 기본값 기준) 신규, passenger_count 의미 명확화(passenger_list 자동 카운트 정본 + manual override). §3.10 표·mermaid 동시 갱신. 그 외(ERD 미모델링): enum 통합 카탈로그 endpoint(`/api/v1/enums`, 개별 flight-rules endpoint deprecated), crew duty-time/flight-duty-time/duty-limits(FDP) endpoint, route_segment_defaults 신규 엔티티(CRUD+lookup), heliports/types·crew-members/roles 옵션 endpoint — 후속 개정에서 §3.x 모델링 검토. tsc 0(non-breaking, 삭제 스키마 0). |
| 2.8.0 | 2026-07-07 | junghoon | **BE swagger sync (2026-07-07)** — 신규 엔티티 2종: operational_flight_plan(OFP/Trip, id/ofpNo/revision/releasedAt/confirmedAt/dispatcherId/picId/aircraftRegNo/picConfirmed/mel/remarks/version/latestVersion/rejectedAt/rejectReason/rejectedBy/scheduleIds[]/legs[]/members[]), route_segment_defaults(id/departureHeliportCode/arrivalHeliportCode/defaultFuelKg/remark). operational_schedule 필드 추가: tripId/legSequence/isTerminalLeg/restStartAt/restEndAt/engineOn/engineOff/dutyReportTime/briefingTime/crewFlightMinutes/flightDutyMinutes/dutyMinutes. crew_member 필드 추가: availableMission[]/hatecrew[]/ratedAircraftTypes[]. crew_list JSONB 임베디드 필드: mission/dutyLimit(nested). daily_operation_log Tier1 필드 추가(총 7종): dispatcherShifts/flightCrewRoster/regularRouteNotes/trainingCheckNotes/charterNotes/departureWeather/enrouteDestWeather. heliport_info 필드 3종 신규: heliportType(enum), heliportSubtype(enum), heliportForm(enum). document_type enum OFP 추가(12종). DocumentResponse ofpId FK 추가. §3.x 표·mermaid·§6 enum 동시 갱신. |
| 2.9.0 | 2026-07-30 | junghoon | **BE swagger sync (2026-07-30)** — document_type enum 5종 추가(12종 → 17종): OFF_AIRPORT_LANDING_PERMIT(장외 이착륙장 허가, PK=heliportCode 신설) / OPERATING_LIMITATIONS(운용한계지정서) / NOISE_CERTIFICATE(소음증명서) / REGISTRATION_CERTIFICATE(항공기 등록증명서) / RADIO_STATION_LICENSE(무선국 허가증) — 뒤 4종은 PK=registrationNo(기단 단위). DocumentResponse 에 `heliportCode` FK 필드 추가(heliport_info.heliport_code). type 별 CRUD·list·file endpoint 4종씩 총 20개 신설. 그 외(ERD 미모델링): `/external/*` 4종 폐기 → `/aip/*` 이관(`/external/weather` → `/aip/metar/{icao}`·`/aip/taf/{icao}`, `/external/notam` → `/aip/notam`, `/external/sunrise-sunset` → `/aip/sunrise-sunset`, `/external/fpl/submit` 제거), 삭제 스키마 5종(WeatherResponse/NotamResponse/NotamItem/FplSubmitRequest/FplSubmitResponse), 신규 스키마 2종(AipTaf/AipSourceHealthResponse), TAF 수집 endpoint 3종·`/aip/sources`(수집원 UP/DOWN 헬스) 신설. document·file_metadata 엔티티는 ERD 미모델링 상태라 §3.x 표 변경 없음(§6 enum 만 갱신). |
| 2.9.1 | 2026-07-30 | junghoon | **BE swagger sync (2026-07-30, 당일 2차)** — document_type `HELIPORT_LANDING_PERMIT` → **`OFF_AIRPORT_LANDING_PERMIT`** 로 rename (endpoint path 도 `/documents/heliport-landing-permit` → `/documents/off-airport-landing-permit` 4종 동시 변경). PK 는 `heliportCode` 로 **불변**. FE 는 자체 문자열 유니온(`DocumentType`)으로 path 를 조립해 **tsc 로는 안 잡히는 silent 404** 였고, 전 참조를 일괄 치환했다(라우트 디렉터리·서브내비·사이드바 href 포함). 그 외(ERD 미모델링): `POST /aip/notam/route` 신설 — 비행 순서 지점 목록(출발→경유→도착)을 받아 경로에 저촉되는 NOTAM 만 판정해 반환(회랑 기본 30NM·시간대 겹침·항로 영향 3조건). 신규 스키마 3종(NotamRouteRequest/NotamRouteResponse/Point). FE 미연동. |
| 2.10.0 | 2026-08-03 | junghoon | **BE swagger sync (v0.175.0~0.176 계열)** — operational_schedule 신규 7필드: 이착륙 수행자 4종(takeoffBy/takeoffCount/landingBy/landingCount) + 운항관리사 허가 3종(dispatchApproved/dispatchApprovedAt/dispatchApprovedBy). 이착륙 수행자는 승무원 자격유지(currency) 카운트 원천. 운항관리사 허가는 Engine On/Off 입력·ATD/ATA 정정의 게이트. 신규 endpoint 2종: PATCH /operational-schedules/{scheduleId}/dispatch-approval(운항관리사 허가), PATCH /operational-schedules/{scheduleId}/operation(시각·수행자·연료·지연사유 통합 기록). 검증 에러코드 6종 신규(SCH_033~038). §3.10 표·mermaid·§6 enum 동시 갱신. |

---

## 1. 전체 ERD 개요

다음은 AirDeck 시스템의 모든 엔티티와 관계를 포함한 전체 Entity Relationship Diagram입니다.

```mermaid
erDiagram
    %% 영업/계약 도메인
    customer_company ||--o{ reservation_contract : "makes"
    reservation_contract ||--o{ operational_schedule : "produces"
    customer_passenger }o..o{ operational_schedule : "boards (passenger_list JSONB)"

    %% 운항 도메인
    operational_flight_plan ||--o{ operational_schedule : "contains_legs (1:N)"
    operational_schedule ||--o{ operational_flight_plan : "belongs_to_ofp (FK tripId, nullable)"
    operational_schedule ||--o{ flightplan : "has (1:N + version)"
    operational_schedule ||--o{ weight_balance : "documents (1:N + version)"
    operational_schedule ||--o{ briefing_sheet : "has (1:N + version)"
    operational_schedule }o--|| daily_operation_log : "belongs_to"
    weather_cache ||--o{ briefing_sheet : "references"

    %% 자원 도메인
    aircraft_info ||--o{ operational_schedule : "operates"
    crew_member ||--o{ crew_experience : "has"
    crew_member }o..o{ operational_schedule : "assigned (crew_list JSONB)"
    heliport_info ||--o{ clearance : "grants"
    heliport_info ||--o{ operational_schedule : "origin"
    heliport_info ||--o{ operational_schedule : "destination"
    heliport_info ||--o{ military_permit : "permits"
    heliport_info ||--o{ route_segment_defaults : "departure_point"
    heliport_info ||--o{ route_segment_defaults : "arrival_point"
    waypoint ||--o{ military_permit : "sequence"

    %% 운항 허가
    operational_schedule ||--o{ ops_clearance : "authorizes"
    
    %% VIP 타입
    vip_type ||--o{ customer_passenger : "categorizes"

    %% 독립 엔티티 (관계 없음): app_setting, system_event_log, transaction_log
```

---

## 2. 도메인별 ERD

### 2.1 영업/계약 도메인 (Sales Domain)

```mermaid
erDiagram
    customer_company ||--o{ reservation_contract : "makes"
    reservation_contract ||--o{ operational_schedule : "produces"
    customer_passenger }o..o{ operational_schedule : "boards (passenger_list JSONB)"
    vip_type ||--o{ customer_passenger : "categorizes"

    vip_type {
        string code PK
        string name
        string description
    }

    customer_company {
        string business_no PK
        string id "호환 shim (= business_no)"
        string company_name UK
        string ceo_name
        string address
        string phone
        string email
        string contact_person
        string contact_phone
        string category
        string status
        datetime created_at
        datetime updated_at
    }

    reservation_contract {
        string contract_no PK
        string id "호환 shim (= contract_no)"
        string company_id FK
        string contract_type
        date start_date
        date end_date
        string status
        string contact_person
        string contact_phone
        string contact_category
        string purpose
        string region
        string internal_external
        int passenger_count
        string memo
        datetime created_at
        datetime updated_at
    }

    customer_passenger {
        string email PK
        string id "호환 shim (= email)"
        string company_id FK
        string vip_type FK "nullable"
        string passenger_name
        string name_en
        date birth_date
        string gender
        string nationality
        string id_type
        string id_number
        string phone
        int weight_kg
        int accumulated_flight_hours
        string emergency_contact
        string emergency_phone
        string position
        string address
        string internal_external
        string privacy_consent
        date privacy_expiry_date
        string memo
        datetime created_at
        datetime updated_at
    }
```

### 2.2 운항 도메인 (Operations Domain)

```mermaid
erDiagram
    operational_flight_plan ||--o{ operational_schedule : "contains_legs (1:N)"
    operational_schedule ||--o{ operational_flight_plan : "belongs_to_ofp (FK tripId, nullable)"
    operational_schedule ||--o{ flightplan : "has (1:N + version)"
    operational_schedule ||--o{ weight_balance : "documents (1:N + version)"
    operational_schedule ||--o{ briefing_sheet : "has (1:N + version)"
    operational_schedule }o--|| daily_operation_log : "belongs_to"
    aircraft_info ||--o{ operational_schedule : "operates"
    heliport_info ||--o{ operational_schedule : "origin"
    heliport_info ||--o{ operational_schedule : "destination"
    heliport_info ||--o{ route_segment_defaults : "departure_point"
    heliport_info ||--o{ route_segment_defaults : "arrival_point"
    reservation_contract ||--o{ operational_schedule : "produces"
    weather_cache ||--o{ briefing_sheet : "references"

    operational_flight_plan {
        uuid id PK
        string ofp_no
        string revision
        datetime released_at
        datetime confirmed_at
        string dispatcher_id
        string pic_id
        string aircraft_reg_no
        boolean pic_confirmed
        string mel
        string remarks
        int version
        int latest_version
        datetime rejected_at
        string reject_reason
        string rejected_by
        string created_by
        datetime created_at
        datetime updated_at
    }

    route_segment_defaults {
        uuid id PK
        string departure_heliport_code FK "heliportCode"
        string arrival_heliport_code FK "heliportCode"
        int default_fuel_kg
        string remark
        datetime created_at
        datetime updated_at
    }

    operational_schedule {
        uuid id PK
        string schedule_no
        uuid trip_id FK "operational_flight_plan (nullable)"
        int leg_sequence "Trip 내 순번 (nullable)"
        boolean is_terminal_leg "Trip 마지막 leg 여부"
        string aircraft_id FK "registrationNo"
        string departure_heliport_id FK "heliportCode"
        string arrival_heliport_id FK "heliportCode"
        string reservation_contract_id FK "contractNo (nullable)"
        date flight_date
        time etd
        time eta
        time atd
        time ata
        time engine_on
        time engine_off
        time duty_report_time
        time briefing_time
        int flight_time_minutes
        int crew_flight_minutes
        int flight_duty_minutes
        int duty_minutes
        string status
        string cancel_reason
        decimal departure_fuel
        decimal arrival_fuel
        decimal fuel_consumed
        boolean delay_yn
        string delay_reason
        boolean diverted_yn "회항 여부"
        string divert_reason "회항 사유"
        string flight_rule "I/V/Y/Z"
        string flight_type "FERRY/NORMAL"
        int passenger_count
        string callsign
        string route_description
        string memo
        jsonb crew_list "임베디드: CrewResponse[]. role/mission/dutyLimit 포함"
        jsonb passenger_list "임베디드: SchedulePassengerEntry[]. cabinZone(FWD/MID/AFT) 추가"
        string created_by
        int version_no
        datetime created_at
        datetime updated_at
    }

    flightplan {
        uuid id PK
        uuid schedule_id FK
        int version
        string flight_rules
        string flight_type
        string departure_aerodrome
        time departure_time
        string departure_alternate
        string cruising_speed
        string cruising_level
        string route
        string destination_aerodrome
        string total_eet
        string alternate_aerodrome
        string second_alternate
        date dof
        string operator
        string reg_mark
        string selcal_code
        string other_info
        string endurance
        int persons_on_board
        string emergency_equipment
        string pilot_in_command
        string sar_time
        string remarks
        string supplementary_info
        int takeoff_fuel
        int enroute_fuel
        int reserve_fuel
        int final_reserve_fuel
        int diversion_fuel
        datetime created_at
        datetime updated_at
    }

    briefing_sheet {
        uuid id PK
        uuid schedule_id FK
        uuid weather_cache_id FK
        int version
        string briefing_no
        string weather_info
        string notam_info
        string route_info
        string risk_assessment
        string crew_briefing
        string passenger_briefing
        string special_instructions
        string risk_level
        string document_paths
        string briefed_by
        datetime briefed_at
        string approved_by
        string heliport_status_snapshot
        boolean fuel_availability
        string aircraft_status
        string pic_id
        boolean pic_confirmed
        datetime created_at
        datetime updated_at
    }

    weight_balance {
        uuid id PK
        uuid schedule_id FK
        int version
        string aircraft_type
        string reg_no
        string seat_config
        int max_gross_weight_kg
        int max_gross_weight_lb
        jsonb load
        jsonb snapshot
        jsonb result
        string calculated_by
        string wb_status
        datetime created_at
        datetime updated_at
    }

    daily_operation_log {
        uuid id PK
        date log_date UK
        uuid schedule_id FK
        int version
        int total_flights
        int completed_flights
        int cancelled_flights
        int delayed_flights
        decimal total_flight_time
        int total_passengers
        decimal total_fuel_consumed
        string weather_summary
        string issues
        string remarks
        string duty_dispatcher
        string duty_manager
        string standby_crew
        string notam_info
        string handover_notes
        string dispatcher_shifts "신규 Tier1"
        string flight_crew_roster "신규 Tier1"
        string regular_route_notes "신규 Tier1"
        string training_check_notes "신규 Tier1"
        string charter_notes "신규 Tier1"
        string departure_weather "신규 Tier1"
        string enroute_dest_weather "신규 Tier1"
        string created_by
        string updated_by
        datetime created_at
        datetime updated_at
    }
```

### 2.3 자원 도메인 (Resource Domain)

```mermaid
erDiagram
    aircraft_info ||--o{ operational_schedule : "operates"
    crew_member ||--o{ crew_experience : "has"
    crew_member }o..o{ operational_schedule : "assigned (crew_list JSONB)"
    heliport_info ||--o{ clearance : "grants"
    heliport_info ||--o{ operational_schedule : "serves"
    heliport_info ||--o{ military_permit : "permits"
    heliport_info ||--o{ route_segment_defaults : "departure_point"
    heliport_info ||--o{ route_segment_defaults : "arrival_point"
    waypoint ||--o{ military_permit : "sequence"

    aircraft_info {
        string registration_no PK
        string id "호환 shim (= registration_no)"
        string aircraft_type
        string aircraft_model
        string manufacturer
        string serial_no
        date manufacture_date
        int max_passenger
        decimal max_weight_kg
        decimal empty_weight_kg
        decimal fuel_capacity_liter
        int cruise_speed_kt
        int range_nm
        decimal empty_weight_cg
        decimal cg_forward_limit
        decimal cg_aft_limit
        decimal max_zero_fuel_weight
        decimal max_landing_weight
        date registration_expiry
        date insurance_expiry
        date airworthiness_expiry
        date inspection_expiry
        string aoc_no
        string status
        decimal total_flight_hours
        string memo
        datetime created_at
        datetime updated_at
    }

    crew_member {
        string employee_no PK
        string id "호환 shim (= employee_no)"
        string crew_name
        string name_en
        string crew_role
        string[] available_mission "수행 가능 임무 목록"
        string[] hate_crew "언매칭 승무원 employee_no[]"
        string[] rated_aircraft_types "담당 기종 목록"
        string license_type
        string license_no
        date license_expiry
        date medical_expiry
        string phone
        string email
        date birth_date
        decimal total_flight_hours
        string status
        string user_id FK
        date hire_date
        datetime deleted_at
        string deactivate_reason
        string activate_reason
        int weight_kg
        string member_type
        string company
        datetime created_at
        datetime updated_at
    }

    crew_experience {
        uuid id PK
        string crew_member_id FK
        string aircraft_type
        string experience_type
        string organization
        date start_date
        date end_date
        decimal flight_hours
        string description
        boolean verified
        int landing_count
        string mission_flight_hours
        string status
        datetime created_at
        datetime updated_at
    }

    heliport_info {
        string heliport_code PK
        string id "호환 shim (= heliport_code)"
        string heliport_name
        string heliport_type "enum: REGISTERED/OFF_AIRPORT"
        string heliport_subtype "enum: PUBLIC/PRIVATE/HOSPITAL/MILITARY (신규)"
        string heliport_form "enum: SURFACE/ROOFTOP/OFFSHORE (신규)"
        string icao_code
        string region
        string address
        decimal latitude
        decimal longitude
        decimal elevation_ft
        string contact_phone
        string operating_hours
        string status
        decimal radius_nm
        string surface_type
        decimal max_weight_ton
        boolean fuel_available
        boolean night_ops
        boolean obstacle_free
        string memo
        datetime created_at
        datetime updated_at
    }

    clearance {
        uuid id PK
        string heliport_id FK
        int sequence_no
        string clearance_type
        string clearance_no
        string issuer_company
        date valid_from
        date valid_to
        string document_path
        string memo
        string created_by
        string aircraft_type
        datetime created_at
        datetime updated_at
    }

    military_permit {
        string permit_no PK
        string departure_heliport_id FK
        string arrival_heliport_id FK
        string waypoint_sequence "배열: waypointCode[]"
        string issuing_authority
        date valid_from
        date valid_to
        string status
        string document_path
        datetime created_at
        datetime updated_at
    }

    waypoint {
        string waypoint_code PK
        string waypoint_name
        decimal latitude
        decimal longitude
        datetime created_at
        datetime updated_at
    }
```

### 2.4 공통/시스템 도메인 (System Domain)

```mermaid
erDiagram
    operational_schedule ||--o{ ops_clearance : "authorizes"

    ops_clearance {
        string clearance_no PK
        uuid schedule_id FK
        string approver
        date valid_from
        date valid_to
        string status
        string memo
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
        string icao_code
        string data_type
        string raw_text
        datetime observed_at
        datetime fetched_at
        datetime expires_at
        boolean is_deleted
        datetime deleted_at
        string deleted_by
        datetime created_at
        datetime updated_at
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
        datetime created_at
    }

    transaction_log {
        uuid id PK
        string endpoint
        string target_id
        string action
        string user_id
        datetime time
        jsonb context
    }
```

---

## 3. 엔티티 상세 명세

### 3.1 customer_company (거래처)

거래처 정보 (전세 예약 고객사, 법인/단체).

| 필드명                | 타입         | 제약조건         | 설명                               |
| -------------------- | ------------ | ---------------- | ---------------------------------- |
| business_no          | String       | PK, UNIQUE       | 사업자 등록번호                    |
| id                   | String       | -                | 호환 shim (= business_no)          |
| company_name         | String       | NOT NULL         | 회사명                             |
| ceo_name             | String       | -                | 대표자 성명                        |
| address              | String       | -                | 본사 주소                          |
| phone                | String       | -                | 대표 연락처                        |
| email                | String       | NOT NULL         | 이메일 주소                        |
| contact_person       | String       | -                | 담당자명                           |
| contact_phone        | String       | -                | 담당자 연락처                      |
| category             | String       | -                | 고객사 분류                        |
| status               | String(Enum) | NOT NULL         | 상태 (ACTIVE, SUSPENDED, INACTIVE) |
| memo                 | String       | -                | 메모                               |
| created_at           | DateTime     | NOT NULL         | 생성 일시                          |
| updated_at           | DateTime     | NOT NULL         | 수정 일시                          |

### 3.2 reservation_contract (예약 계약)

전세 예약 계약 (기간 단위, 여러 스케줄을 묶음).

| 필드명                  | 타입         | 제약조건                        | 설명                                      |
| ----------------------- | ------------ | ------------------------------- | ----------------------------------------- |
| contract_no            | String       | PK, UNIQUE, NOT NULL            | 계약 번호                                 |
| id                      | String       | -                               | 호환 shim (= contract_no)                 |
| company_id             | String       | FK → customer_company, NOT NULL | 고객사 자연키 (business_no)               |
| contract_type          | String       | -                               | 계약 유형 (CHARTER, 자유 입력)            |
| status                 | String(Enum) | NOT NULL                        | 상태 (DRAFT, CONFIRMED, EXECUTING, COMPLETED, CANCELED) |
| start_date             | Date         | NOT NULL                        | 계약 시작일                               |
| end_date               | Date         | NOT NULL                        | 계약 종료일                               |
| contact_person         | String       | -                               | 담당자명                                  |
| contact_phone          | String       | -                               | 담당자 연락처                             |
| contact_category       | String       | -                               | 담당자 구분                               |
| purpose                | String       | -                               | 운항 목적                                 |
| region                 | String       | -                               | 운항 권역                                 |
| internal_external      | String       | -                               | 내부/외부 구분                            |
| passenger_count        | Int          | -                               | 예상 탑승 인원                            |
| memo                   | String       | -                               | 비고                                      |
| created_by             | String       | -                               | 최초 등록자                               |
| created_at             | DateTime     | NOT NULL                        | 생성 일시                                 |
| updated_at             | DateTime     | NOT NULL                        | 수정 일시                                 |

### 3.3 vip_type (VIP 타입)

VIP 승객 카테고리 (신규 v2.6.0).

| 필드명      | 타입   | 제약조건         | 설명                        |
| ----------- | ------ | ---------------- | --------------------------- |
| code        | String | PK, UNIQUE       | VIP 타입 코드 (자연키)      |
| name        | String | -                | 표시명                      |
| description | String | -                | 설명                        |

### 3.4 customer_passenger (탑승객 마스터)

탑승객 마스터 (내·외부 인물 정보).

| 필드명                    | 타입         | 제약조건 | 설명                                   |
| ------------------------- | ------------ | -------- | -------------------------------------- |
| email                     | String       | PK       | 이메일 (자연키, 고유)                  |
| id                        | String       | -        | 호환 shim (= email)                    |
| company_id               | String       | FK       | 소속 회사 (customer_company.business_no) |
| vip_type                 | String       | FK       | VIP 타입 코드 (vip_type.code, nullable) |
| passenger_name           | String       | NOT NULL | 성명                                   |
| name_en                  | String       | -        | 영문명                                 |
| birth_date               | Date         | -        | 생년월일                               |
| gender                   | String       | -        | 성별                                   |
| nationality              | String       | -        | 국籍                                   |
| id_type                  | String       | -        | 신분증 유형                            |
| id_number                | String       | -        | 신분증 번호                            |
| phone                    | String       | -        | 연락처                                 |
| weight_kg                | Int          | -        | 체중 (kg) — W&B 계산용                |
| accumulated_flight_hours | Int          | -        | 누적 비행 시간                         |
| emergency_contact        | String       | -        | 비상연락처 명                          |
| emergency_phone          | String       | -        | 비상연락처                             |
| position                 | String       | -        | 직책                                   |
| address                  | String       | -        | 주소                                   |
| internal_external        | String       | -        | 내부/외부 구분                         |
| privacy_consent          | String(Enum) | -        | 개인정보 동의 (AGREED, PENDING, WITHDRAWN) |
| privacy_expiry_date      | Date         | -        | 개인정보 만료일                        |
| memo                     | String       | -        | 메모                                   |
| created_at               | DateTime     | NOT NULL | 생성 일시                              |
| updated_at               | DateTime     | NOT NULL | 수정 일시                              |

### 3.5 aircraft_info (기체 정보)

기체 정보 (항공기 자산).

| 필드명                  | 타입         | 제약조건         | 설명                               |
| ----------------------- | ------------ | ---------------- | ---------------------------------- |
| registration_no        | String       | PK, UNIQUE       | 등록번호 (자연키, HL####)          |
| id                     | String       | -                | 호환 shim (= registration_no)      |
| aircraft_type          | String(Enum) | NOT NULL         | 기종 (AW139, H160 등)              |
| aircraft_model         | String       | -                | 기체 모델/형식                     |
| manufacturer           | String       | -                | 제조사                             |
| serial_no              | String       | -                | 시리얼 번호                        |
| manufacture_date       | Date         | -                | 제조 일자                          |
| max_passenger          | Int          | -                | 최대 탑승 인원                     |
| max_weight_kg          | Decimal      | -                | 최대이륙중량 (kg)                 |
| empty_weight_kg        | Decimal      | -                | 자체 중량 (kg)                     |
| fuel_capacity_liter    | Decimal      | -                | 연료 용량 (L)                      |
| cruise_speed_kt        | Int          | -                | 순항 속도 (knots)                  |
| range_nm               | Int          | -                | 최대 항속 거리 (nm)                |
| empty_weight_cg        | Decimal      | -                | 자체 중량 CG (m)                   |
| cg_forward_limit       | Decimal      | -                | CG 전방 한계 (m)                   |
| cg_aft_limit           | Decimal      | -                | CG 후방 한계 (m)                   |
| max_zero_fuel_weight   | Decimal      | -                | 최대 무연료 중량 (kg)              |
| max_landing_weight     | Decimal      | -                | 최대 착륙 중량 (kg)                |
| registration_expiry    | Date         | -                | 등록 유효기간 만료일                |
| insurance_expiry       | Date         | -                | 보험 만료일                        |
| airworthiness_expiry   | Date         | -                | 감항성 증명 만료일                 |
| inspection_expiry      | Date         | -                | 정기 점검 만료일                   |
| aoc_no                 | String       | -                | AOC 번호                           |
| status                 | String(Enum) | NOT NULL         | 상태 (AVAILABLE, IN_FLIGHT, MAINTENANCE, GROUNDED) |
| total_flight_hours     | Decimal      | -                | 누적 비행 시간                     |
| memo                   | String       | -                | 비고                               |
| created_at             | DateTime     | NOT NULL         | 생성 일시                          |
| updated_at             | DateTime     | NOT NULL         | 수정 일시                          |

### 3.6 crew_member (승무원)

승무원 정보 (기장, 부기장, 기술진).

| 필드명           | 타입         | 제약조건         | 설명                                 |
| ---------------- | ------------ | ---------------- | ------------------------------------ |
| employee_no     | String       | PK, UNIQUE       | 사원번호 (자연키)                    |
| id              | String       | -                | 호환 shim (= employee_no)            |
| crew_name       | String       | NOT NULL         | 성명                                 |
| name_en         | String       | -                | 영문명                               |
| crew_role       | String       | -                | 직급 (⚠️ BE api.ts: C/F/S/T/H/O/DISP 7종. FE는 role 3종+mission 축으로 사용, BE swagger 정정 대기) |
| available_mission | String[]   | -                | 수행 가능 임무 목록 (MEDEVAC/CARGO 등) (신규 v2.8.0) |
| hate_crew       | String[]     | -                | 함께 운항 배정되면 안 되는 상대 승무원 employee_no[] (언매칭) (신규 v2.8.0) |
| rated_aircraft_types | String[] | -                | 담당 기종 목록 (AW139/EC225 등) (신규 v2.8.0) |
| license_type    | String(Enum) | NOT NULL         | 면허 종류 (ATPL, CPL, PPL 등)       |
| license_no      | String       | NOT NULL         | 면허 번호                            |
| license_expiry  | Date         | NOT NULL         | 면허 만료일                          |
| medical_expiry  | Date         | -                | 신체검사 만료일                      |
| phone           | String       | -                | 연락처                               |
| email           | String       | -                | 이메일                               |
| birth_date      | Date         | -                | 생년월일                             |
| total_flight_hours | Decimal   | -                | 누적 비행 시간                       |
| status          | String(Enum) | NOT NULL         | 상태 (ACTIVE, ON_LEAVE, RETIRED)     |
| user_id         | String       | FK               | 시스템 사용자 ID (nullable, 미연계 시 null) |
| hire_date       | Date         | -                | 입사일                               |
| deleted_at      | DateTime     | -                | 소프트 삭제 시각                     |
| deactivate_reason | String     | -                | 비활성화 사유                        |
| activate_reason | String       | -                | 활성화 사유                          |
| weight_kg       | Int          | -                | 체중 (kg) — W&B 계산용              |
| member_type     | String(Enum) | -                | 소속 구분 (INTERNAL, EXTERNAL)       |
| company         | String       | -                | 소속 회사명                          |
| created_at      | DateTime     | NOT NULL         | 생성 일시                            |
| updated_at      | DateTime     | NOT NULL         | 수정 일시                            |

### 3.7 crew_experience (승무원 기종별 경력)

승무원 기종별 비행 경력 (자격 검증에 사용).

| 필드명             | 타입         | 제약조건                   | 설명                                |
| ------------------ | ------------ | -------------------------- | ----------------------------------- |
| id                 | UUID         | PK                         | 경력 레코드 ID                      |
| crew_member_id    | String       | FK → crew_member, NOT NULL | 승무원 자연키 (employee_no)         |
| aircraft_type      | String(Enum) | NOT NULL                   | 기종 (AW139, H160 등)               |
| experience_type    | String       | -                          | 경력 유형 (자유 입력)               |
| organization       | String       | -                          | 조직/회사                           |
| start_date         | Date         | -                          | 시작일                              |
| end_date           | Date         | -                          | 종료일                              |
| flight_hours       | Decimal      | -                          | 비행 시간                           |
| description        | String       | -                          | 설명                                |
| verified           | Boolean      | -                          | 검증 여부                           |
| landing_count      | Int          | -                          | 착륙 회수                           |
| mission_flight_hours | String     | -                          | 특수임무 비행시간                   |
| status             | String       | -                          | 상태 (QUALIFIED, EXPIRED, SUSPENDED) |
| created_at         | DateTime     | NOT NULL                   | 생성 일시                           |
| updated_at         | DateTime     | NOT NULL                   | 수정 일시                           |

### 3.8 heliport_info (헬리포트)

헬리포트 (이·착륙장) 정보.

| 필드명          | 타입         | 제약조건         | 설명                                     |
| --------------- | ------------ | ---------------- | ---------------------------------------- |
| heliport_code   | String       | PK, UNIQUE       | 헬리포트 코드 (자연키, ICAO/IATA/내부)   |
| id              | String       | -                | 호환 shim (= heliport_code)              |
| heliport_name   | String       | NOT NULL         | 헬리포트명                               |
| heliport_type   | String(Enum) | -                | 등록 분류 (REGISTERED=Type A·정규/ICAO, OFF_AIRPORT=Type B·장외) (신규 v2.8.0 네이밍 정정, 구 category) |
| heliport_subtype | String(Enum)| -                | 운영 목적 (PUBLIC, PRIVATE, HOSPITAL, MILITARY 등) (신규 v2.8.0) |
| heliport_form   | String(Enum) | -                | 형태 (SURFACE, ROOFTOP, OFFSHORE) (신규 v2.8.0) |
| icao_code       | String       | -                | ICAO 4-Letter Code (Type A 전용)        |
| region          | String       | -                | 지역                                     |
| address         | String       | -                | 주소                                     |
| latitude        | Decimal      | -                | 위도 (GPS)                               |
| longitude       | Decimal      | -                | 경도 (GPS)                               |
| elevation_ft    | Decimal      | -                | 표고 (ft)                                |
| contact_phone   | String       | -                | 연락처 (전화)                            |
| operating_hours | String       | -                | 운영 시간                                |
| status          | String(Enum) | NOT NULL         | 상태 (ACTIVE, INACTIVE)                  |
| radius_nm       | Decimal      | -                | 운항 반경 (nm)                           |
| surface_type    | String       | -                | 이착륙면 표면 유형                       |
| max_weight_ton  | Decimal      | -                | 최대 허용 중량 (톤)                      |
| fuel_available  | Boolean      | -                | 연료 공급 가능 여부                      |
| night_ops       | Boolean      | -                | 야간 운항 가능 여부                      |
| obstacle_free   | Boolean      | -                | 장애물 회피 보장 여부                    |
| memo            | String       | -                | 비고                                     |
| created_at      | DateTime     | NOT NULL         | 생성 일시                                |
| updated_at      | DateTime     | NOT NULL         | 수정 일시                                |

### 3.9 clearance (이착륙 허가)

헬리포트 이·착륙 허가 이력.

| 필드명         | 타입         | 제약조건                     | 설명                                   |
| -------------- | ------------ | ---------------------------- | -------------------------------------- |
| id             | UUID         | PK                           | 인가 레코드 ID                         |
| heliport_id    | String       | FK → heliport_info, NOT NULL | 헬리포트 코드                          |
| sequence_no    | Int          | -                            | 순번 (heliport별 자동채번)            |
| clearance_type | String(Enum) | NOT NULL                     | 인가 유형 (LANDING, OVERNIGHT 등)     |
| clearance_no   | String       | -                            | 인가 번호                              |
| issuer_company | String       | -                            | 발급 기관                              |
| valid_from     | Date         | NOT NULL                     | 유효 시작일                            |
| valid_to       | Date         | NOT NULL                     | 유효 종료일                            |
| document_path  | String       | -                            | 허가서 문서 경로                       |
| memo           | String       | -                            | 비고                                   |
| created_by     | String       | -                            | 생성자                                 |
| aircraft_type  | String       | -                            | 항공기 기종                            |
| created_at     | DateTime     | NOT NULL                     | 생성 일시                              |
| updated_at     | DateTime     | NOT NULL                     | 수정 일시                              |

### 3.10 operational_schedule (운항 스케줄)

실제 운항 스케줄 (계약에서 확정되어 배차된 편). v2.5.0 부터 승무원 배정과 탑승객 명단을 JSONB 임베디드 리스트로 보유.

| 필드명                  | 타입         | 제약조건                     | 설명                                                                                                               |
| ----------------------- | ------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| id                      | UUID         | PK                           | 운항 스케줄 고유 ID                                                                                                |
| schedule_no            | String       | -                            | 스케줄 번호                                                                                                        |
| trip_id                | UUID         | FK → operational_flight_plan | OFP(Trip) 연결 ID (nullable, 단독 운항 시 null)                                                                  |
| leg_sequence           | Int          | -                            | Trip 내 leg 순번 (1-based). null=미편성 (신규 v2.8.0)                                                            |
| is_terminal_leg        | Boolean      | -                            | Trip 내 마지막 leg 여부 (= max legSequence) (신규 v2.8.0)                                                        |
| rest_start_at          | LocalTime    | -                            | Trip 연결편 휴식 시작 시각 (신규 v2.8.0)                                                                        |
| rest_end_at            | LocalTime    | -                            | Trip 연결편 휴식 종료 시각 (신규 v2.8.0)                                                                        |
| aircraft_id            | String       | FK → aircraft_info, NOT NULL | 기체 자연키 (registration_no)                                                                                     |
| departure_heliport_id  | String       | FK → heliport_info, NOT NULL | 출발지 헬리포트 코드                                                                                               |
| arrival_heliport_id    | String       | FK → heliport_info, NOT NULL | 목적지 헬리포트 코드                                                                                               |
| reservation_contract_id | String       | FK → reservation_contract    | 예약 계약 자연키 (contract_no, nullable, B-007 독립 생성 허용)                                                    |
| flight_date            | Date         | NOT NULL                     | 비행 일자                                                                                                          |
| etd                    | LocalTime    | NOT NULL                     | 예정 출발 시각                                                                                                     |
| eta                    | LocalTime    | NOT NULL                     | 예정 도착 시각                                                                                                     |
| atd                    | LocalTime    | -                            | 실제 출발 시각 (ATD)                                                                                               |
| ata                    | LocalTime    | -                            | 실제 도착 시각 (ATA)                                                                                               |
| engine_on              | LocalTime    | -                            | 엔진 시작 시각 (신규 v2.8.0)                                                                                     |
| engine_off             | LocalTime    | -                            | 엔진 정지 시각 (신규 v2.8.0)                                                                                     |
| duty_report_time       | LocalTime    | -                            | 출두 시각 (신규 v2.8.0)                                                                                          |
| briefing_time          | LocalTime    | -                            | 브리핑 시각 (신규 v2.8.0)                                                                                        |
| flight_time_minutes    | Int          | -                            | 예정 비행 시간 (분)                                                                                                |
| crew_flight_minutes    | Int          | -                            | 승무원 비행 시간 (분) (신규 v2.8.0)                                                                              |
| flight_duty_minutes    | Int          | -                            | 비행근무 시간 (분) (신규 v2.8.0)                                                                                 |
| duty_minutes           | Int          | -                            | 전체 근무 시간 (분) (신규 v2.8.0)                                                                                |
| takeoff_by             | String       | -                            | 이륙 수행자 사번. crew_list 배정 인원. 미기재면 null — 자격유지는 레거시 규칙(탑승 전원) (신규 v0.175.0)         |
| takeoff_count          | Int          | -                            | 이륙 횟수 (1 이상). 수행자 미기재면 null. 자격유지(currency) 카운트 원천 (신규 v0.175.0)                         |
| landing_by             | String       | -                            | 착륙 수행자 사번. crew_list 배정 인원. 미기재면 null (신규 v0.175.0)                                              |
| landing_count          | Int          | -                            | 착륙 횟수 (1 이상). 수행자 미기재면 null (신규 v0.175.0)                                                         |
| dispatch_approved      | Boolean      | -                            | 운항관리사 허가 여부. true 여야 Engine On/Off 입력·ATD/ATA 정정이 허용된다. 미허가 시 null (신규 v0.176)         |
| dispatch_approved_at   | DateTime     | -                            | 허가 시각. 미허가면 null (신규 v0.176)                                                                             |
| dispatch_approved_by   | String       | -                            | 허가자 loginId. 서버가 인증 세션에서 채움, 클라이언트 지정 불가. 미허가면 null (신규 v0.176)                    |
| status                 | String(Enum) | NOT NULL                     | 운항 상태 (PENDING, PLANNED, CONFIRMED, IN_FLIGHT, FINISHED, CANCELED)                                            |
| flight_rule            | String(Enum) | nullable                     | 비행 규칙 (I/V/Y/Z = IFR/VFR/IFR→VFR/VFR→IFR). ICAO FPL Field 8. flightplan.flight_rules 동기화 소유처 (신규 v2.7.0) |
| flight_type            | String(Enum) | nullable / 미지정 시 NORMAL  | 운항 유형 (FERRY/NORMAL). W&B 수하물 기본값 자동 선택 기준 (신규 v2.7.0)                                          |
| cancel_reason          | String       | -                            | 취소 사유                                                                                                          |
| departure_fuel         | Decimal      | -                            | 출발 시 연료량 (L)                                                                                                 |
| arrival_fuel           | Decimal      | -                            | 도착 시 연료량 (L)                                                                                                 |
| fuel_consumed          | Decimal      | -                            | 연료 소비량 (L)                                                                                                    |
| delay_yn               | Boolean      | -                            | 지연 여부                                                                                                          |
| delay_reason           | String       | -                            | 지연 사유                                                                                                          |
| diverted_yn            | Boolean      | -                            | 회항 여부 (신규 v2.6.0)                                                                                            |
| divert_reason          | String       | -                            | 회항 사유 (신규 v2.6.0)                                                                                            |
| passenger_count        | Int          | -                            | 탑승 인원. 정본은 passenger_list 자동 카운트, 본 컬럼은 정정용 manual override                                     |
| callsign               | String       | -                            | 콜사인                                                                                                             |
| route_description      | String       | -                            | 경로 설명                                                                                                          |
| memo                   | String       | -                            | 운항 기록 메모                                                                                                     |
| crew_list              | JSONB Array  | -                            | 임베디드 승무원 배정 리스트. 항목: CrewResponse (crewId/role/mission/dutyLimit/assignedAt/assignedBy). mission=수행 임무 선택(nullable). dutyLimit=DutyLimitResponse nested (신규 v2.8.0). |
| passenger_list         | JSONB Array  | -                            | 임베디드 탑승객 리스트. 항목: SchedulePassengerEntry (passengerId/passengerName/passengerWeight/baggageWeight/seatNo/cabinZone/boardingStatus). cabinZone: FWD\|MID\|AFT\|null (W&B 객실 구역). B-016 스냅샷 보존. |
| created_by             | String       | -                            | 최초 등록자                                                                                                        |
| version_no             | Int          | -                            | 낙관적 락 버전 (PUT 수정 시 동봉하여 충돌 감지)                                                                     |
| created_at             | DateTime     | NOT NULL                     | 생성 일시                                                                                                          |
| updated_at             | DateTime     | NOT NULL                     | 수정 일시                                                                                                          |

**응답 합성 필드** (DB 컬럼 없음):
- `fplId` (UUID): flightplan 최신 version row 의 id (1:N + version 이력)
- `wbId` (UUID): weight_balance 최신 version row 의 id (1:N + version 이력)
- `briefingSheetId` (UUID): briefing_sheet 최신 version row 의 id (1:N + version 이력)
- `crew` (CrewResponse[]): crew_list JSONB 합성 응답
- `passengers` (SchedulePassengerEntry[]): passenger_list JSONB 합성 응답

**비고 (v2.10.0)**:
- `diverted_yn` / `divert_reason` 는 회항(목적지 변경) 정보. PATCH `/operational-schedules/{id}/divert` endpoint 로만 갱신. delayReason endpoint 와 동일 패턴으로 상태 무관 (어느 상태에서든 허용).
- `tripId` / `leg_sequence` / `is_terminal_leg` / `rest_start_at` / `rest_end_at` 는 OFP(Trip) 편성 시 자동 채번/설정. Trip 없는 단독 운항은 tripId=null, leg_sequence=null.
- `engine_on`, `engine_off`, `duty_report_time`, `briefing_time` 는 운항 실적 기록. PATCH `/operational-schedules/{id}/engine-times` endpoint 로 저장 (신규 v2.8.0).
- `crew_flight_minutes`, `flight_duty_minutes`, `duty_minutes` 는 파생 필드로 crew_list 기반 누적 계산 (FOM 2.8.1 적용).
- `crew_list` 의 CrewResponse에 `mission` (수행 임무, nullable) 과 `dutyLimit` (근무시간 한도 검증, nested) 추가 (신규 v2.8.0).
- `takeoff_by` / `takeoff_count` / `landing_by` / `landing_count` 는 이 편의 이륙·착륙 수행자와 횟수 기록 (신규 v0.175.0). 수행자는 해당 편 crew_list 배정 인원이어야 하며(아니면 SCH_033), 횟수는 1 이상(아니면 SCH_034). 이 값이 승무원 자격유지(최근비행경험·야간비행) 카운트의 원천. 미기재(null)면 종전대로 탑승 전원에 1회 산정.
- `dispatch_approved` / `dispatch_approved_at` / `dispatch_approved_by` 는 운항관리사 허가 정보 (신규 v0.176). approved=true 시에만 Engine On/Off 입력·ATD/ATA 정정이 허용. approved=true 는 atd·ata 모두 필수(없으면 400 SCH_035), approved=false 는 engineOn/engineOff 있으면 409(SCH_036) — 정비사 입력이 있는데 허가 철회 불가. dispatchApprovedBy 는 인증 세션에서 서버가 채우며 클라이언트 지정 불가.
- 통합 운항 기록 endpoint PATCH `/operational-schedules/{id}/operation` 는 시각 6종·이착륙 수행자 4종·연료 3종·지연사유를 한 트랜잭션으로 기록. 개별 endpoint(/actual-times·/engine-times·/fuel·/delayreason)는 호환 유지. 통합 endpoint 만 낙관락 version_no 1회 증가.

### 3.11 flightplan (비행 계획서)

비행 계획서 (FPL — 국제 양식 기반, 1:N + version 이력).

| 필드명                  | 타입         | 제약조건                          | 설명                          |
| ----------------------- | ------------ | --------------------------------- | ----------------------------- |
| id                      | UUID         | PK                                | 비행계획 고유 ID              |
| schedule_id            | UUID         | FK → operational_schedule, NOT NULL | 운항 스케줄 ID                |
| version                | Int          | -                                 | 버전 (1부터 시작)             |
| flight_rules           | String       | -                                 | 비행 규칙 (I/V/Y/Z)           |
| flight_type            | String       | -                                 | 비행 유형 (S/N/G/M/X)         |
| departure_aerodrome    | String       | -                                 | 출발 비행장 (ICAO 4자)        |
| departure_time         | LocalTime    | -                                 | 출발 시각                     |
| departure_alternate    | String       | -                                 | 출발 대체 비행장              |
| cruising_speed         | String       | -                                 | 순항 속도 (N0165 등)          |
| cruising_level         | String       | -                                 | 순항 고도 (A025/FL100 등)     |
| route                  | String       | -                                 | 비행 경로 (DCT 등)            |
| destination_aerodrome  | String       | -                                 | 도착 비행장 (ICAO 4자)        |
| total_eet              | String       | -                                 | 총 비행시간 (HHmm)            |
| alternate_aerodrome    | String       | -                                 | 대체 비행장 1                 |
| second_alternate       | String       | -                                 | 제2 대체 비행장               |
| dof                    | Date         | -                                 | 비행 일자 (DOF)               |
| operator               | String       | -                                 | 운항사 코드                   |
| reg_mark               | String       | -                                 | 항공기 등록부호               |
| selcal_code            | String       | -                                 | SELCAL 코드                   |
| other_info             | String       | -                                 | 기타 정보                     |
| endurance              | String       | -                                 | 내구 시간                     |
| persons_on_board       | Int          | -                                 | 탑승객 수                     |
| emergency_equipment    | String       | -                                 | 비상 장비                     |
| pilot_in_command       | String       | -                                 | PIC 명                        |
| sar_time               | String       | -                                 | SAR 시간                      |
| remarks                | String       | -                                 | 특수 비고                     |
| supplementary_info     | String       | -                                 | 보조 정보 (Item 18)           |
| takeoff_fuel           | Int          | -                                 | 출발 연료 (분)                |
| enroute_fuel           | Int          | -                                 | 경로 상 연료 (분)             |
| reserve_fuel           | Int          | -                                 | 예비 연료 (분)                |
| final_reserve_fuel     | Int          | -                                 | 최종 예비 연료 (분)           |
| diversion_fuel         | Int          | -                                 | 회항 연료 (분)                |
| created_at             | DateTime     | NOT NULL                          | 생성 일시                     |
| updated_at             | DateTime     | NOT NULL                          | 수정 일시                     |

### 3.12 briefing_sheet (운항 브리핑 자료)

운항 브리핑 자료 (기상/NOTAM/지도 요약, 1:N + version 이력).

| 필드명                    | 타입         | 제약조건                          | 설명                  |
| ------------------------- | ------------ | --------------------------------- | --------------------- |
| id                        | UUID         | PK                                | 브리핑 고유 ID        |
| schedule_id              | UUID         | FK → operational_schedule, NOT NULL | 운항 스케줄 ID        |
| version                  | Int          | -                                 | 버전 (1부터 시작)     |
| briefing_no              | String       | -                                 | 브리핑 번호           |
| weather_info             | String       | -                                 | 기상 정보             |
| notam_info               | String       | -                                 | NOTAM 정보            |
| route_info               | String       | -                                 | 경로 정보             |
| risk_assessment          | String       | -                                 | 위험도 평가           |
| crew_briefing            | String       | -                                 | 승무원 브리핑         |
| passenger_briefing       | String       | -                                 | 탑승객 브리핑         |
| special_instructions     | String       | -                                 | 특별 지시사항         |
| risk_level               | String(Enum) | -                                 | 위험 등급 (LOW/MEDIUM/HIGH) |
| document_paths           | String       | -                                 | 문서 경로             |
| briefed_by               | String       | -                                 | 브리핑자              |
| briefed_at               | DateTime     | -                                 | 브리핑 시각           |
| approved_by              | String       | -                                 | 승인자                |
| heliport_status_snapshot | String       | -                                 | 헬리포트 상태 스냅샷  |
| fuel_availability        | Boolean      | -                                 | 연료 가용성           |
| aircraft_status          | String       | -                                 | 항공기 상태           |
| pic_id                   | String       | -                                 | PIC ID                |
| pic_confirmed            | Boolean      | -                                 | PIC 확인 여부         |
| weather_cache_id         | UUID         | FK → weather_cache                | 기상 캐시 ID          |
| created_at               | DateTime     | NOT NULL                          | 생성 일시             |
| updated_at               | DateTime     | NOT NULL                          | 수정 일시             |

### 3.13 weight_balance (중량 및 평형)

중량 및 평형 (W&B) — 이륙 안전 계산 (1:N + version 이력).

| 필드명                | 타입         | 제약조건                          | 설명                                  |
| --------------------- | ------------ | --------------------------------- | ------------------------------------- |
| id                    | UUID         | PK                                | W&B 고유 ID                           |
| schedule_id          | UUID         | FK → operational_schedule, NOT NULL | 운항 스케줄 ID                        |
| version              | Int          | -                                 | 버전 (1부터 시작)                     |
| aircraft_type        | String       | -                                 | 항공기 타입                           |
| reg_no               | String       | -                                 | 등록번호                              |
| seat_config          | String       | -                                 | 좌석 구성                             |
| max_gross_weight_kg  | Int          | -                                 | 최대 총 중량 (kg)                     |
| max_gross_weight_lb  | Int          | -                                 | 최대 총 중량 (lb)                     |
| load                 | JSONB        | -                                 | 적재 정보 (paxZones/baggageKg/fuelKg) |
| snapshot             | JSONB        | -                                 | 계산 기준 (season/paxStdWeight/cockpitWeight/bew/seatZones/arms/limits/envelope) |
| result               | JSONB        | -                                 | 계산 결과 (합성)                      |
| calculated_by        | String       | -                                 | 계산자                                |
| wb_status            | String(Enum) | -                                 | 상태 (DRAFT, CALCULATED, APPROVED, EXECUTED) |
| created_at           | DateTime     | NOT NULL                          | 생성 일시                             |
| updated_at           | DateTime     | NOT NULL                          | 수정 일시                             |

### 3.14 daily_operation_log (일일 운항 로그)

일일 운항 로그 (하루 운항 실적 요약, 날짜 단위).

| 필드명               | 타입     | 제약조건           | 설명               |
| -------------------- | -------- | ------------------ | ------------------ |
| id                   | UUID     | PK                 | 로그 고유 ID       |
| log_date             | Date     | UNIQUE, NOT NULL   | 기준 운항 날짜     |
| schedule_id          | UUID     | FK                 | 운항 스케줄 ID (nullable) |
| version              | Int      | -                  | 버전 (1부터 시작)  |
| total_flights        | Int      | -                  | 총 운항 편수       |
| completed_flights    | Int      | -                  | 완료 편수          |
| cancelled_flights    | Int      | -                  | 취소 편수          |
| delayed_flights      | Int      | -                  | 지연 편수          |
| total_flight_time    | Decimal  | -                  | 총 비행 시간 (h)   |
| total_passengers     | Int      | -                  | 총 탑승객 수       |
| total_fuel_consumed  | Decimal  | -                  | 총 연료 소모량 (L) |
| weather_summary      | String   | -                  | 기상 요약          |
| issues               | String   | -                  | 발생 이슈          |
| remarks              | String   | -                  | 비고               |
| duty_dispatcher      | String   | -                  | 근무 디스패처      |
| duty_manager         | String   | -                  | 근무 매니저        |
| standby_crew         | String   | -                  | 대기 승무원 (JSON) |
| notam_info           | String   | -                  | NOTAM 정보 요약    |
| handover_notes       | String   | -                  | 인수인계 메모      |
| dispatcher_shifts    | String   | -                  | 디스패처 교대조 (신규 v2.8.0 Tier1) |
| flight_crew_roster   | String   | -                  | 편조·비행승무원 배정 현황 (신규 v2.8.0 Tier1) |
| regular_route_notes  | String   | -                  | 노선별 특이사항 (신규 v2.8.0 Tier1) |
| training_check_notes | String   | -                  | 훈련/정기검사 항목 (신규 v2.8.0 Tier1) |
| charter_notes        | String   | -                  | 전세운송 현황 (신규 v2.8.0 Tier1) |
| departure_weather    | String   | -                  | 출발지 기상 (신규 v2.8.0 Tier1) |
| enroute_dest_weather | String   | -                  | 경로/도착지 기상 (신규 v2.8.0 Tier1) |
| created_by           | String   | -                  | 작성자             |
| updated_by           | String   | -                  | 수정자             |
| created_at           | DateTime | NOT NULL           | 생성 일시          |
| updated_at           | DateTime | NOT NULL           | 수정 일시          |

### 3.15 military_permit (군 허가)

군 운항 허가 (경로 웨이포인트 포함, 신규 v2.5.0).

| 필드명                 | 타입         | 제약조건                    | 설명                                  |
| ---------------------- | ------------ | --------------------------- | ------------------------------------- |
| permit_no             | String       | PK, UNIQUE, NOT NULL        | 군허가 번호 (자연키)                  |
| departure_heliport_id | String       | FK → heliport_info          | 출발 헬리포트 코드                    |
| arrival_heliport_id   | String       | FK → heliport_info          | 도착 헬리포트 코드                    |
| waypoint_sequence     | JSON Array   | -                           | 경유 웨이포인트 코드 배열             |
| issuing_authority     | String       | -                           | 발급 부대 (군 협조처)                 |
| valid_from            | Date         | -                           | 유효 시작일                           |
| valid_to              | Date         | -                           | 유효 종료일                           |
| status                | String(Enum) | -                           | 상태 (ACTIVE, EXPIRED, SUSPENDED)     |
| document_path         | String       | -                           | 허가서 PDF 경로                       |
| created_at            | DateTime     | NOT NULL                    | 생성 일시                             |
| updated_at            | DateTime     | NOT NULL                    | 수정 일시                             |

### 3.16 waypoint (웨이포인트)

경로 웨이포인트 정의 (신규 v2.5.0).

| 필드명        | 타입     | 제약조건         | 설명                       |
| ------------- | -------- | ---------------- | -------------------------- |
| waypoint_code | String   | PK, UNIQUE       | 웨이포인트 코드 (자연키)   |
| waypoint_name | String   | NOT NULL         | 웨이포인트 명              |
| latitude      | Decimal  | -                | 위도                       |
| longitude     | Decimal  | -                | 경도                       |
| created_at    | DateTime | NOT NULL         | 생성 일시                  |
| updated_at    | DateTime | NOT NULL         | 수정 일시                  |

### 3.17 ops_clearance (운항 허가)

운항 허가 (신규 v2.5.0).

| 필드명       | 타입         | 제약조건                    | 설명                           |
| ------------ | ------------ | --------------------------- | ------------------------------ |
| clearance_no | String       | PK, UNIQUE, NOT NULL        | 운항허가 번호 (자연키)         |
| schedule_id  | UUID         | FK → operational_schedule   | 운항 스케줄 ID (선택)          |
| approver     | String       | -                           | 승인자 명                      |
| valid_from   | Date         | -                           | 유효 시작일                    |
| valid_to     | Date         | -                           | 유효 종료일                    |
| status       | String       | -                           | 상태 (BE swagger free-string, 관측 예시 `APPROVED` — enum 미확정, ⚠️ BE 협의 필요) |
| memo         | String       | -                           | 메모                           |
| created_at   | DateTime     | NOT NULL                    | 생성 일시                      |
| updated_at   | DateTime     | NOT NULL                    | 수정 일시                      |

### 3.18 weather_cache (기상 API 캐시)

외부 기상 API 응답 캐시.

| 필드명      | 타입     | 제약조건 | 설명                                    |
| ----------- | -------- | -------- | --------------------------------------- |
| id          | UUID     | PK       | 캐시 레코드 ID                          |
| icao_code   | String   | NOT NULL | ICAO 코드 (위치)                        |
| data_type   | String   | -        | 데이터 유형 (METAR/TAF/NOTAM/SIGMET)   |
| raw_text    | String   | -        | 원본 텍스트                             |
| observed_at | DateTime | -        | 관측 시각                               |
| fetched_at  | DateTime | -        | 조회 시각                               |
| expires_at  | DateTime | -        | 유효 기간                               |
| is_deleted  | Boolean  | -        | 소프트 삭제 플래그                      |
| deleted_at  | DateTime | -        | 삭제 시각                               |
| deleted_by  | String   | -        | 삭제자                                  |
| created_at  | DateTime | NOT NULL | 생성 일시                               |
| updated_at  | DateTime | NOT NULL | 수정 일시                               |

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

| 필드명         | 타입     | 제약조건 | 설명                                                                                             |
| -------------- | -------- | -------- | ------------------------------------------------------------------------------------------------ |
| id             | UUID     | PK       | 로그 고유 ID                                                                                     |
| event_category | String   | -        | 이벤트 분류 (BE free-string. 예: SCHEDULE_STATUS_CHANGE / FLIGHT_HOURS_ACCRUED 등 — 미확정 enum) |
| severity       | String   | -        | 심각도 (INFO / WARN / ERROR / CRITICAL / DEBUG — `lib/status.ts:EVENT_SEVERITY` 매핑)            |
| source_table   | String   | -        | 변경된 entity 의 테이블명 (예: `operational_schedule`)                                           |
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

HTTP 트랜잭션 단위의 raw 로그 (endpoint × action × targetId, 관계 없음).

| 필드명    | 타입         | 제약조건 | 설명                                          |
| --------- | ------------ | -------- | --------------------------------------------- |
| id        | UUID         | PK       | 로그 고유 ID                                  |
| endpoint  | String       | NOT NULL | 호출된 API endpoint (prefix 검색 대상)        |
| target_id | String       | -        | 대상 row 식별자 (UUID 또는 자연키 — string 단일화) |
| action    | String(Enum) | NOT NULL | HTTP method (POST, PUT, PATCH, DELETE)        |
| user_id   | String       | -        | 호출 사용자 ID                                |
| time      | DateTime     | NOT NULL | 호출 시각                                     |
| context   | JSON         | -        | 추가 컨텍스트 (자유 key/value)                |

### 3.22 operational_flight_plan (운항 비행계획서 — OFP/Trip)

**신규 v2.8.0**. 운항 스케줄 N건을 연결편(Trip)으로 묶은 운항비행계획서(OFP).

| 필드명              | 타입         | 제약조건         | 설명                                                                                   |
| ------------------- | ------------ | ---------------- | -------------------------------------------------------------------------------------- |
| id                  | UUID         | PK               | OFP 고유 ID                                                                            |
| ofp_no              | String       | -                | OFP 번호 (예: OFP-20260701-001)                                                       |
| revision            | String       | -                | 개정판 (예: A, B)                                                                      |
| released_at         | DateTime     | -                | 발행 시각                                                                              |
| confirmed_at        | DateTime     | -                | 확정 시각 (PIC 승인)                                                                  |
| dispatcher_id       | String       | -                | 담당 디스패처 사원번호                                                                |
| pic_id              | String       | -                | PIC 사원번호                                                                           |
| aircraft_reg_no     | String       | FK → aircraft_info | 항공기 등록번호                                                                        |
| pic_confirmed       | Boolean      | -                | PIC 확인 여부                                                                         |
| mel                 | String       | -                | MEL/CDL (Minimum Equipment List / Configuration Deviation List)                       |
| remarks             | String       | -                | 특별 주의사항                                                                         |
| version             | Int          | -                | 현재 스냅샷 버전 번호 (미지정 조회 = 최신)                                           |
| latest_version      | Int          | -                | 최신 버전 번호 (저장 횟수, append-only)                                              |
| rejected_at         | DateTime     | -                | 반려 시각 (미반려 시 null)                                                           |
| reject_reason       | String       | -                | 반려 사유                                                                              |
| rejected_by         | String       | -                | 반려 처리자                                                                            |
| created_by          | String       | -                | 작성자                                                                                 |
| created_at          | DateTime     | NOT NULL         | 생성 일시                                                                              |
| updated_at          | DateTime     | NOT NULL         | 수정 일시                                                                              |

**응답 합성 필드** (DB 컬럼 없음):
- `scheduleIds` (UUID[]): 편성된 운항 스케줄 ID 목록 (leg 순서)
- `legs` (OfpLeg[]): leg 별 비행계획 입력값 (9필드: rule/refuelKg/altitudeFt/groundTempC/groundSpeedKt/distanceNm/pax/cargoKg/taxiFuelKg)
- `members` (ScheduleResponse[]): Trip 멤버 스케줄 (leg 순서, tripId/legSequence/isTerminalLeg/restStartAt 파생 포함)
- `code` (String): 검증 결과 코드 (GROUP_OK 또는 GROUP_TIME_OVERLAP 등)
- `valid` (Boolean): 유효 여부
- `message` (String): 검증 실패 메시지 (valid=false 일 때)

**비고**:
- Trip 구성 운항들은 `operational_schedule.trip_id` FK로 연결, 같은 항공기 기체로 운항.
- 저장 PATCH `/ofps/{id}` 시 새 버전 생성 (append-only, reverse 불가).
- PDF 생성 GET `/ofps/{id}/pdf` (서버 렌더, 임시 보관).
- Confirm/Reject는 전용 endpoint (PUT `/ofps/{id}/confirm`, `/ofps/{id}/reject`).

### 3.23 route_segment_defaults (노선 연료 기본값)

**신규 v2.8.0**. 출발지→도착지 노선별 연료 기본값 관리.

| 필드명                   | 타입     | 제약조건         | 설명                                     |
| ------------------------ | -------- | ---------------- | ---------------------------------------- |
| id                       | UUID     | PK               | 기본값 ID                                |
| departure_heliport_code  | String   | FK → heliport_info | 출발 헬리포트 코드 (자연키 구성요소)    |
| arrival_heliport_code    | String   | FK → heliport_info | 도착 헬리포트 코드 (자연키 구성요소)    |
| default_fuel_kg          | Int      | -                | 연료 기본값 (kg)                         |
| remark                   | String   | -                | 비고 (노선명 등)                        |
| created_at               | DateTime | NOT NULL         | 생성 일시                                |
| updated_at               | DateTime | NOT NULL         | 수정 일시                                |

**비고**:
- CRUD + Lookup endpoint (`GET /route-segment-defaults/lookup?dep=RKSS&arr=RKSW`).
- operational_schedule.departure_fuel 자동 입력값 (작성자가 수정 가능).

---

## 4. 관계 명세

| 관계명                                               | 카디널리티   | 설명                                                                                                                          |
| ---------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| customer_company → reservation_contract              | 1 : \*       | 거래처는 여러 계약을 체결                                                                                                     |
| reservation_contract → operational_schedule          | 1 : \*       | **v2.5.0**: 계약 1건이 여러 운항편을 직접 보유 (`operational_schedule.reservation_contract_id`, nullable, B-007 독립 생성 허용) |
| customer_passenger ↘ operational_schedule.passenger_list | _ : _    | **v2.5.0**: JSONB 임베디드 리스트 (SchedulePassengerEntry). 운항 시점 스냅샷 보존                                              |
| crew_member ↘ operational_schedule.crew_list         | _ : _        | **v2.5.0**: JSONB 임베디드 리스트 (CrewResponse). 동일 시간대 중복 금지(B-002)                                                |
| operational_schedule → flightplan                    | 1 : \*       | **v2.5.0**: 1:N + version 이력. 응답은 최신 fplId 합성 필드로 제공                                                            |
| operational_schedule → weight_balance                | 1 : \*       | **v2.5.0**: 1:N + version 이력. 응답은 최신 wbId 합성 필드로 제공                                                             |
| operational_schedule → briefing_sheet                | 1 : \*       | **v2.5.0**: 1:N + version 이력. 응답은 최신 briefingSheetId 합성 필드로 제공                                                  |
| operational_schedule → daily_operation_log           | \* : 1       | 여러 운항이 1일 로그에 속함                                                                                                   |
| operational_schedule → ops_clearance                 | 1 : \*       | 운항이 여러 운항허가를 가질 수 있음 (신규 v2.5.0)                                                                             |
| aircraft_info → operational_schedule                 | 1 : \*       | 기체는 여러 운항에 배정                                                                                                       |
| crew_member → crew_experience                        | 1 : \*       | 승무원은 여러 기종별 경력 보유                                                                                                |
| heliport_info → clearance                            | 1 : \*       | 헬리포트는 여러 인가 이력 보유                                                                                                |
| heliport_info → operational_schedule (origin)        | 1 : \*       | 헬리포트는 여러 운항의 출발지                                                                                                 |
| heliport_info → operational_schedule (destination)   | 1 : \*       | 헬리포트는 여러 운항의 목적지                                                                                                 |
| heliport_info → military_permit                      | 1 : \*       | 헬리포트는 여러 군허가를 가질 수 있음 (신규 v2.5.0)                                                                           |
| waypoint ↔ military_permit.waypoint_sequence         | _ : _        | 군허가 경로의 웨이포인트 시퀀스 참조 (신규 v2.5.0)                                                                            |
| weather_cache → briefing_sheet                       | \* : 0..1    | 기상 캐시는 브리핑에 참조될 수 있음                                                                                           |
| operational_flight_plan → operational_schedule       | 1 : \*       | **v2.8.0**: OFP(Trip) 1건이 여러 운항 편을 연결편 leg로 보유 (`operational_schedule.trip_id`, nullable, 단독 운항 허용)      |
| heliport_info → route_segment_defaults (departure)   | 1 : \*       | **v2.8.0**: 헬리포트는 출발지로 여러 노선의 연료 기본값을 설정 가능                                                           |
| heliport_info → route_segment_defaults (arrival)     | 1 : \*       | **v2.8.0**: 헬리포트는 도착지로 여러 노선의 연료 기본값을 설정 가능                                                           |

---

## 5. 주요 비즈니스 규칙

### 5.1 승무원 배정 규칙

**규칙 B-001**: 기종 한정자격 보유 필수

- operational_schedule.crew_list 에 crew_member 를 추가할 때, 해당 crew_member 는 operational_schedule 의 기체 기종에 대한 crew_experience 레코드를 반드시 보유해야 함
- qualification_status 가 QUALIFIED 인 경우만 추가 가능

**규칙 B-002**: 시간대별 중복 배정 금지

- 동일 시간대(겹치는 flight_date/etd ~ ata)에 한 crew_member 가 여러 operational_schedule 의 crew_list 에 동시 등장할 수 없음

**규칙 B-003**: PIC 필수, SIC 선택

- operational_schedule.crew_list[].role 이 'PIC' 인 항목은 운항마다 정확히 1건 필수
- operational_schedule.crew_list[].role 이 'SIC' 인 항목은 선택 (0~1건)
- 역할은 대문자 (PIC / SIC / MECHANIC)

### 5.2 항공기 배정 규칙

**규칙 B-004**: 상태 기반 배정 가능성

- aircraft_info.status가 AVAILABLE인 경우에만 operational_schedule 배정 가능
- MAINTENANCE, GROUNDED 상태의 항공기는 배정 불가

**규칙 B-005**: 시간대별 중복 배정 금지

- 동일 시간대(겹치는 flight_date/etd ~ ata)에 한 aircraft_info를 여러 operational_schedule에 배정할 수 없음

### 5.3 예약 → 스케줄 전환 규칙

**규칙 B-006**: Confirmed 상태에서만 스케줄 생성

- reservation_contract.status 가 CONFIRMED 일 때, 디스패처가 해당 계약에 연결된 operational_schedule 을 생성 가능
- operational_schedule.reservation_contract_id 로 계약-운항 관계 추적

**규칙 B-007**: 스케줄 독립 생성 허용

- operational_schedule 을 계약 없이 직접 생성할 수 있음 (reservation_contract_id = NULL)

**규칙 B-008**: 예약 취소 시 스케줄 상태 변경

- reservation_contract.status 가 CANCELED 로 전환되면, 연관된 모든 operational_schedule 은 CANCELED 상태로 변경

**규칙 B-009**: 모든 스케줄 완료 시 계약 자동 완료

- reservation_contract 에 연결된 모든 operational_schedule 이 FINISHED 가 되면, reservation_contract.status 는 자동으로 COMPLETED 로 전환 가능

### 5.4 운항 상태 전환 규칙

**규칙 B-010**: PENDING → PLANNED 자동 전환

- operational_schedule 생성 직후 상태는 PENDING
- aircraft_id 와 PIC(`crew_list[].role='PIC'` 항목 1건) 가 모두 배정되면 자동으로 PLANNED 로 전환

**규칙 B-011**: PLANNED → CONFIRMED 조건부 전환

- PLANNED에서 CONFIRMED로 전환하려면 운항 허가(비행계획서 승인 등)가 완료되어야 함

**규칙 B-012**: ATD 기록 시 IN_FLIGHT 전환

- operational_schedule.atd (실제 출발 시각)가 기록되면 status는 자동으로 IN_FLIGHT로 전환

**규칙 B-013**: ATA 기록 시 FINISHED 전환

- operational_schedule.ata (실제 도착 시각) 가 기록되면 status 는 자동으로 FINISHED 로 전환
- 이때 crew_list[] 의 PIC 및 SIC crew_member.total_flight_hours 자동 갱신 (실제 비행시간 = ATA - ATD)

**규칙 B-014**: 취소 상태 전환

- operational_schedule은 IN_FLIGHT 상태를 제외한 모든 상태에서 CANCELED로 전환 가능

### 5.5 탑승객 정보 관리 규칙

**규칙 B-015**: 탑승객 마스터는 원본 데이터 보유

- customer_passenger는 개인 정보의 원본

**규칙 B-016**: 운항 탑승객 명단은 스냅샷 (임베디드)

- operational_schedule 생성/탑승 확정 시, 해당 운항의 탑승객을 operational_schedule.passenger_list 에 임베디드 항목(SchedulePassengerEntry)으로 기록
- 각 항목은 passengerId (customer_passenger.email 자연키) 외에도 passengerName, passengerWeight, baggageWeight, seatNo, cabinZone(FWD|MID|AFT), boardingStatus 를 함께 보존
- 이후 customer_passenger 원본이 변경/삭제되어도 과거 운항 기록의 passenger_list 는 변경되지 않음 (규제 제출용 증거 자료)

**규칙 B-017**: 탑승객 정보 일관성

- operational_schedule.passenger_list 의 탑승객 목록은 운항 확정 시점에 reservation_contract 합의된 탑승객 리스트와 일치해야 함

### 5.6 헬리포트 운영 규칙

**규칙 B-018**: 비활성 헬리포트 차단

- heliport_info.status가 INACTIVE인 경우, 해당 헬리포트를 departure 또는 arrival 으로 사용하는 신규 예약/스케줄 생성 불가
- 기존 스케줄은 영향받지 않음

**규칙 B-019**: 인가 이력 검증

- operational_schedule 생성 시, origin과 destination의 clearance가 현재 유효한지 검증
- status=ACTIVE이고 valid_from ≤ now ≤ valid_to인 레코드 필수

### 5.7 데이터 무결성 규칙

**규칙 B-020**: 비행시간 자동 갱신

- operational_schedule.status 가 FINISHED 가 되면, crew_list[] 에 포함된 PIC 및 SIC 의 crew_member.total_flight_hours 에 실제 비행시간(ata - atd) 을 추가

**규칙 B-021**: 일일 운항 로그 중복 방지

- daily_operation_log는 log_date 필드가 UNIQUE
- 동일 날짜에 여러 로그 생성 불가 (수정만 가능)

**규칙 B-022**: 탑승객 데이터 만료

- customer_passenger.privacy_expiry_date가 경과하면, 자동 삭제 처리 또는 별도 아카이빙 가능

---

## 6. 데이터 타입 정의

### 열거형 (Enum)

**aircraft_type**

- AW139: 어그스타웨스트랜드 AW139
- H160: 에어버스 H160
- 429-GX: Bell 429-GX
- (조직에서 정의한 다른 기종 추가)

**crew_role** (CrewResponse.role, crew_member.crew_role) — v2.5.0 대문자 정규화

**⚠️ v2.8.0 API 현황**: BE api.ts는 7종 유지: C/F/S/T/H/O/DISP. FE는 3종 축소(C=기장/F=부기장/DISP=관리사) + mission 축 7종으로 사용. BE swagger 정정 대기.

- C: 기장 (Pilot in Command)
- F: 부기장 (First Officer)
- S: 학생 (Student)
- T: 교관 (Instructor)
- H: 심사관 (Check Pilot)
- O: 관찰자 (Observer)
- DISP: 운항관리사 (Dispatcher)

**license_type** (crew_member.license_type)

- ATPL: Airline Transport Pilot
- CPL: Commercial Pilot
- PPL: Private Pilot

**operation_status** (operational_schedule.status)

- PENDING: 생성 직후, 기본 상태
- PLANNED: 기장, 항공기 배정 완료
- CONFIRMED: 모든 허가 완료, 비행계획서 승인
- IN_FLIGHT: 실제 출발 완료 (ATD 기록)
- FINISHED: 도착 완료 (ATA 기록)
- CANCELED: 취소

**reservation_contract_type**

- CHARTER: 전세 운항
- (자유 입력 가능)

**reservation_contract_status**

- DRAFT: 초안
- CONFIRMED: 확정
- EXECUTING: 운항 진행 중
- COMPLETED: 완료
- CANCELED: 취소

**heliport_type** (heliport_info.heliport_type) — v2.8.0 네이밍 정정

등록 분류 (ICAO FPL Field 3 기준):

- REGISTERED: Type A, 정규 헬리포트 (ICAO icao_code 보유)
- OFF_AIRPORT: Type B, 장외 헬리포트 (임시/비정규)

**heliport_subtype** (heliport_info.heliport_subtype) — 신규 v2.8.0

운영 목적 (type과 독립 축):

- PUBLIC: 공식 헬기장 (공항, 항공사 시설)
- PRIVATE: 민간 시설 헬기장 (기업, 호텔)
- HOSPITAL: 의료 시설 헬기장 (병원, 응급의료센터)
- MILITARY: 군용 헬리포트
- (자유 분류 가능)

**heliport_form** (heliport_info.heliport_form) — 신규 v2.8.0

물리적 형태 (type/subtype과 독립 축):

- SURFACE: 지표면 (평탄지 또는 확정 패드)
- ROOFTOP: 건물 옥상
- OFFSHORE: 해상 플랫폼

**heliport_status**

- ACTIVE: 운영 중
- INACTIVE: 비활성

**clearance_type**

- LANDING: 착륙 허가
- OVERNIGHT: 야박 허가
- (자유 입력 가능)

**aircraft_status**

- AVAILABLE: 운항 가능
- IN_FLIGHT: 운행 중
- MAINTENANCE: 정기/비정기 정비 중
- GROUNDED: 안전상 이유로 운항 금지
- RETIRED: 퇴역

**crew_status**

- ACTIVE: 운항 가능
- ON_LEAVE: 휴가 중
- RETIRED: 퇴직

**qualification_status**

- QUALIFIED: 유효 자격
- EXPIRED: 자격 만료
- SUSPENDED: 자격 정지

**passenger_group** (customer_passenger 구분 필드)

- INTERNAL: 내부 임직원
- EXTERNAL: 외부 고객

**privacy_consent**

- AGREED: 동의함
- PENDING: 대기 중
- WITHDRAWN: 철회함

**customer_company_status**

- ACTIVE: 계약 중
- SUSPENDED: 거래 중단
- INACTIVE: 비활성

**flight_rule** (operational_schedule.flight_rule, flightplan.flight_rules) — v2.7.0 신규

ICAO FPL Field 8 비행 규칙 (4자 단일값):

- I: Instrument Flight Rules (계기 비행)
- V: Visual Flight Rules (시계 비행)
- Y: VFR→IFR transition (시계에서 계기로 전환)
- Z: IFR→VFR transition (계기에서 시계로 전환)

⚠️ **확인 필요**: crew-currency-be-fields에서는 VFR/IFR/SVFR로 표기. BE 명세 정합 필요.

**mission** (CrewResponse.mission, crew_member.available_mission[]) — 신규 v2.8.0

BE swagger(api.ts)는 `mission`/`availableMission`을 **자유 문자열**로 직렬화하며 고정 enum 을 정의하지 않는다(예시값 `MEDEVAC`, `CARGO`). FE 는 `src/lib/status.ts` `MISSION_TYPE` 로 다음 7종 분류 체계를 사용한다:

- C: 기장 / F: 부기장 / S: 학생 / T: 교관 / H: 심사관 / O: 관찰자 / DISP: 운항관리사

⚠️ **확인 필요**: BE swagger 예시(MEDEVAC/CARGO)와 FE 코드 분류(C/F/S/T/H/O/DISP)가 상충. mission 코드 체계 확정은 BE 정합 필요([crew-role-mission-be-fields.md] 참조).

(조직에서 추가 정의 가능. `crew_member.available_mission[]` 선택 리스트로 관리)

**boarding_status** (SchedulePassengerEntry.boardingStatus)

- BOOKED: 예약됨
- CHECKED_IN: 체크인
- BOARDED: 탑승 완료
- NO_SHOW: 미탑승
- CANCELED: 취소

**member_type** (crew_member.member_type)

- INTERNAL: 내부 승무원
- EXTERNAL: 외부 계약 승무원

**document_type** (DocumentResponse.type) — v2.9.0 통합 17종

- FPL: 비행계획서
- WB: 중량평형
- BRIEFING_SHEET: 운항 브리핑
- DAILY_FLIGHT_LOG: 일일 운항 로그
- LOGBOOK: 파일럿 로그북 (기단 단위, v0.61.2)
- TAKEOFF_LANDING_PERMIT: 이착륙 허가
- OFF_AIRPORT_LANDING_PERMIT: 장외 이착륙장 허가 (신규 v2.9.0, PK=heliportCode. v2.9.1 에서 구 `HELIPORT_LANDING_PERMIT` 에서 rename — 옛 이름 참조가 남아 있으면 404)
- FLIGHT_CAREER_CERTIFICATE: 비행경력증명서
- FLIGHT_EXPERIENCE_CERTIFICATE: 비행경험증명서
- FLIGHT_EXPERIENCE_RETENTION: 비행경험유지증명서
- PASSENGER_MANIFEST: 탑승객 명단
- AIRWORTHINESS_CERTIFICATE: 감항증명서 (신규 v2.6.0)
- OPERATING_LIMITATIONS: 운용한계지정서 (신규 v2.9.0, PK=registrationNo)
- NOISE_CERTIFICATE: 소음증명서 (신규 v2.9.0, PK=registrationNo)
- REGISTRATION_CERTIFICATE: 항공기 등록증명서 (신규 v2.9.0, PK=registrationNo)
- RADIO_STATION_LICENSE: 무선국 허가증 (신규 v2.9.0, PK=registrationNo)
- OFP: 운항 비행계획서 (신규 v2.8.0)

> PK 필드: DocumentResponse 는 type 별 자연키를 별도 컬럼으로 갖는다 — `scheduleId`(FPL/WB/BRIEFING_SHEET/PASSENGER_MANIFEST/TAKEOFF_LANDING_PERMIT) / `docDate`(DAILY_FLIGHT_LOG) / `registrationNo`(LOGBOOK·감항·운용한계·소음·등록·무선국) / `employeeNo`(FCC/FEC/FER) / `ofpId`(OFP) / `heliportCode`(OFF_AIRPORT_LANDING_PERMIT, 신규 v2.9.0).

**event_category** (system_event_log.event_category)

BE free-string. FE 는 `lib/status.ts` 에서 받은 문자열을 그대로 표시. 관측된 값(미확정 enum):

- SCHEDULE_STATUS_CHANGE: 스케줄 상태 변경
- FLIGHT_HOURS_ACCRUED: 비행시간 누적
- FLIGHT_HOURS_REVERSED: 비행시간 감산
- CREW_LICENSE_EXPIRED_WARN: 면허 만료 경고
- CREW_MEDICAL_EXPIRED_WARN: 신체검사 만료 경고
- SCHEDULE_OVERDUE_WARN: 스케줄 지연 경고

**severity** (system_event_log.severity)

- INFO
- WARN
- ERROR
- CRITICAL
- DEBUG

**permit_status** (military_permit.status)

- ACTIVE: 유효
- EXPIRED: 만료
- SUSPENDED: 정지

> `ops_clearance.status` 는 별개 — BE swagger 상 free-string (관측 예시 `APPROVED`, `@enum` 없음). enum 미확정, ⚠️ BE 협의 필요.

**weather_data_type** (weather_cache.data_type)

- METAR: 메타 정보
- TAF: 예보
- NOTAM: NOTAM
- SIGMET: 시그멧

---

## 7. 중요 관계 시각화

### 7.1 예약에서 운항까지의 데이터 흐름

```
customer_company (거래처)
    ↓ (계약 체결)
reservation_contract (예약 계약, status: CONFIRMED)
    └─ → (디스패처가 계약 기반으로 운항편 직접 생성, B-006)
        operational_schedule (운항 스케줄, 1:N)
            ├─ flight_date/etd/eta/atd/ata (편 단위 정보)
            ├─ aircraft_id (기체 배정)
            ├─ crew_list[] JSONB (임베디드: CrewResponse — PIC 필수, SIC/MECHANIC 선택)
            ├─ passenger_list[] JSONB (임베디드 스냅샷: SchedulePassengerEntry)
            ├─ flightplan (1:N + version, fplId 합성)
            ├─ briefing_sheet (1:N + version, briefingSheetId 합성)
            ├─ weight_balance (1:N + version, wbId 합성)
            │
            └─ → (실제 운항)
                atd 기록 → status: IN_FLIGHT
                ata 기록 → status: FINISHED
                    └─ crew_list[] PIC/SIC 의 crew_member.total_flight_hours 자동 갱신
                    └─ reservation_contract.status: COMPLETED (계약 내 모든 편 FINISHED 시)
```

### 7.2 승무원 배정 데이터 흐름

```
crew_member (승무원)
    ├─ employee_no (자연키), name, license_type
    ├─ total_flight_hours (누적 시간)
    │
    ├─ crew_experience[] (기종별 경력)
    │   ├─ aircraft_type (자격 보유 기종)
    │   ├─ flight_hours (기종별 누적 시간)
    │   └─ status (QUALIFIED 필수)
    │
    ├─ operational_schedule.crew_list[] 임베디드 항목(CrewResponse)으로 배정
    │   └─ { crewId(employeeNo), role(PIC/SIC/MECHANIC), assignedAt, assignedBy }
    │
    └─ operational_schedule.status=FINISHED 시
        └─ total_flight_hours 자동 갱신
```

### 7.3 문서 엔티티 버전 관리 (1:N + version)

```
operational_schedule (1건)
    ├─ flightplan (1:N + version 이력)
    │   ├─ id=uuid-v1, version=1, ...
    │   ├─ id=uuid-v2, version=2, ... (최신)
    │   └─ id=uuid-v3, version=3, ... (최신)
    │
    ├─ briefing_sheet (1:N + version 이력)
    │   ├─ id=uuid-b1, version=1, ...
    │   └─ id=uuid-b2, version=2, ... (최신)
    │
    └─ weight_balance (1:N + version 이력)
        ├─ id=uuid-w1, version=1, ...
        └─ id=uuid-w2, version=2, ... (최신)

→ ScheduleResponse.fplId/briefingSheetId/wbId 는 "최신 version row 의 id" 합성 필드
  (DB 컬럼 없음, API 응답 시 조회해서 채움)
```

### 7.4 탑승객 관리 데이터 흐름

```
customer_passenger (탑승객 마스터, 원본 데이터)
    ├─ email (자연키)
    ├─ passenger_name, phone, weight_kg
    ├─ privacy_consent (AGREED/PENDING/WITHDRAWN)
    ├─ privacy_expiry_date
    └─ (soft delete 지원)

    ↓ (운항 시점에 임베디드 스냅샷 생성)

operational_schedule.passenger_list[] (운항 탑승객 명단, JSONB 임베디드)
    ├─ passengerId (customer_passenger.email 자연키 참조)
    ├─ passengerName (탑승객 이름 snapshot)
    ├─ passengerWeight (체중 snapshot)
    ├─ baggageWeight (수하물 snapshot)
    ├─ seatNo (좌석 snapshot)
    ├─ boardingStatus (BOOKED/CHECKED_IN/BOARDED/NO_SHOW/CANCELED)
    └─ (스냅샷이므로 이후 원본 변경/삭제와 무관)
```

### 7.5 일일 운항 로그 (Daily Operation Log)

```
daily_operation_log (log_date UNIQUE, 날짜 단위 운영 요약)
    ├─ log_date (자연키 + UNIQUE)
    ├─ schedule_id (FK, nullable — 독립 로그 이벤트 시)
    ├─ version (1부터 시작)
    │
    ├─ 편수 지표:
    │  ├─ total_flights
    │  ├─ completed_flights
    │  ├─ cancelled_flights
    │  └─ delayed_flights
    │
    ├─ 시간/인원/연료:
    │  ├─ total_flight_time (decimal h)
    │  ├─ total_passengers (int)
    │  └─ total_fuel_consumed (decimal L)
    │
    ├─ 기상/NOTAM:
    │  ├─ weather_summary (text)
    │  └─ notam_info (text)
    │
    ├─ 당직 정보:
    │  ├─ duty_dispatcher (string)
    │  ├─ duty_manager (string)
    │  └─ standby_crew (TEXT — 자유 텍스트 또는 JSON 배열 문자열)
    │
    └─ 기타:
       ├─ issues (발생 이슈)
       ├─ remarks (비고)
       └─ handover_notes (인수인계 메모)

→ v2.5.0: morning/day/evening/night_duty_summary (폐기) → 통합 single row
```

---

## 8. 제약조건 및 인덱스 전략

### 8.1 Unique Constraints

| 필드                    | 테이블               | 설명                      |
| ----------------------- | -------------------- | ------------------------- |
| registration_no         | aircraft_info        | 항공기 등록번호           |
| employee_no             | crew_member          | 승무원 사원번호           |
| heliport_code           | heliport_info        | 헬리포트 코드             |
| business_no             | customer_company     | 사업자 등록번호           |
| email                   | customer_passenger   | 탑승객 이메일 (자연키)    |
| contract_no             | reservation_contract | 계약 번호                 |
| permit_no               | military_permit      | 군허가 번호               |
| clearance_no            | ops_clearance        | 운항허가 번호             |
| waypointCode            | waypoint             | 웨이포인트 코드           |
| log_date                | daily_operation_log  | 일일 로그 기준 날짜       |
| setting_key             | app_setting          | 시스템 설정 키            |

### 8.2 Foreign Key Constraints

| 관계                                      | ON DELETE | 설명                                                                  |
| ----------------------------------------- | --------- | --------------------------------------------------------------------- |
| reservation_contract → customer_company   | RESTRICT  | 고객사 삭제 시 계약 삭제 불가                                         |
| operational_schedule → reservation_contract | SET NULL  | **v2.5.0**: 계약 삭제 시 운항의 계약 참조만 제거 (운항 자체는 보존)  |
| flightplan → operational_schedule         | CASCADE   | 운항 삭제 시 비행계획서 자동 삭제                                     |
| briefing_sheet → operational_schedule     | CASCADE   | 운항 삭제 시 브리핑 자동 삭제                                         |
| weight_balance → operational_schedule     | CASCADE   | 운항 삭제 시 W&B 자동 삭제                                            |
| daily_operation_log → (날짜)              | -         | 날짜는 유니크하며 단일 레코드                                         |
| crew_experience → crew_member             | CASCADE   | 승무원 삭제 시 기종별 경력 자동 삭제                                  |
| clearance → heliport_info                 | CASCADE   | 헬리포트 삭제 시 인가 이력 자동 삭제                                  |
| military_permit → heliport_info (departure/arrival) | RESTRICT | 헬리포트 삭제 시 군허가 삭제 불가 |
| ops_clearance → operational_schedule      | SET NULL  | 운항 삭제 시 운항허가 참조만 제거                                     |

> **v2.5.0 임베디드 JSONB 무결성**: `operational_schedule.crew_list[].crewId` / `passenger_list[].passengerId` 는 임베디드 참조이므로 별도 FK 가 아니나, 애플리케이션 레이어에서 유효성 검증(존재·자격·중복) 필수. customer_passenger 는 soft delete (privacy_expiry) 지원이므로 마스터가 만료되어도 임베디드 스냅샷은 그대로 보존됨.

### 8.3 인덱스 전략

**성능 인덱스** (조회 최적화):

- aircraft_info.registration_no (항공기 검색)
- aircraft_info.status (상태별 조회)
- crew_member.employee_no (승무원 검색)
- crew_member.status (상태별 조회)
- heliport_info.heliport_code (헬리포트 검색)
- customer_company.business_no (고객사 검색)
- customer_passenger.email (탑승객 검색)
- reservation_contract.contract_no (계약 검색)
- reservation_contract.company_id (고객별 계약 조회)
- operational_schedule.status (상태별 집계)
- operational_schedule.flight_date (날짜 범위 조회)
- operational_schedule.etd / eta (시간 범위 조회)
- operational_schedule.aircraft_id (항공기별 스케줄)
- operational_schedule.departure_heliport_id / arrival_heliport_id (노선별 조회)
- operational_schedule.reservation_contract_id (계약별 운항 조회)
- daily_operation_log.log_date (날짜별 조회)
- military_permit.permit_no (군허가 검색)
- waypoint.waypoint_code (웨이포인트 검색)

> **v2.5.0 JSONB 임베디드 리스트 인덱스**: `operational_schedule.crew_list[].crewId` / `passenger_list[].passengerId` 는 임베디드 항목이므로 BE 가 사용하는 DB 엔진에 따라 GIN 인덱스 (PostgreSQL) 또는 보조 매핑 테이블 운영이 필요할 수 있음 — 승무원별/탑승객별 운항 이력 조회 성능 검증 후 결정.

### 8.4 검증 에러코드 (v2.10.0)

이착륙 수행자 및 운항관리사 허가 관련 endpoint 의 검증 에러코드:

| 코드     | HTTP | 적용 Endpoint | 설명 |
| -------- | ---- | ----------- | ---- |
| SCH_033  | 400  | PATCH /operational-schedules/{id}/actual-times, PATCH /operational-schedules/{id}/operation | 이착륙 수행자(takeoffBy/landingBy)가 해당 편 crew_list 에 배정된 사번이 아닌 경우. 유효한 crew_list 배정 인원의 employeeNo 만 허용. |
| SCH_034  | 400  | PATCH /operational-schedules/{id}/actual-times, PATCH /operational-schedules/{id}/operation | 이착륙 횟수(takeoffCount/landingCount)가 1 미만인 경우. 1 이상의 정수만 허용. |
| SCH_035  | 400  | PATCH /operational-schedules/{id}/dispatch-approval, PATCH /operational-schedules/{id}/operation | 운항관리사 허가(dispatchApproved=true) 시 ATD·ATA 가 모두 기록되어 있어야 함. 둘 중 하나라도 null 이면 발생. |
| SCH_036  | 409  | PATCH /operational-schedules/{id}/dispatch-approval | 운항관리사 허가 취소(dispatchApproved=false) 시 엔진시각(engineOn 또는 engineOff) 이 이미 기록되어 있는 경우. 정비사 입력이 있는데 허가를 철회하면 정합성 위반. |
| SCH_037  | 400  | PATCH /operational-schedules/{id}/engine-times, PATCH /operational-schedules/{id}/operation | 엔진시각(engineOn/engineOff) 입력 시 운항관리사 허가(dispatchApproved=true) 필수. 미허가 상태에서는 엔진시각 기록 불가. |
| SCH_038  | 400  | PATCH /operational-schedules/{id}/actual-times, PATCH /operational-schedules/{id}/operation | 이미 기록된 ATD/ATA 를 정정할 때 운항관리사 허가 필수. 허가 후에만 기록된 시각 변경 가능. |

---

## 9. 선택적 확장 엔티티

향후 비즈니스 요구사항에 따라 추가 가능:

### 9.1 aircraft_maintenance (항공기 정비 기록)

항공기 정기/비정기 정비 이력 관리.

```
aircraft_maintenance {
    id (PK, UUID)
    aircraft_info_id (FK, registration_no)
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
2. **운영 데이터 이행**: 기존 시스템의 예약/운항 데이터를 새 구조로 변환
   - reservation_schedule 데이터 → operational_schedule 로 1:1 이행
   - flight_passenger_manifest 데이터 → operational_schedule.passenger_list[] 임베디드로 이행 (이행 시점에 customer_passenger 로부터 snapshot 복사)
   - operation_crew 데이터 → operational_schedule.crew_list[] 임베디드로 이행
3. **임베디드 스냅샷 보존**: passenger_list[].passengerName/passengerWeight/baggageWeight 이 이행 시점 마스터 값을 정확히 복사했는지 검증
4. **관계 검증**: 모든 FK 관계 및 제약조건 검증

### 10.2 배포 순서

1. **스키마 생성**: 모든 테이블 및 인덱스 생성 (롤백 계획 수립)
2. **마스터 데이터**: aircraft_info, heliport_info, crew_member, customer_company, waypoint 로드
3. **운영 데이터**: reservation_contract, operational_schedule (crew_list/passenger_list 임베디드 포함) 이행
4. **문서 데이터**: flightplan, briefing_sheet, weight_balance, daily_operation_log 이행
5. **부가 데이터**: military_permit, clearance, ops_clearance 로드
6. **검증 및 테스트**: FK, UNIQUE 제약 검증 및 비즈니스 규칙 테스트, 임베디드 스냅샷 무결성 검증

### 10.3 검증 체크리스트

- [ ] v2.5.0 기준 21개 테이블 생성 완료 (deprecated 3종 제외)
- [ ] PK(자연키), UK, FK 모두 정의 완료
- [ ] operational_schedule.crew_list / passenger_list JSONB 컬럼 정의 및 검증 로직 구현
- [ ] NOT NULL 제약 정확함
- [ ] ON DELETE 정책 설정 완료
- [ ] 모든 인덱스 생성 완료
- [ ] 마스터 데이터 로드 완료
- [ ] FK 관계 검증 (무결성 확인)
- [ ] 이력 데이터 마이그레이션 완료
- [ ] 기존 시스템과의 데이터 매핑 검증
- [ ] 백업 및 롤백 계획 수립
- [ ] flightplan/briefing_sheet/weight_balance 버전 이력 검증 (1:N 구조)
- [ ] daily_operation_log 날짜 UNIQUE 제약 검증

---

## 11. v2.5.0 주요 변경 사항 요약

| 항목 | 변경 전 | 변경 후 | 설명 |
| ---- | ------- | ------- | ---- |
| **PK 스킴** | UUID 자동생성 | 비즈니스 자연키 | aircraft_info.registrationNo / crew_member.employeeNo / customer_company.businessNo / customer_passenger.email / heliport_info.heliportCode / reservation_contract.contractNo / military_permit.permitNo / ops_clearance.clearanceNo / waypoint.waypointCode 모두 자연키로 전환. id 필드는 호환 shim만 유지 |
| **테이블명** | operation_schedule | operational_schedule | 명확성 강화 |
| **승무원 배정** | operation_crew (별도 테이블, N:M) | operational_schedule.crew_list JSONB | CrewResponse[] 임베디드 리스트. role enum 대문자화 (pic/sic/crew → PIC/SIC/MECHANIC) |
| **탑승객 명단** | flight_passenger_manifest (별도 테이블, N:M) | operational_schedule.passenger_list JSONB | SchedulePassengerEntry[] 임베디드 스냅샷. 필드 확장 (passengerWeight/baggageWeight/boardingStatus 신설) |
| **문서 엔티티** | 1:1 (flightplan/briefing_sheet/weight_balance) | 1:N + version 이력 | 각 운항별 버전 이력 추적. DB 컬럼 제거, 응답은 fplId/wbId/briefingSheetId 합성 필드로 제공 |
| **daily_operation_log** | morning/day/evening/night_duty_summary 분리 | 통합 single-row + 필드 확장 | totalFlights/completedFlights/cancelledFlights/delayedFlights/totalFlightTime/totalPassengers/totalFuelConsumed/weatherSummary/issues/remarks/dutyDispatcher/dutyManager/standbyCrew/notamInfo/handoverNotes 신설. 날짜 단위 운영 요약 집계. |
| **신규 엔티티** | - | military_permit + waypoint | 군 운항 허가 및 경로 웨이포인트 관리 (신규 v2.5.0) |
| **신규 엔티티** | - | ops_clearance | 운항 허가 추적 (신규 v2.5.0) |
| **스냅샷 기획** | name_snapshot/contact_snapshot | passengerName/passengerWeight/baggageWeight/boardingStatus | SchedulePassengerEntry JSONB 필드 확장으로 W&B 계산 및 탑승 상태 추적 강화 |

---

## 참고 자료

- [도메인 정의서](./1-domain-definition.md) — 엔티티 상세 정의 및 비즈니스 규칙
- [PRD](./2-prd.md) — 제품 요구사항 및 기술 스택
- [프로젝트 구조](./4-project-structure.md) — 코드 구조 및 구현 원칙
- [실행계획](./7-execution-plan.md) — Phase 별 백엔드 API 연동 체크리스트 및 진행 상황
- [도메인 관계 가이드 (FE 상세 폼 참조)](./10-domain-relations.md) — 본 ERD를 바탕으로 예약/운항/자원 관계·상태 전환·UX 체크포인트를 추린 FE 개발 참조 요약본

---

**문서 제어**

| 항목             | 내용                |
| ---------------- | ------------------- |
| 최종 검토일      | 2026-06-11          |
| 다음 검토 예정일 | 백엔드 구현 완료 후 |
| 담당자           | junghoon            |
| 승인 상태        | 진행 중             |
