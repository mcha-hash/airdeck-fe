# AirDeck 예약·운항 도메인 관계 가이드 (FE 상세 폼 참조)

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.2.0      |
| 작성일      | 2026-04-22 |
| 최종 수정일 | 2026-07-07 |
| 작성자      | junghoon   |
| 기준 ERD    | v2.2.0 +   |

### 참조 문서

- [도메인 정의서](./1-domain-definition.md)
- [PRD](./2-prd.md)
- [ERD](./6-erd.md) — 엔티티/필드/제약 상세 (본 문서는 여기서 파생)
- [실행계획](./7-execution-plan.md)
- [스타일 가이드](./9-style-guide.md)

## 목적

프런트엔드에서 **예약(reservation) / 운항(operation) / 자원(resource) / 문서(document)** 관련 상세 폼을 작성할 때, 엔티티 관계와 상태 전환 규칙을 한눈에 확인할 수 있도록 정리한 **개발 참조 가이드**. ERD(`6-erd.md`)는 DB 스키마 기준의 전체 명세이고, 본 문서는 그중 FE 구현에 직접 영향을 주는 관계·상태·UX 주의점을 추려낸 **실무 요약본**이다.

> **사용 방법**: 새 상세 폼·상태 전환·관계 처리 기능을 구현하기 전에 본 문서에서 해당 엔티티 섹션과 **§8 PM 관점 체크포인트**를 먼저 확인할 것.

---

## 1. 두 엔티티의 역할과 생명주기

| 엔티티                 | 역할                                                                                                                               | 생성 타이밍                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `reservation_contract` | 거래처와 체결하는 계약 메타데이터(기간/비용/상태). 여러 운항편을 하나의 계약으로 묶는 최상위 단위                                  | 영업이 거래처와 합의 후 수동 생성                      |
| `operation_schedule`   | 실제 자원(기체·승무원·헬리포트) 배정된 실행 단위. 승무원(`crew_assignments[]`) 과 탑승객(`passengers[]`) 을 임베디드 리스트로 보유 | 디스패처가 계약 확정 후 직접 생성 (or B-007 독립 생성) |

> **v2.2.0 변경**: `reservation_schedule` 엔티티가 폐기되어 `reservation_contract` 가 `operation_schedule` 에 1:N 직결된다. 편 단위 정보(origin/destination/시간/탑승인원) 는 `operation_schedule` 에서만 관리.

**카디널리티**

```
customer_company  1 ── *  reservation_contract
                            1 ── *  operation_schedule
```

- 계약 → 운항이 `1:*` 인 이유: 한 계약 내에 여러 운항편(편도/왕복/다구간) 을 직접 연결.
- `operation_schedule.reservation_contract_id` 는 nullable.
- **B-007**: 자체 훈련·정비 비행처럼 계약 없이 운항을 독립 생성 가능 (`reservation_contract_id = NULL`).

---

## 2. 상태 전환 흐름

```
[contract]              DRAFT → CONFIRMED → EXECUTING → COMPLETED
                                    ↘ CANCELED → (B-008) 하위 operation 모두 CANCELED
[operation_schedule]    PENDING ─(B-010 기체+PIC)─→ PLANNED
                                 ─(B-011 FPL 승인)─→ CONFIRMED
                                 ─(B-012 ATD)─→ IN_FLIGHT
                                 ─(B-013 ATA)─→ FINISHED ⇒ crew 비행시간 갱신(B-020)
```

| 규칙  | 트리거                                                | 결과                                                                 |
| ----- | ----------------------------------------------------- | -------------------------------------------------------------------- |
| B-008 | contract CANCELED                                     | 하위 모든 operation_schedule → CANCELED                              |
| B-009 | 계약 내 모든 operation_schedule FINISHED              | contract → COMPLETED 자동                                            |
| B-010 | 기체 + 기장(C, `crew_assignments[].role='C'`) 배정 완료 | operation PENDING → PLANNED                                          |
| B-011 | FPL 승인 완료                                         | PLANNED → CONFIRMED                                                  |
| B-012 | actual_departure(ATD) 기록                            | CONFIRMED → IN_FLIGHT                                                |
| B-013 | actual_arrival(ATA) 기록                              | IN_FLIGHT → FINISHED + crew_assignments[] C/F 비행시간 자동 갱신     |
| B-014 | (제약) IN_FLIGHT 상태                                 | CANCELED 전환 불가. 그 외 상태에서만 취소 가능                       |

---

## 3. 자원(Resource) 연결

### 기체 (aircraft_info)

- `aircraft_info` 1:N `operation_schedule` (한 기체가 시간대별로 여러 운항 수행)
- 배정 조건: `status = AVAILABLE` (MAINTENANCE/GROUNDED 불가 — **B-004**)
- 동일 시간대 중복 배정 금지 — **B-005**

### 헬리포트 (heliport_info)

- `origin_heliport_id` / `destination_heliport_id` 두 FK가 각각 `heliport_info` 참조 → 1:N 두 개
- 배정 조건: `heliport_clearance`가 `ACTIVE` + `valid_from ≤ now ≤ valid_until` — **B-019**
- `status = INACTIVE` 헬리포트는 신규 예약/스케줄에 지정 불가 — **B-018**

