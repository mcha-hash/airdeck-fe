# FPL 데이터 모델 (ICAO Doc 4444 Appendix 2)

| 항목 | 내용 |
|---|---|
| 버전 | 1.0.0 |
| 작성일 | 2026-05-12 |
| 작성자 | junghoon |
| 대상 독자 | 백엔드 개발자 |
| 관련 자료 | [JSON Schema](./fpl-icao-doc4444.schema.json), [백엔드 도메인 핸드오프 §6](./03-backend-domain-handoff.md#6-운항-문서-관계), [백엔드 수정 요청 #17 / #18](./04-backend-todo.md) |

## 1. 목적

지금까지 FPL(Flight Plan) 은 BE 가 데이터 저장을 폐기하고 FE 가 zustand draft + PDF 첨부 only 흐름으로 운영해 왔다 (`04-backend-todo.md #17` 보류). **2026-05-12 정책 전환**: FPL 의 ICAO Doc 4444 양식 항목들을 BE 에 영속화하기로 결정. 본 문서는 그 데이터 스키마를 JSON 형식으로 정의해 BE 에 전달한다.

스키마 본체는 `docs/fpl-icao-doc4444.schema.json` (JSON Schema draft-07). 본 마크다운은 ICAO 매핑·검증 규칙·자동 채우기 derive 로직·샘플 페이로드를 사람이 읽기 좋게 정리한 보조 문서.

## 2. PK / 라이프사이클

| 항목 | 값 |
|---|---|
| PK | `scheduleId` (UUID, operation_schedule FK) |
| 개정 | `version` 필드 +1 (1:N 이력 — 이전 revision 보존) |
| 라이프사이클 | DRAFT → FILED → APPROVED → ACTIVE → CLOSED ※ FPL 자체 status enum 은 본 데이터 모델 외 (BE 가 별도 컬럼/state machine 으로 관리해도 됨) |
| 단건 조회 | `GET /api/v1/operational-schedules/{scheduleId}/flightplan` (default: 최신 revision) |
| 이력 조회 | `GET /api/v1/documents/fpl/{scheduleId}/list` (모든 revision DESC) — `04-backend-todo #18` 의 통합 PDF endpoint 패턴과 정렬 |
| 생성/개정 | `POST /api/v1/operational-schedules/{scheduleId}/flightplan` body 동봉 시 upsert |
| 수정 | `PUT` 또는 `PATCH` 정책은 BE 결정 (현재 FE 는 POST upsert 가정) |

> 03-backend-domain-handoff §6.1 의 "FPL · W&B · Briefing Sheet 는 scheduleID + version PK" 정책과 일치.

## 3. ICAO Doc 4444 Appendix 2 매핑

### 3.1 Item 8 — 비행 규칙 / 유형

| JSON 키 | ICAO | 값 | 비고 |
|---|---|---|---|
| `flightRules` | Item 8a | `I` / `V` / `Y` / `Z` | I:IFR, V:VFR, Y:IFR→VFR, Z:VFR→IFR. 헬기 기본값 `V` |
| `flightType` | Item 8b | `S` / `N` / `G` / `M` / `X` | S:정기, N:비정기, G:일반항공, M:군용, X:기타. 기본값 `G` |

> Item 7 (Aircraft Identification, callsign) 과 Item 9 (Aircraft Type/Number/WTC), Item 10 (Equipment) 은 항공기 마스터(`aircraft_info`) 에서 derive 되므로 폼·스키마 미포함. BE 출력 시 항공기 마스터에서 lookup.

### 3.2 Item 13 — 출발

| JSON 키 | ICAO | 패턴 | 비고 |
|---|---|---|---|
| `departureAerodrome` | Item 13a | `^[A-Z]{4}$` | ICAO 4-letter (예: RKSS). `heliport_info.heliportCode` 참조 |
| `departureTime` | Item 13b | `HH:mm[:ss]` | EOBT. LocalTime. `operation_schedule.etd` 에서 derive |
| `departureAlternate` | Item 18 DEP/ | `^[A-Z]{4}$` | 이륙 직후 회항 가능 비행장 |

### 3.3 Item 15 — 순항 및 경로

| JSON 키 | ICAO | 패턴 | 비고 |
|---|---|---|---|
| `cruisingSpeed` | Item 15a | `^(N\d{4}\|M\d{3}\|K\d{4})$` | N0165 = TAS 165kt / M082 = Mach 0.82 / K0250 = 250km/h. `aircraft_info.cruiseSpeedKt` 에서 derive |
| `cruisingLevel` | Item 15b | `^(F\d{3}\|A\d{3}\|S\d{4}\|M\d{4}\|VFR)$` | F250 / A025 / S/M (미터) / VFR. 헬기 기본 A025 |
| `route` | Item 15c | 자유 텍스트 | 단순 운항 `DCT`. 다구간 waypoint 코드 + 항로 식별자 공백 구분 |

### 3.4 Item 16 — 도착 / 교체 비행장

| JSON 키 | ICAO | 패턴 | 비고 |
|---|---|---|---|
| `destinationAerodrome` | Item 16a | `^[A-Z]{4}$` | `operation_schedule.arrivalHeliportId` 에서 derive |
| `totalEet` | Item 16b | `^\d{4}$` (HHmm) | Total EET. `operation_schedule.flightTimeMinutes` 에서 변환 |
| `alternateAerodrome` | Item 16c | `^[A-Z]{4}$` | 1st alternate |
| `secondAlternate` | Item 16d | `^[A-Z]{4}$` | 2nd alternate |

### 3.5 Item 18 — 기타 정보

| JSON 키 | ICAO | 비고 |
|---|---|---|
| `dof` | Item 18 DOF/ | YYYY-MM-DD. `operation_schedule.flightDate` 에서 derive |
| `operator` | Item 18 OPR/ | AirDeck 기본값 `AIRDECK` |
| `regMark` | Item 18 REG/ | 등록기호 (예: HL1234). `aircraft_info.registrationNo` 참조 |
| `selcalCode` | Item 18 SEL/ | 4자리 알파벳 |
| `otherInfo` | Item 18 raw | 위 구조화 키 외 추가 코드 보관 (STS/, PBN/, NAV/, COM/, DAT/, SUR/, DEST/, EET/, TYP/, CODE/, DLE/, ORGN/, PER/, RIF/, RMK/, RALT/, TALT/) |

### 3.6 Item 19 — 보충 정보

| JSON 키 | ICAO | 패턴 | 비고 |
|---|---|---|---|
| `endurance` | Item 19a | `^\d{4}$` (HHmm) | 총 연료 잔여 비행시간 |
| `personsOnBoard` | Item 19b | int ≥ 0 | crew + passenger 합. `operation_schedule.crew.length + passengers.length` 에서 derive |
| `emergencyEquipment` | Item 19c~h | 자유 (예: `RV`) | R/U/V/E/S/P/D/M/J/L/F 단일 문자 조합. 기본 `RV` |
| `pilotInCommand` | Item 19l | 자유 | 기장 이름. `crew_assignments[].role='pic'.crew_member.crewName` 에서 derive |
| `sarTime` | Item 19a 부속 | `^\d{4}$` | SAR 발동 대기시간. 기본 `0030` (30분) |
| `remarks` | Item 19k | 자유 | 비고 |
| `supplementaryInfo` | Item 19 raw | 자유 | 위 구조화 외 추가 보관 |

### 3.7 운항 부가 (ICAO 표준 외)

연료 세부 분해는 ICAO 표준 양식에는 없고 운영 부가 항목. 헬기 운영상 필수이므로 별도 컬럼으로 보관.

| JSON 키 | 단위 | 비고 |
|---|---|---|
| `takeoffFuel` | kg | 이륙 시점 연료. `weight_balance.fuelWeight` 에서 derive 가능 |
| `enrouteFuel` | kg | 항로 소비 예상 |
| `reserveFuel` | kg | 예비 연료 (30분 권장) |
| `finalReserveFuel` | kg | 최종 예비 (비상 대비, 헬기 30분) |
| `diversionFuel` | kg | 회항 연료 |

## 4. 자동 채우기 (FE → BE 입력 derive)

FE 의 "자동 채우기(Auto-fill)" 버튼은 다음 소스에서 빈 필드만 채운다 (`src/lib/flightplan-derive.ts`). 영속화 후에도 동일 로직이 BE 측 helper 로 재구현되면 검증·일관성에 도움.

| Source | 채워지는 필드 |
|---|---|
| `operation_schedule` | `departureAerodrome` / `destinationAerodrome` / `departureTime` / `dof` / `regMark` / `totalEet` (flightTimeMinutes → HHmm) / `personsOnBoard` (crew + passenger 합) |
| `aircraft_info` | `cruisingSpeed` (cruiseSpeedKt → `N0XXX`) |
| `operation_schedule.crew_assignments[]` | `pilotInCommand` (role='pic' 의 crew_member.crewName) |
| `weight_balance` | `takeoffFuel` (fuelWeight) |
| 운영자 기본값 (`FLIGHTPLAN_DEFAULTS`) | `flightRules='V'` / `flightType='G'` / `cruisingLevel='A025'` / `route='DCT'` / `emergencyEquipment='RV'` / `operator='AIRDECK'` / `sarTime='0030'` |

## 5. 검증 규칙 요약

- `scheduleId` 는 **필수**. 나머지 모두 optional — FPL 은 단계적으로 채워지는 문서.
- ICAO 4-letter aerodrome 필드 (`departureAerodrome` 외 4종) 는 정확히 4 대문자 알파벳.
- HHmm 필드 (`totalEet` / `endurance` / `sarTime`) 는 정확히 4자리 숫자 (예: `0130`). 5자리 이상 또는 `:` 포함은 거부.
- `personsOnBoard` 와 연료 5종은 음수 거부.
- `flightRules` / `flightType` 은 enum.
- `departureTime` 은 LocalTime — `HH:mm:ss` 표준이나 FE 가 종종 `HH:mm` 으로 보낼 수 있어 둘 다 허용 권장.
- patterns 는 권장 검증 — BE 가 ICAO 양식 외 케이스 (예: 군용 비행장의 비표준 코드) 를 받아야 할 수 있으면 strict 거부 대신 warning 으로 처리 옵션 고려.

## 6. 샘플 페이로드

### 6.1 POST/PUT Request (개정 1 생성)

```json
{
  "scheduleId": "11111111-2222-3333-4444-555555555555",
  "flightRules": "V",
  "flightType": "G",
  "departureAerodrome": "RKSS",
  "departureTime": "08:30:00",
  "departureAlternate": "RKSI",
  "cruisingSpeed": "N0165",
  "cruisingLevel": "A025",
  "route": "DCT",
  "destinationAerodrome": "RKPC",
  "totalEet": "0130",
  "alternateAerodrome": "RKPK",
  "secondAlternate": "RKTU",
  "dof": "2026-05-12",
  "operator": "AIRDECK",
  "regMark": "HL1234",
  "selcalCode": "ABCD",
  "otherInfo": "STS/MEDEVAC PBN/A1B2",
  "endurance": "0300",
  "personsOnBoard": 5,
  "emergencyEquipment": "RV",
  "pilotInCommand": "홍길동",
  "sarTime": "0030",
  "remarks": "야간 운항",
  "supplementaryInfo": "FUEL/0300 PIC/홍길동",
  "takeoffFuel": 800,
  "enrouteFuel": 600,
  "reserveFuel": 200,
  "finalReserveFuel": 100,
  "diversionFuel": 80
}
```

> 클라이언트는 `version` / `createdAt` / `updatedAt` / `createdBy` / `updatedBy` 를 보내지 않음. 서버가 채워서 응답에 포함.

### 6.2 GET Response (최신 revision)

```json
{
  "scheduleId": "11111111-2222-3333-4444-555555555555",
  "version": 3,
  "flightRules": "V",
  "...": "(생성 시 동일 + 메타)",
  "createdAt": "2026-05-10T08:15:00Z",
  "updatedAt": "2026-05-12T07:42:00Z",
  "createdBy": "kjh6911@gmail.com",
  "updatedBy": "kjh6911@gmail.com"
}
```

### 6.3 GET (이력 리스트) Response

```json
{
  "content": [
    { "scheduleId": "...", "version": 3, "updatedAt": "2026-05-12T07:42:00Z", "updatedBy": "..." },
    { "scheduleId": "...", "version": 2, "updatedAt": "2026-05-11T03:20:00Z", "updatedBy": "..." },
    { "scheduleId": "...", "version": 1, "updatedAt": "2026-05-10T08:15:00Z", "updatedBy": "..." }
  ]
}
```

## 7. PDF 생성 / 보관 (별도 endpoint)

본 데이터 모델은 FPL **데이터** 만 다룬다. PDF 출력·보관은 `04-backend-todo #18` 의 통합 패턴 (`GET /api/v1/documents/fpl/{scheduleId}/file`) 으로 분리.

- FE 가 데이터 영속화 + PDF 첨부 별도 워크플로우 (현재 FPL 파일 첨부는 `file_metadata.entityType="FPL"` 로 운영 중)
- BE 가 데이터 기반 PDF 자동 생성도 가능 — Doc 4444 양식 그대로 인쇄용 템플릿 채우기

## 8. 후속 조정 안건

- **status 컬럼 추가 여부**: 현재 본 스키마는 FPL status (DRAFT/FILED/APPROVED/ACTIVE/CLOSED) 를 미포함. BE 가 별도 컬럼/state machine 으로 관리할지, 본 스키마 안에 `status` 추가할지 합의.
- **version 충돌 정책**: 동시 편집 시 409 + `FPL_VERSION_CONFLICT` 권장 (낙관적 락).
- **자동채우기 helper 의 server-side 재구현**: 클라이언트가 derive 한 값을 보낸 후, 서버가 schedule/aircraft 최신값으로 재계산해 검증할지 결정.
