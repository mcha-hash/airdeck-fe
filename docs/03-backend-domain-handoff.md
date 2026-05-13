# AirDeck 백엔드 도메인 핸드오프 가이드 (BE 공유용)

| 항목       | 내용       |
| ---------- | ---------- |
| 버전       | 1.6.0      |
| 작성일     | 2026-04-22 |
| 수정일     | 2026-05-12 |
| 작성자     | junghoon   |
| 대상 독자  | 백엔드 개발자 |
| 기준 ERD   | v2.2.0 (reservation_schedule / operation_crew / flight_passenger_manifest 폐기) |

> **2026-05-12 업데이트 (v1.6.0)** [sync-api 후속]: **W&B 리소스 독립화 + 스키마 재설계**. `/operational-schedules/{id}/wb` (및 alias `/.../weight-balance`) 폐기 → `POST /api/v1/weight-balances?scheduleId=...` (생성), `GET/PUT /api/v1/weight-balances/{scheduleId}` (단건/수정), `GET /api/v1/weight-balances/{scheduleId}/versions` (이력) 으로 standalone 리소스화. `WeightBalanceRequest` 단일 스키마 → `WeightBalanceCreateRequest` / `WeightBalanceUpdateRequest` 분리. **Response 구조 재설계**: 기존 평면 필드(`fuelWeight`/`baggageWeight`/`takeoffWeight`/`cgPosition`/`withinLimits` 등) → nested 구조 (`aircraft: { type, regNo, ... }` / `load: { fuelKg, baggageKg, paxZones[] }` / `snapshot: {...}` / `result: { takeoffWeightKg, landingWeightKg, cgPercentMac, checks: { withinLimits }, aggregates: { takeoffWeight: { weightKg }, ... } }`). FE 영향: `src/services/weight-balance.ts` BASE 경로 변경 + `src/components/schedule/schedule-wb-tab.tsx` 폼 nested 접근 일괄 마이그레이션 완료.
>
> **2026-05-12 업데이트 (v1.5.0)**: BE FPL 데이터 영속화 정책 복귀, Briefing Packet→Briefing Sheet rename, file-metadata→documents 통합, Daily Flight Log 신설 반영. §6.2 Endpoint 분리 표의 PDF 생성·보관 endpoint 4종 모두 `{scheduleId|date}` path 로 정확히 반영. Document Data endpoint: FPL `POST/GET/PUT /api/v1/flightplans/{id}`, W&B `/operational-schedules/{id}/wb` 유지(v1.6 에서 standalone 으로 재이전), Briefing Sheet `POST/GET/PUT /api/v1/briefing-sheets/{id}` 신규, Daily Flight Log `POST/GET/PUT /api/v1/daily-flight-logs/{id}` 신규. 단일 File DB: file-metadata 폐기 → documents 단일 리소스로 통합. archive 라이프사이클 추가. 후속 FE 요청 사항은 `04-backend-todo.md` #20 / #21 참조.
>
> **2026-04-28 업데이트 (v1.3.0)**: `operation_crew` / `flight_passenger_manifest` 두 테이블이 추가로 폐기되어, 운항 승무원 배정과 탑승객 명단이 모두 `operation_schedule` 의 임베디드 리스트(`crew_assignments[]` / `passengers[]`) 로 통합됨. 탑승객 스냅샷 의미는 `passengers[].name_snapshot` / `passengers[].contact_snapshot` 복사 보존 방식으로 유지 (B-016).
>
> **2026-04-24 업데이트**: 핵심 도메인 7개 테이블 PK 가 UUID → 비즈니스 키(`registration_no`/`heliport_code`/`business_no`/`employee_no`/`email`/`contract_no`/`setting_key`)로 전환. Response 에 `id?` 호환 shim 유지(값은 PK 와 동일). `AircraftResponse` 만 shim 없이 `registrationNo?` 직접 노출. `ScheduleListRequest.reservationContractId` 서버 필터 파라미터 추가(#5 완료). FE 측 UI Selector/FK body/폼 required 필드(email, businessNo) 반영 완료. (`04-backend-todo.md` #8, #5 완료 섹션 참조)
>
> **2026-04-23 업데이트**: `reservation_schedule` 제거 반영. 이제 `reservation_contract` → `operation_schedule` 직결. `/api/v1/user-roles/{userId}`, `/api/v1/frontend-settings`, `/api/v1/user-settings` 신규 엔드포인트 반영.

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [ERD v2.0.1](./01-erd.md) — 엔티티/필드/제약 완전 명세
- [도메인 관계 가이드 (FE 상세 폼 참조)](./10-domain-relations.md) — FE 관점 요약본
- [실행계획](./02-execution-plan.md) — 협업 일정 및 Phase 진행
- [백엔드 수정 요청 트래커](./04-backend-todo.md) — FE가 요청한 BE 변경 사항 3건

---

## 1. 이 문서의 목적

FE 팀이 현재 이해한 **도메인 흐름**, **상태 전환 규칙**, **자원 배정 제약**을 BE 개발자에게 공유하고, **BE 구현 시 확인할 체크포인트**와 **현재 FE가 요청 중인 BE 변경 사항**을 연계하기 위한 문서입니다.

ERD(`01-erd.md`)는 **스키마 기준 전체 명세**이고, `10-domain-relations.md`는 **FE 폼 구현 관점의 재정렬**이라면, 본 문서는 **BE가 책임져야 할 트리거 지점 + 현재 FE의 대기 요청**을 정리한 협업 체크리스트입니다.

---

## 2. 핵심 엔티티 2축 (2026-04-23 개정)

| 엔티티 | 역할 | 생성 조건 |
|---|---|---|
| `reservation_contract` | 거래처 기간 단위 계약. 여러 운항편을 하나의 계약으로 묶음 | 영업이 거래처와 합의 후 수동 생성 |
| `operation_schedule` | 실제 자원(기체·승무원·헬리포트) 배정된 실행 단위. 예약 요청과 실운항을 모두 포괄 | 디스패처가 예약 상세에서 생성, 또는 독립 생성(B-007) |

**카디널리티** (2026-04-24 연결 FK 반영)
```
customer_company  1 ── *  reservation_contract  1 ── *  operation_schedule
                                           (reservation_contract_id FK)
```

> **2026-04-24 갱신**: `operation_schedule.reservation_contract_id` FK 및 `ScheduleListRequest.reservationContractId` 서버 필터 파라미터 모두 BE 반영 완료 (#5 완료). FE 는 아직 클라이언트 사이드 필터링 사용 중이며 서버 필터 전환은 후속 작업.

---

## 3. 상태 전환 규칙 — BE에서 트리거해야 하는 지점

### 3.1 상태 전환 다이어그램

```
[contract]              DRAFT → CONFIRMED → EXECUTING → COMPLETED
                                    ↘ CANCELED → 하위 운항 모두 CANCELED (B-008)
[operation_schedule]    PENDING ─→ PLANNED (B-010, 기체 + crew_assignments[].role='pic')
                                ─→ CONFIRMED (B-011, FPL 승인)
                                ─→ IN_FLIGHT (B-012, ATD 기록)
                                ─→ FINISHED → crew_assignments[] PIC/SIC 비행시간 갱신 (B-013, B-020)
```

### 3.2 각 규칙별 BE 구현 관점

| 규칙 | 트리거 | BE 책임 | 체크포인트 |
|---|---|---|---|
| **B-008** | contract CANCELED | 하위 모든 operation_schedule → CANCELED 자동 전이 | 트랜잭션 원자성. IN_FLIGHT 운항 포함 시 거부(B-014). CASCADE DELETE vs 상태 UPDATE 판단 필요 |
| **B-009** | 계약 내 모든 operation_schedule FINISHED | contract → COMPLETED 자동 전환 | 배치 확인 쿼리 vs 이벤트 기반 판단 필요 |
| **B-010** | 기체 + PIC 모두 배정 완료 | operation PENDING → PLANNED 자동 | `operation_schedule.crew_assignments[]` 임베디드 리스트에서 `role='pic'` 항목 1건 존재 + `aircraft_info_id` NOT NULL 확인 시점. 어느 API에서 실행? (POST/PUT schedule 의 crew_assignments 변경 시) |
| **B-011** | FPL 승인 완료 | PLANNED → CONFIRMED 자동 | operation_flightplan.status=APPROVED 감지 시 실행. 이벤트 훅 or 폴링? |
| **B-012** | actual_departure(ATD) 기록 | CONFIRMED → IN_FLIGHT 자동 | PATCH `/operation-schedules/{id}/times`에서 actual_departure 입력 시 실행. 검증: 예정 시간보다 뒤일 수 없음? |
| **B-013** | actual_arrival(ATA) 기록 | IN_FLIGHT → FINISHED + crew 비행시간 갱신 | B-020과 동일 트랜잭션. 비행시간 = ATA - ATD (분 or 시간 단위?). PIC/SIC만 갱신 or CREW도? |
| **B-014** | (제약) IN_FLIGHT 상태 | CANCELED 전환 불가. 그 외 상태에서만 취소 가능 | status check before CANCELED update |

---

## 4. 자원 배정 규칙 — 동시성/참조 무결성

### 4.1 기종 자격 (B-001)

```sql
-- FE가 operation_schedule.crew_assignments[] 에 신규 항목 추가 요청 시, BE가 다음을 검증해야 함
SELECT crew_experience
  FROM crew_experience
 WHERE crew_member_id = ?
   AND aircraft_type = (SELECT aircraft_type FROM aircraft_info WHERE id = ?)
   AND qualification_status = 'QUALIFIED'
```

**BE 구현점**: `POST /operation-schedules` / `PUT /operation-schedules/{id}` 의 `crew_assignments` 필드 변경 시(또는 별도 서브리소스 PATCH 가 있다면 거기서) validation layer 에서 위 쿼리 실행.

### 4.2 동일 시간대 중복 배정 금지 (B-002: 승무원, B-005: 기체)

```sql
-- 승무원 중복 배정 check (B-002) — crew_assignments[] 가 JSON 배열인 경우 (Postgres 가정)
SELECT COUNT(*)
  FROM operation_schedule os
 WHERE EXISTS (
         SELECT 1
           FROM jsonb_array_elements(os.crew_assignments) ca
          WHERE ca->>'crew_member_id' = ?
       )
   AND os.estimated_departure < ? (신규 ATA)
   AND os.estimated_arrival > ? (신규 ETD)
   AND os.status NOT IN ('CANCELED', 'FINISHED')  -- 제외할 상태?
-- ※ 보조 매핑 테이블(예: operation_schedule_crew_member_idx) 운영 시 단순 JOIN 으로 대체 가능

-- 기체 중복 배정 check (B-005)
SELECT COUNT(*)
  FROM operation_schedule
 WHERE aircraft_info_id = ?
   AND estimated_departure < ? (신규 ATA)
   AND estimated_arrival > ? (신규 ETD)
   AND status NOT IN ('CANCELED', 'FINISHED')
```

**BE 구현점**: 
- 애플리케이션 validation layer에서 실행 (DB 제약보다 사용자 친화적 에러)
- 조회 후 저장 사이 race condition 방지 → 트랜잭션 격리 수준 REPEATABLE READ 이상
- FE와 BE가 동일하게 시간 겹침 판정 필수

### 4.3 헬리포트 인가 유효성 (B-019)

```sql
-- operation_schedule 생성 시 origin/destination 각각 검증
SELECT * FROM heliport_clearance
 WHERE heliport_info_id = ? (origin or destination)
   AND clearance_status = 'ACTIVE'
   AND valid_from <= NOW()
   AND valid_until > NOW()
 LIMIT 1
```

**BE 구현점**: 스케줄 생성/수정 시 origin + destination 각각 유효한 clearance 확인. NULL clearance 허용 여부 확정 필요.

---

## 5. 탑승객 스냅샷 모델 (B-016/017)

```
customer_passenger (원본 마스터)
    ↓ (operation_schedule 생성/탑승 확정 시점에 임베디드 스냅샷 복사)
operation_schedule.passengers[] (임베디드 스냅샷 리스트)
    ├─ customer_passenger_id (원본 참조)
    ├─ name_snapshot         (운항 당시 마스터 name 복사)
    ├─ contact_snapshot      (운항 당시 마스터 contact 복사)
    ├─ seat_number
    ├─ notes
    └─ (이후 원본 변경/삭제와 무관 — 항공법 증거 자료 보존)
```

**BE 책임**:
1. `POST /operation-schedules` 또는 `PUT /operation-schedules/{id}` 의 `passengers` 필드 처리 시, 각 항목에 대해 `customer_passenger` 마스터에서 `name`/`contact` 를 읽어 `name_snapshot`/`contact_snapshot` 에 복사 저장 (FE 가 보낸 값을 신뢰하지 않고 BE 에서 복사 — 위변조 방지).
2. 이미 저장된 `passengers[]` 항목의 `name_snapshot`/`contact_snapshot` 은 customer_passenger 원본 수정/삭제와 무관하게 보존.
3. 스냅샷 불변성 강제: 운항이 `FINISHED` / `CANCELED` 상태로 종결된 후에는 `passengers[]` 의 `name_snapshot`/`contact_snapshot` 직접 변경을 거부 (좌석 정정 등 운영상 수정이 필요한 경우 별도 정책 정의).
4. 영업/계약 단계에서 합의된 탑승객 목록(예: 계약서 첨부)과 `passengers[]` 의 일관성 검증 (B-017).

---

## 6. 운항 문서 관계

### 6.1 문서 4종 PK 전략 (2026-05-12 통합 정리)

| 출력 문서 | PK | 개정 처리 | Data 모델 |
|---|---|---|---|
| **FPL** (Flight Plan) | `scheduleId` (UUID, operation_schedule FK) | `version` 필드 +1 (1:N) | `operation_flightplan` ※ #17 — BE 데이터 저장 폐기, PDF 첨부 only |
| **Weight & Balance** | `scheduleId` (UUID) | `version` 필드 +1 (1:N) | `weight_balance` |
| **Briefing Sheet** | `scheduleId` (UUID) | `version` 필드 +1 (1:N) | `briefing_packet` (관계 확정 필요 — #18) |
| **Daily Flight Log** | `operation_date` (DATE) | 날짜당 1건(B-021 UNIQUE) — 수정만 | `daily_operation_log` |

### 6.2 Endpoint 분리 (sync 2026-05-12 확인)

| 영역 | 책임 | Controller / Endpoint |
|---|---|---|
| **PDF 생성·보관** | 각 문서별 PDF 렌더 + documents 영속화 | `document-fpl-controller` / `document-wb-controller` / `document-briefing-sheet-controller` / `document-daily-flight-log-controller` → 통합 `GET /api/v1/documents/{type}/{key}` (FPL/WB/Briefing: `{scheduleId}`, Daily Log: `{date}`) ※ sync 2026-05-12 확인 |
| **Document Data** | 본문 데이터 CRUD (계산값·요약·라우트 등) | FPL: `POST/GET/PUT /api/v1/flightplans/{id}` (신규, 데이터 영속화 정책 복귀), W&B: `POST /api/v1/weight-balances?scheduleId=...` + `GET/PUT /api/v1/weight-balances/{scheduleId}` + `GET /.../versions` (v1.6.0 standalone 화), Briefing Sheet: `POST/GET/PUT /api/v1/briefing-sheets/{id}` (신규, briefing_packet 개념 정의 필요), Daily Flight Log: `POST/GET/PUT /api/v1/daily-flight-logs/{id}` (신규) |
| **단일 File DB** | 4종 PDF 파일 통합 보관 + Trash/Archive 라이프사이클 | file-metadata 폐기 → documents 단일 리소스로 통합. `DocumentResponse.type` enum (`DAILY_FLIGHT_LOG | FPL | WB | BRIEFING_SHEET`). Archive 라이프사이클 추가 |

### 6.3 도메인 매핑

| 도메인 엔티티 | operation_schedule 관계 | 특이사항 |
|---|---|---|
| `operation_flightplan` (폐기) → `flightplan` (신규) | 1:1 | FPL. BE 가 데이터 영속화 정책으로 복귀. `/api/v1/flightplans/{id}` POST/GET/PUT 신설 (sync 2026-05-12). 상태: DRAFT→FILED→APPROVED→ACTIVE→CLOSED |
| `briefing_packet` → `briefing_sheet` (rename) | 1:1 | 기상/NOTAM 요약. weather_cache 참조(N:0..1). `/api/v1/briefing-sheets/{id}` POST/GET/PUT/DELETE + `/{id}/confirm-pic` 신설 (sync 2026-05-12). 상태 및 데이터 모델 확정 필요 (#20) |
| `weight_balance` | **1:N** | 재계산 이력 누적. DRAFT→CALCULATED→APPROVED→EXECUTED. **이력 보존 필수**. `/documents/wb/{scheduleId}/list` 로 이력 조회 (sync 2026-05-11) |
| `daily_operation_log` → `daily_flight_log` (rename) | N:1 | 날짜당 1건(`operation_date` UNIQUE, B-021). `/api/v1/daily-flight-logs/{id}` POST/GET/PUT/DELETE 신설 (sync 2026-05-12) |
| `file_metadata` (폐기) → `documents` (신규) | 각 문서와 1:1 | 4종 파일 단일 스키마 통합. Trash/Archive 라이프사이클 신설 (sync 2026-05-12) |
| `weather_cache` | briefing_sheet 경유 | 외부 기상 API 캐시, `valid_until` 유효성 제어 |

**BE 주의**: `weight_balance`는 1:N이므로, 운항별 "최신 APPROVED W&B" + "이력 목록" 조회 API 분리 설계 필요. FE에서 "현재 W&B"와 "이력 뷰" 구분해 표시.

**Endpoint 노출 현황 (sync 2026-05-11)** ※ §6.2 표와 함께 참조:
- `briefing_packet`: `GET/POST /api/v1/operational-schedules/{id}/briefing`, `POST .../briefing/confirm`
- `weight_balance` (🆕 2026-05-11 신설, 🔄 2026-05-12 v1.6.0 재구성): standalone 리소스로 분리됨. `POST /api/v1/weight-balances?scheduleId=...` (생성, CreateRequest 본문), `GET/PUT /api/v1/weight-balances/{scheduleId}` (단건 조회/수정, UpdateRequest), `GET /api/v1/weight-balances/{scheduleId}/versions` (이력 1:N). 기존 `/operational-schedules/{id}/wb` (및 alias) **폐기**. Response 구조: 평면 필드(`fuelWeight` 등) → nested (`aircraft` / `load: { fuelKg, baggageKg, paxZones[] }` / `snapshot` / `result: { takeoffWeightKg, cgPercentMac, checks: { withinLimits }, aggregates }`).
- `operation_flightplan` (🆕 2026-05-11): `GET/POST /api/v1/operational-schedules/{id}/flightplan`. `FlightplanRequest` / `FlightplanResponse` 신설.
- 예약 → 스케줄 자동 생성 (🆕 2026-05-11): `POST /api/v1/reservation-contracts/{id}/build-schedule`.
- 운항 문서 일괄 export: `GET /api/v1/operational-schedules/{id}/operation-export`
- `ScheduleResponse` 가 `fplId`/`wbId`/`briefingId` 합성 ID 를 직접 노출 — DB 컬럼 아닌 BE 조회용 필드. FE 는 ID 존재 여부로 문서 보유 판단 가능.

**문서 라이프사이클 — Trash / Archive (sync 2026-05-11, 2026-05-24 갱신)**:
- 통합 `documents` 리소스 + 기존 `file-metadata` 리소스 모두 동일한 라이프사이클 API 제공.
- 휴지통: `GET /api/v1/{documents|file-metadata}/trash` (목록), `GET .../trash/summary`, `GET .../trash/{id}`, `PUT .../trash/{id}/restore`, `PUT .../trash/{id}/archive`, `DELETE .../trash/{id}` (즉시 영구삭제), `POST .../trash/restore-batch`, `POST .../trash/purge-batch`, `POST .../trash/empty`.
- 아카이브: `GET /api/v1/{documents|file-metadata}/archive`, `GET .../archive/{id}`, `GET .../archive/summary`, `PUT .../archive/{id}/unarchive`.
- 스키마: `TrashSummaryResponse`, `ArchiveSummaryResponse`. `DocumentResponse.type` enum (`DAILY_FLIGHT_LOG | FPL | WB | BRIEFING_SHEET`) — 4종 문서 통합 entity.
- **2026-05-24 폐기**: `POST /api/v1/documents/trash/run-now` (자동 purge 즉시 실행) + `RunResult` schema. BE 가 자동 purge 트리거를 제거 — 휴지통 정리는 retention 기반 자동 실행만 사용. FE `useRunNow` / "자동 정리 실행" 버튼 제거 (`document-lifecycle.ts`, `management-content.tsx`).

**Document 타입별 PDF endpoint 재구성 (sync 2026-05-24)**:
- BE 가 문서 타입(FPL/WB/Briefing/Daily Flight Log) 별 전용 PDF endpoint 신설:
  - **scheduleId 기반** (FPL/WB/Briefing): `GET /api/v1/documents/{type}/{scheduleId}` (단건), `GET .../{scheduleId}/list` (1:N 이력 — W&B 의 다중 revision 등), `GET .../{scheduleId}/file` (PDF binary), `GET .../list` (전사 list)
  - **date 기반** (Daily Flight Log): `GET /api/v1/documents/daily-flight-log/{date}` 외 동일 변형
- 폐기: `/api/v1/weight-balances`, `/api/v1/operational-flightplans`, `/api/v1/briefing-packets` 전사 list endpoints (모두 `/documents/{type}` 으로 통합).
- W&B 1:N 이력 조회는 `/documents/wb/{scheduleId}/list` 로 제공됨 — docs/04 #16 BE 요청 반영.

---

## 7. 🆕 `app_setting` 분할 계획

### 7.1 현황

현재 단일 `app_setting` 테이블(key-value 전역 설정)을 두 엔티티로 분리할 예정입니다.

### 7.2 제안 스키마

**`system_setting`** (기존 app_setting 용도 계승)
- 전역 / 관리자 전용 설정
- 예: 기본 통화, 지연 임계값, 외부 API 엔드포인트, 로그 보관 기간
- 권한: Admin only

**`user_setting`** (신규)
- 사용자별 개인 설정
- 예: 테마(light/dark), 언어, 알림 on/off, 대시보드 레이아웃
- FK: `user_id` (현재 토큰으로 식별되는 사용자)
- 권한: 본인 외 접근 제한 (RLS or 서비스 레이어 가드)

### 7.3 FE가 필요한 스펙 5가지

1. **엔드포인트 설계**
   ```
   [시스템 설정 — 관리자 전용]
   GET    /api/v1/system-settings                  -- 모든 설정 목록
   GET    /api/v1/system-settings/{key}            -- 특정 설정 조회
   PUT    /api/v1/system-settings/{key}            -- 특정 설정 수정

   [사용자 설정 — 본인만]
   GET    /api/v1/user-settings/me                 -- 현재 사용자 설정
   PUT    /api/v1/user-settings/me/{key}           -- 현재 사용자 설정 수정
   ```

2. **인증 컨텍스트**: user_setting은 JWT에서 파싱한 user_id로 현재 사용자 자동 식별

3. **기본값 정책**: user_setting에서 미설정 키 조회 시 응답?
   - (A) NULL 반환
   - (B) 404 에러
   - (C) system_setting fallback (있으면 반환)
   → BE 정책 확정 필요

4. **마이그레이션**: 기존 app_setting 중
   - 개인화 키 (user_id별로 달라야 할) → user_setting으로 이전
   - 대부분은 system_setting으로 그대로 이관

5. **FE 영향 파일 힌트** (기능 시 반영)
   ```
   src/app/(main)/setting/system/page.tsx          -- system_setting 전용으로 분리
   src/app/(main)/setting/profile/*                -- user_setting UI 신규 추가 (위치는 FE 결정)
   src/services/app-setting.ts 또는 split:
      → src/services/system-setting.ts
      → src/services/user-setting.ts
   ```

**BE에 요청**: 스키마 초안 & 엔드포인트 설계 공유 시, 위 5가지 관점을 답해주면 FE 작업 일정에 반영 가능합니다.

---

## 8. 현재 미해결 BE 요청 3건

### 8.1 Crew 비활성화 이중 경로 정리 (CREW_001)

**상황**
- Ban 버튼 (`PATCH /crew-members/{id}/deactivate`) vs Status Select → INACTIVE (`PUT /crew-members/{id}`)
- 비활성화 사유 추적 불일치

**요청**
- 옵션 A: `PUT`에서 `status=INACTIVE` 거부, 반드시 deactivate 엔드포인트 사용 강제
- 옵션 B: `PUT`으로 INACTIVE 전환 시 `deactivateReason` 필수 검증
- 재활성화 `PATCH /activate` 엔드포인트 추가 여부 결정

**FE 영향**: 결정 후 Status Select 동작(disable/hint) 재조정

### 8.2 Crew "삭제 가능 여부" 사전 조회 + flight-hours 집계 일관성 (CREW_002)

**실사례**: T-4vakh3 (uuid: 5d9a78ad-c41f-4fb4-af0b-24a334d3c79b)
- 리스트 `totalFlightHours` = 0
- 디테일 `/flight-hours` 응답 = 0
- **그런데 DELETE 실패** → "비행 이력이 존재하여 삭제할 수 없습니다"
- **원인**: BE는 "레코드 존재"를 감지하는데, FE는 "시간 합계"로 판단 → 불일치

**요청 사항**

1. **(핵심) CrewMemberResponse에 "삭제 가능 여부" 필드 추가**
   ```json
   {
     "id": "...",
     "name": "...",
     "isDeletable": false,
     "deleteBlockedReason": "FLIGHT_HISTORY_EXISTS"
   }
   ```
   → FE가 삭제 버튼 사전 disable + 이유 표시 가능

2. **(부차) `flight-hours` 집계 기준 명세**: 
   - `totalHours`가 "자동 집계한 비행 시간 합"인지 "수동 입력 누적"인지 명확히

3. **(공통) 타 리소스 동일 스펙**: fleet, heliport, passenger, company도 같은 패턴

**FE 영향**: 
- 리스트/상세 화면 "이력 있음" 판단을 `totalFlightHours > 0` 대신 `!isDeletable`로 교체
- T-4vakh3 같은 "시간 0인데 레코드 있음" 케이스도 사전 차단 가능

### 8.3 CrewMemberResponse.totalFlightHours 의미 확정 (CREW_003)

**질문**: 이 값이
- (a) 수동 입력 누적 시간인지
- (b) 비행 로그에서 자동 집계한 실시간 값인지

**요청**: 자동 집계가 원칙. 자동이 어렵다면, 리스트 응답에 `hasFlightHistory: boolean` 플래그 추가(N+1 방지).

**FE 영향**: 자동 집계 확정 시 현재 로직 그대로. 플래그 추가 시 리스트 힌트 기준 교체.

---

## 9. 비즈니스 규칙 체크리스트 (BE 구현 확인 항목)

| 규칙 | 검증 대상 | BE 구현 위치 (권장) |
|---|---|---|
| B-001 | 기종 자격 | `POST/PUT /operation-schedules` 의 `crew_assignments[]` 항목 변경 시 validation layer |
| B-002 | 승무원 중복 배정 | `POST/PUT /operation-schedules` save layer (crew_assignments[] 변경 검증) |
| B-003 | PIC 필수 | operation_schedule.crew_assignments[] 영속화 전 `role='pic'` 1건 COUNT check |
| B-004 | 기체 상태(AVAILABLE 필수) | `POST /operation-schedules` validation |
| B-005 | 기체 중복 배정 | `POST /operation-schedules` save layer |
| B-006 | Confirmed 계약에서만 스케줄 생성 | `POST /operation-schedules` check (reservation_contract.status='CONFIRMED') |
| B-007 | 스케줄 독립 생성 허용 | `operation_schedule.reservation_contract_id` nullable |
| B-008 | 계약 취소 → 운항 취소 연쇄 | `PUT /contracts/{id}/status=CANCELED` 트랜잭션 |
| B-009 | 계약 내 모든 운항 FINISHED → 계약 COMPLETED | `PATCH /operation-schedules/{id}/status=FINISHED` 후 배치/이벤트 확인 |
| B-010 | 기체+PIC 배정 → PLANNED 자동 | crew_assignments[] 또는 aircraft 변경 순간 이벤트 (PIC 항목 1건 + aircraft_info_id NOT NULL) |
| B-011 | FPL 승인 → CONFIRMED | operation_flightplan.status=APPROVED 감지 |
| B-012 | ATD 기록 → IN_FLIGHT | `PATCH /operation-schedules/{id}/times` |
| B-013 | ATA 기록 → FINISHED + 비행시간 갱신 | 동일 트랜잭션 (B-020), crew_assignments[] PIC/SIC 대상 |
| B-014 | IN_FLIGHT 취소 불가 | `PATCH /status=CANCELED` status check |
| B-015 | 탑승객 soft delete | customer_passenger.deleted_at |
| B-016 | 운항 명단 스냅샷 | `POST/PUT /operation-schedules` 의 `passengers[]` 처리 시 BE 가 마스터로부터 name/contact 를 복사하여 `name_snapshot`/`contact_snapshot` 에 저장 |
| B-017 | 스냅샷 불변성 | 운항 종결 후 passengers[] 의 name_snapshot/contact_snapshot UPDATE 거부 |
| B-018 | 비활성 헬리포트 차단 | operation_schedule 생성 시 heliport_info.status=ACTIVE check |
| B-019 | 헬리포트 인가 유효성 | origin + destination clearance valid_from/until check |
| B-020 | 비행시간 자동 갱신 | `PATCH /status=FINISHED` 동일 트랜잭션 |
| B-021 | 일일 로그 중복 방지 | daily_operation_log.operation_date UNIQUE |
| B-022 | 탑승객 만료 처리 | 배치 job or 조회 시 필터 |

---

## 10. API 응답 구조 (참고)

FE가 현재 기준으로 기대하는 응답 형식 (ERD 기반):

```json
// 리스트 응답
{
  "content": [...],        // 배열 직접 반환 (v2.0+ wrapper 제거)
  "page": 0,
  "size": 20,
  "totalElements": 100
}

// 상세 응답
{
  "id": "uuid",
  "status": "ACTIVE",      // UPPERCASE + underscore
  "createdAt": "2026-04-22T10:00:00",
  "...": "..."
}

// 에러 응답 (FE가 이미 처리 중)
{
  "error": {
    "code": "CREW_002",              // 식별 가능한 상수
    "message": "한국어 사용자 메시지", 
    "details": null,
    "timestamp": "2026-04-22T...",
    "path": "/api/v1/..."
  }
}
```

---

## 11. 용어 정리 (BE/FE 공통 사전)

| 용어 | 설명 | 예시 |
|---|---|---|
| PIC | Pilot in Command (기장) | operation_schedule.crew_assignments[].role = 'pic' |
| SIC | Second in Command (부기장) | operation_schedule.crew_assignments[].role = 'sic' |
| CREW | 일반 승무원/기술진 | operation_schedule.crew_assignments[].role = 'crew' |
| ATD | Actual Time of Departure (실제 출발 시각) | operation_schedule.actual_departure |
| ATA | Actual Time of Arrival (실제 도착 시각) | operation_schedule.actual_arrival |
| FPL | Flight Plan (비행계획서) | operation_flightplan |
| W&B | Weight & Balance (중량 및 평형) | weight_balance |
| manifest | 탑승객 명단 스냅샷 (임베디드) | operation_schedule.passengers[] |
| clearance | 헬리포트 인가 | heliport_clearance |
| **상태 enum** | **대문자 + 언더스코어** | `PENDING`, `IN_FLIGHT` (NOT `pending`, `in-flight`) |

---

## 12. 문서 갱신 트리거

본 문서를 언제 갱신할지 정하는 기준:

- [ ] ERD 버전 변경 (테이블 추가/필드 변경)
- [ ] 비즈니스 규칙(B-00x) 추가 또는 변경
- [ ] 04-backend-todo.md 항목 반영 완료
- [ ] 상태 enum 값 또는 전환 로직 변경
- [ ] app_setting 분할(§7) 스키마 확정 후

---

## 참고 자료

**스키마 기준 명세** → [ERD v2.0.1](./01-erd.md)  
**FE 폼 구현 참고** → [도메인 관계 가이드](./10-domain-relations.md)  
**협업 체크리스트** → [실행계획](./02-execution-plan.md) Phase 구조  
**현재 미해결 요청** → [백엔드 수정 요청](./04-backend-todo.md) (3건 요약 above)