### 승무원 (crew_member)

```
crew_member  1:N  crew_experience (기종별 자격 보유 이력)
crew_member  ↘  operation_schedule.crew_assignments[].crew_member_id (임베디드 참조)
```

- `operation_schedule.crew_assignments[]` 임베디드 리스트의 2축 분류:
  - `role`: C(기장)/F(부기장)/DISP(운항관리사) 3종
  - `mission`: C/F/S(학생)/T(교관)/H(심사관)/O(관찰자)/DISP 7종 (승무원별 availableMission으로 제한)
- **B-003**: `crew_assignments[].role='C'` 1건 필수 (F/DISP 는 각 0~1 선택)
- **B-001**: 배정할 기체의 `aircraft_type` 에 대한 `crew_experience.qualification_status = QUALIFIED` 필수
- **B-002**: 동일 시간대 한 crew_member 가 여러 operation_schedule 의 crew_assignments[] 에 동시 등장 금지

---

## 4. 탑승객 연결 (스냅샷 의미)

```
customer_passenger  ↘  operation_schedule.passengers[].customer_passenger_id (임베디드 참조)
```

- `operation_schedule.passengers[]` 는 **운항 생성/탑승 확정 시점의 스냅샷**. 각 항목에 `customer_passenger_id`, `name_snapshot`, `contact_snapshot`, `seat_number`, `notes` 를 보유.
- `name_snapshot` / `contact_snapshot` 복사 보존으로 `customer_passenger` 원본이 수정/삭제되어도 과거 명단은 불변(**B-016/017**) — 항공법상 증거 자료 보존 목적.
- `deleted_at` soft delete, `data_expiry_date` 경과 시 자동 아카이빙(**B-015/022**).

---

## 5. 운항 문서와 외부 데이터

| 문서                   | operation_schedule 관계   | 비고                                                 |
| ---------------------- | ------------------------- | ---------------------------------------------------- |
| `operation_flightplan` | 1:1                       | FPL. DRAFT→FILED→APPROVED→ACTIVE→CLOSED              |
| `briefing_sheet`      | 1:1                       | 기상/NOTAM 요약. `weather_cache` 참조(N:0..1)        |
| `weight_balance`       | **1:N**                   | 재계산 이력 누적. DRAFT→CALCULATED→APPROVED→EXECUTED |
| `ofp`                 | **N:1** (2026-07-07)      | 운항계획서(Trip). N개 schedule 선택 → 1 OFP (`schedule.tripId = ofp.ofpId` FK). 연료·중량 FE 계산. 확정/반려는 `confirmedAt`/`rejectedAt` 타임스탬프 기반. 서버렌더 pdf 제공 |
| `daily_operation_log`  | N:1                       | 날짜당 1건(`operation_date` UNIQUE, **B-021**)       |
| `file_metadata`        | 각 문서와 1:1             | 실파일 메타, `document_type` enum 구분               |
| `weather_cache`        | briefing_sheet 경유 참조 | 외부 기상 API 캐시, `valid_until`로 유효성 제어      |

`weight_balance`만 1:N인 이유: 탑승객 변경·연료 재확인 등으로 W&B를 재계산할 때 **이력을 보존**해야 하기 때문.

---

## 6. 시스템/독립 엔티티

- `app_setting`: 키-값 전역 설정. 관계 없음.
- `system_event_log`: 전 도메인 이벤트 감사 로그 + 사용자 알림(notification) 통합 wide schema. `source_table + source_id` 로 any 테이블을 soft 참조(FK 제약 없음). `severity / is_read / read_at / target_users` 로 알림 기능까지 함께 제공 — 상세는 `docs/6-erd.md §3.20` 참조.

---

## 7. 전체 흐름도

```
거래처(customer_company)
  │ 계약 체결
  ▼
reservation_contract  [DRAFT → CONFIRMED]
  │ 디스패처가 계약 기반으로 운항편 직접 생성 (B-006)  ※ B-007: 계약 없이도 직접 생성 가능
  ▼
operation_schedule  [PENDING]
    ├─ 기체(aircraft_info) 배정 ─┐
    ├─ crew_assignments[] 에 기장(C, role='C') 추가 ─┴─→ [PLANNED]  (B-010)
    ├─ crew_assignments[] 에 부기장(F), 운항관리사(DISP) 추가 (선택)
    ├─ 각 승무원에 mission 지정 (C/F/S/T/H/O/DISP 중 availableMission)
    ├─ passengers[] 에 탑승객 스냅샷 임베디드 (name/contact/cabinZone 복사)
    ├─ 헬리포트 인가 검증 (B-019)
    ├─ FPL 승인              → [CONFIRMED] (B-011)
    ├─ briefing_sheet / weight_balance / operation_flightplan 작성
    │ (선택) operation_schedule N개 선택 → OFP 1개 생성 + 연료·중량 FE 계산
    │
    │ ATD 기록               → [IN_FLIGHT] (B-012)
    │ ATA 기록               → [FINISHED]  (B-013)
    │     └─ crew_assignments[] C/F 비행시간 자동 갱신 (B-020)
    │     └─ daily_operation_log 에 귀속
    │
    ▼ (계약 내 모든 편 FINISHED)
reservation_contract → [COMPLETED] 자동 전환 (B-009)
```

---

## 8. PM 관점 체크포인트 (FE 구현 전 필독)

1. **상태 전환은 액션 중심 UI로 설계**
   - `operation_schedule` 상태(PENDING → PLANNED → … → FINISHED)는 **BE가 트리거** (B-010/011/012/013).
   - FE는 상태를 직접 PATCH하지 말고 "ATD 입력", "FPL 승인" 같은 **액션 버튼**을 제공해 규칙 우회를 방지할 것.

2. **passengers[] 스냅샷 불변성**
   - "customer_passenger 마스터 편집" vs "이번 운항의 passengers[] 편집"을 UI에서 명확히 분리.
   - 운항 확정 시점에 `name_snapshot`/`contact_snapshot` 이 복사되며, 이후 마스터 수정은 과거 운항의 passengers[] 에 반영되지 않음을 사용자에게 가시적으로 알릴 것(배지, 섹션 분리 등).

3. **weight_balance 1:N 이력 뷰**
   - 운항 상세에서 "**현재 APPROVED인 최신 W&B**" + "**이력 목록**"을 분리해 표시.
   - FE 쿼리/필터에 `status=APPROVED` 조건 명시.

4. **B-007 독립 운항 생성 경로 분기**
   - `reservation_contract_id = null` 을 허용.
   - FE 운항 생성 폼에서 "계약 연결 없이 생성" 경로 시 거래처/계약 필드를 optional 로 렌더링.

5. **B-008 계약 취소 연쇄 경고**
   - 계약 취소 전에 "하위 운항 N건이 함께 취소됩니다" 확인 다이얼로그 필수.
   - IN_FLIGHT 포함 시 BE가 오류 반환(**B-014**) → FE가 해당 엣지 에러 메시지 처리.

6. **자원 배정 가용성 사전 조회**
   - 기체(B-005), 승무원(B-002) 시간 충돌은 BE에서 검증되지만, FE도 **배정 폼에서 선택 가능 목록을 시간 조건으로 필터링** 시 사용자 실수를 줄일 수 있음.
   - 기체 `status=AVAILABLE` + 승무원 `crew_experience.qualification_status=QUALIFIED` 필터링.

7. **참조 무결성에 의한 삭제 실패 UX**
   - `heliport_info`, `aircraft_info`, `crew_member`, `customer_passenger` 등은 FK 참조로 인해 삭제가 거부될 수 있음.
   - 삭제 버튼 사전 disable 힌트, 실패 시 "비활성화를 사용하세요" 유도 필요.

---

## 9. FE 코드 참조점 (구현 시 확인)

| 도메인      | 관련 FE 파일                                                      |
| ----------- | ----------------------------------------------------------------- |
| 거래처      | `src/components/resource/clients/clients-detail-panel.tsx`        |
| 예약 계약   | `src/components/charter-reservation/reservation-detail-panel.tsx` |
| 운항 스케줄 | `src/components/schedule/schedule-detail-panel.tsx`               |
| 기체        | `src/components/resource/fleet/fleet-detail-panel.tsx`            |
| 헬리포트    | `src/components/resource/heliports/heliports-detail-panel.tsx`    |
| 승무원      | `src/components/resource/crew/crew-detail-panel.tsx`              |
| 승무원 경력 | `src/components/resource/crew/crew-experience-section.tsx`        |
| 승무원 자격유지 (신규 2026-07-07) | `src/lib/crew-currency.ts` |
| 승무원 근무한도 (신규 2026-07-07) | `src/lib/crew-duty-limit.ts` |
| 탑승객      | `src/components/resource/passengers/passengers-detail-panel.tsx`  |
| 운항계획서(OFP) (신규 2026-07-07) | `src/lib/ofp-calc.ts`, `src/lib/ofp-draft.ts`, `src/lib/ofp-pdf.ts` |
| 연결편(Trip) (신규 2026-07-07) | `src/lib/connected-flights.ts` |
| 객실 존(CabinZone) (신규 2026-07-07) | `src/lib/cabin-zone.ts` |
| 문서 관리 (확장 2026-07-07) | `src/services/documents.ts` (12종 문서 타입 + PK 전략) |

서비스 레이어는 모두 `src/services/{도메인}.ts`에 위치하며, TanStack Query 훅과 에러 처리(`ApiError`, `apiClient`) 규약을 따른다.

---

## 문서 제어

| 항목        | 내용                                                                    |
| ----------- | ----------------------------------------------------------------------- |
| 최종 검토일 | 2026-07-07                                                              |
| 갱신 트리거 | ERD 버전 변경, 비즈니스 규칙(B-00x) 추가/변경, 새 도메인 엔티티 추가 시 |
| 담당자      | junghoon                                                                |
