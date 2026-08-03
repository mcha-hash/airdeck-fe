# FPL 데이터 모델 (ICAO Doc 4444 Appendix 2)

| 항목 | 내용 |
|---|---|
| 버전 | 1.1.0 |
| 작성일 | 2026-05-12 |
| 최종 수정일 | 2026-08-03 |
| 작성자 | junghoon |
| 대상 독자 | 백엔드·프론트엔드 개발자 |
| 관련 자료 | [JSON Schema](./fpl-icao-doc4444.schema.json) |

## 1. 목적

FPL(Flight Plan) 의 ICAO Doc 4444 Appendix 2 양식 데이터를 BE 에서 영속화하고, **FE 가 생성하는 ATS 비행계획 전문(telegram)** 을 표준화하는 문서. 

본 마크다운은 ICAO 매핑·검증 규칙·자동 채우기 derive 로직·단일/다중레그 Field 15/18 조립·샘플 페이로드를 정리한 보조 문서. 스키마 본체는 `docs/fpl-icao-doc4444.schema.json` (JSON Schema draft-07).

## 2. PK / 라이프사이클

| 항목 | 값 |
|---|---|
| PK | `scheduleId` (UUID, operation_schedule FK) |
| 개정 | `version` 필드 +1 (1:N 이력 — 이전 revision 보존) |
| 라이프사이클 | DRAFT → FILED → APPROVED → ACTIVE → CLOSED ※ FPL 자체 status enum 은 본 데이터 모델 외 (BE 가 별도 컬럼/state machine 으로 관리해도 됨) |
| 단건 조회 | `GET /api/v1/flightplans/{scheduleId}` (default: 최신 revision, `?version=N` 으로 특정 버전 조회) |
| 이력 조회 | `GET /api/v1/flightplans/{scheduleId}/versions` (모든 revision DESC) |
| 생성 | `POST /api/v1/flightplans?scheduleId=...` (body 동봉) |
| 수정 | `PUT /api/v1/flightplans/{id}` |

## 3. ICAO Doc 4444 Appendix 2 매핑

### 3.1 Item 8 — 비행 규칙 / 유형

| JSON 키 | ICAO | 값 | 비고 |
|---|---|---|---|
| `flightRules` | Item 8a | `I` / `V` / `Y` / `Z` | I:IFR, V:VFR, Y:IFR→VFR, Z:VFR→IFR. 헬기 기본값 `V`. ⚠️ FPL 폼에서는 derived=true 읽기전용, schedule.flightRule 정본 라이브 미러 |
| `flightType` | Item 8b | `S` / `N` / `G` / `M` / `X` | S:정기, N:비정기, G:일반항공, M:군용, X:기타. 기본값 `G` |

> **Item 7·9·10 한계**: 
> - Item 7 (Aircraft Identification, callsign): operation_schedule.callsign 에서 derive
> - Item 9 (Aircraft Type/Number): operation_schedule.aircraftId 및 aircraft_info.aircraftModel 에서 derive. **WTC(Wake Turbulence) 및 등록기호는 현재 aircraft_info 컬럼 부재** — 항공기 마스터 모델에 추가 필요
> - Item 10 (Equipment): **현재 aircraft_info 컬럼 부재** — 항공기 마스터 모델에 추가 필요
> - BE 출력 시 lookup; FE FPL 폼에는 미포함 (향후 aircraft_info 확장 시 추가)

### 3.2 Item 13 — 출발

| JSON 키 | ICAO | 패턴 | 비고 |
|---|---|---|---|
| `departureAerodrome` | Item 13a | `^[A-Z]{4}$` | ICAO 4-letter (예: RKSS). `heliport_info.heliportCode` 참조 |
| `departureTime` | Item 13b | `HH:mm[:ss]` | EOBT. LocalTime. `operation_schedule.etd` 에서 derive |
| `departureAlternate` | Item 18 TALT/ | `^[A-Z]{4}$` | 이륙 교체 비행장(take-off alternate). ICAO 지시자는 `TALT/` (구 문서 `DEP/` 오기 정정). `DEP/` 는 ZZZZ 출발지 평문 전용 |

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
| `sarTime` | Item 19a 부속 | `^\d{4}$` | SAR 발동 대기시간. 기본 `0030` (30분). ⚠️ **폼 저장만, ATS 전문 미출력** |
| `remarks` | Item 19k | 자유 | 비고. ⚠️ **폼 저장만, ATS 전문 미출력** |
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
| `operation_schedule` | `flightRules` (derived, schedule.flightRule 라이브 미러) / `departureAerodrome` / `destinationAerodrome` / `departureTime` / `dof` / `regMark` / `totalEet` (flightTimeMinutes → HHmm) / `personsOnBoard` (crew + passenger 합) |
| `aircraft_info` | `cruisingSpeed` (cruiseSpeedKt → `N0XXX`) |
| `operation_schedule.crew_assignments[]` | `pilotInCommand` (role='pic' 의 crew_member.crewName) |
| `weight_balance` | `takeoffFuel` (fuelWeight) |
| 운영자 기본값 (`FLIGHTPLAN_DEFAULTS`) | `flightType='G'` / `cruisingLevel='A025'` / `route='DCT'` / `emergencyEquipment='RV'` / `operator='AIRDECK'` / `otherInfo='NWCBP'` / `sarTime='0030'` |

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

본 데이터 모델은 FPL **데이터** 만 다룬다. PDF 출력·보관은 통합 패턴 (`GET /api/v1/documents/fpl/{scheduleId}/file`) 으로 분리.

- FE 가 데이터 영속화 + PDF 첨부 별도 워크플로우 (현재 FPL 파일 첨부는 `file_metadata.entityType="FPL"` 로 운영 중)
- BE 가 데이터 기반 PDF 자동 생성도 가능 — Doc 4444 양식 그대로 인쇄용 템플릿 채우기

## 8. ATS 비행계획 전문(telegram) 조립

FPL PDF 는 항상 **ICAO Doc 4444 Appendix 2 전문(telegram)** 을 출력한다. 단일 스케줄은 기존 `buildIcaoFplMessage()` 로직 재사용. 다중레그(연결편)일 때는 아래 확장 규칙 적용.

### 8.1 기본 구조 — AFTN 헤더 + FPL 본문

ATS 제출용 전체 문서는 다음 부분으로 구성:

1. **사내 제출 헤더** (선택사항):
   - 제목 (기본 "ATS 비행계획서")
   - Input Time (YYYY-MM-DD HH:mm:ss)
   - 채널 ID / 콜사인
   - AFTN 우선순위 / 주소 / DTG / 발신지시자

2. **FPL 본문** (ICAO 표준):
   - Item 7~19 (기존 `buildIcaoFplMessage` 로직)
   - **다중레그 확장**:
     - Item 13: 첫 출발지 (tripStart)
     - Item 15: 순항속도/고도 + 다중 구간 Field 15 continuation
     - Item 16: 최종 목적지 + totalEet (마지막 leg 누적)
     - Item 18: ZZZZ 평문설명 + 구간별 PAX 라인
     - Item 19: personsOnBoard/endurance/emergencyEquipment

### 8.2 다중레그 (연결편) Field 15 조립 규칙

다중레그 스케줄(tripId ≠ null, legs.length ≥ 2) 인 경우:

```
Field 15:   <speed><level> DCT <첫구간도착><seg1>/<cum1>
            <ATS_INDENT>DCT <두번째도착><seg2>/<cum2>
            ...
            <ATS_INDENT>DCT <마지막목적지 없음 (Field16 처리)>
```

- **Segment EET** (`segmentEet`): 해당 구간 ETD → ETA 파생 (분 → HHmm)
- **Cumulative EET** (`cumulativeEet`): 트립 최초 ETD → 현재 ETA 누적 (분 → HHmm)
- **마지막 leg 는 Field 16 에 들어가므로 Field 15 계속줄에서 제외, 끝에 DCT** 로 닫음
- 들여쓰기는 5칸 (`ATS_INDENT = "     "`)

> **EET 불확정 신호**: 구간 EET 가 실제 ETD/ETA 파생값이라 SOP 미확정 시 주석 표기 권장 (eetUncertain=true)

### 8.3 Field 18 — 경로상 지점 평문설명 (`CODE/평문`) + 구간별 승객수 (`PAX/`)

> **2026-08-03 정책 번복 — 국내 ATS 실무 관행에 따라 복원.** 이전(1.0.x) 버전은 아래 두 항목을
> "ICAO Doc 4444 비표준"으로 판단해 의도적으로 제거했으나, 운항관리사가 실제 제출하는 전문에는
> 두 항목 모두 포함되어 있음을 확인(운항관리사 확인 완료)하여 **복원 결정**했다. **두 항목 모두
> ICAO Doc 4444 원문에는 없는 국내 실무 확장(extension)** 이다 — Appendix 2 표준만 기준으로
> 삼는 후속 작업자는 이 점을 반드시 유의할 것 (예: 국제 AFTN 라우팅 시 수신측 파서가 두 지시자를
> 모르면 무시하거나 오류 처리할 수 있음).

**기준 전문(운항관리사 확인, 발췌)**:
```
-REG/HL9610  OPR/K-AVIATION 02-2656-7887
ZZZZ/GIMPO KOREANAIR OC CAMP
RKBE/SAMSUNG ELECTRONICS SUWON HELIPAD
RKTV/SAMSUNG ELECTRONICS GUMI 2ND CLASS D HELIPAD
PAX/RKBE-RKTV 6  RKTV-RKBE 4
NWCBP
```

1. **경로상 지점 평문설명 — 지점 코드 자체가 지시자**:
   - 출발지 + 각 경유지 + 목적지를, ICAO 표준의 `DEP/`·`DEST/` 2종 한정 대신 **각 지점의 코드
     자체를 지시자로 써서** 한 줄씩 나열한다(예: `RKBE/SAMSUNG ELECTRONICS SUWON HELIPAD`).
   - 순서: 출발지 → 각 경유지(레그 도착 순) → 목적지. **같은 지점을 두 번 경유해도(왕복 등)
     설명 줄은 한 번만** 출력(코드 기준 중복 제거, 최초 등장 순서 유지).
   - ICAO 코드 판정: `heliport_info.icaoCode` 우선(4-letter 유효), 미확보 시 PK 정규식(`/^RK[A-Z]{2}$/`) 폴백, 둘 다 실패 시 ZZZZ. ZZZZ 여부와 무관하게 평문이 있는 지점은 모두 출력.
   - 평문은 **ASCII(영문) 만** — 한글명은 생략(ATS 전문은 IA-5/ASCII 전용). 영문명 전용 컬럼
     `heliportNameEn` 이 BE 에 없어, 현재는 `heliport_info.heliportName` 값이 우연히 ASCII 인
     경우에만 노출된다(대부분 비어 나갈 수 있음 — 임의 대체값 생성 금지, BE 컬럼 추가 대기).

2. **구간별 승객수 — `PAX/<출발코드>-<도착코드> <인원>`**:
   - 레그(구간)별 승객 수(`operational_schedule.passengerCount`)를 `PAX/` 한 줄에 두 칸 공백으로
     이어 붙인다. 예: `PAX/RKBE-RKTV 6  RKTV-RKBE 4`.
   - **승객이 0명인 구간은 제외**. 승객 있는 구간이 하나도 없으면 `PAX/` 줄 자체를 생략.
   - 단일레그(구간 1건)도 동일 규칙 적용 — 레그 수와 무관하게 "승객 있는 구간만 표기" 라는 동일
     규칙이 그대로 성립하고, 별도 분기를 둘 이유가 없기 때문(레그가 1건이면 자동으로 `PAX/` 줄도
     최대 1개 세그먼트).

3. **이륙 교체 비행장 — `TALT/`** (`departureAlternate`. 구 `DEP/` 오기 정정, 이번 변경과 무관)

> Field 18 지시자 출력 순서: `DOF/REG/SEL/OPR/TALT`(한 줄) → 지점 평문설명(`CODE/평문`, 여러 줄)
> → 구간별 승객수(`PAX/`) → `otherInfo`(자유기재). `otherInfo` 기본값은 `NWCBP`(NOTAM & Weather
> Checked by Pilot, 항상 포함되는 고정 문구) — `FLIGHTPLAN_DEFAULTS.otherInfo`. `SPOT NBR / …`,
> `OP:08 PAX FLT` 등 편마다 달라지는 문구는 기본값으로 넣지 않고 폼 입력 placeholder 로만 예시 안내.

### 8.4 Item 19 — personsOnBoard 3자리 zero-pad

```
P/007
```

- `personsOnBoard` 값을 정확히 3자리 숫자로 패딩 (crew + passenger 합)
- BE가 derived createdBy 제공 가능 시 P/ 업데이트 (현재는 FE 계산)

### 8.5 FPL PDF 렌더링 규칙

- **항상 ATS 전문 포함**: FPL 문서 다운로드 시 PDF 헤더에 telegram 전체 문자 출력
- **모노스페이스 폰트**: 전문은 고정폭 (monospace) 로 렌더 (AFTN 표준)
- **sarTime / remarks 미출력**: 폼에 저장되지만 전문 본문에는 포함 안 됨 (향후 Item 19 raw 로 가능)

### 8.6 샘플: 다중레그 ATS 전문

```
ATS 비행계획서

Input Time : 2026-07-07 14:30:00
CVA5391

(FPL-CVA5391-VG
-H160/M
-RKSS1430
-N0130VFR DCT RKBE0045/0045
     DCT RKTV0100/0145
     DCT
-RKPC0145 RKPK RKTU
-DOF/260707 REG/HL1234 SEL/ABCD OPR/AIRDECK
     RKBE/SUWON HELIPAD
     RKTV/GUMI 2ND CLASS D HELIPAD
     RKPC/JEJU HELIPAD
     PAX/RKSS-RKBE 4  RKBE-RKTV 2
     STS/MEDEVAC
-E/0200 P/010 RV C/JohnDoe)
```

> 위 샘플 반영 규칙(2026-08-03 국내 ATS 실무 관행 복원 반영): Item 15b 는 VFR 편이라 고도가
> `VFR`(숫자 아님) · Item 18 지시자 순서 `DOF REG SEL OPR TALT`(한 줄) → 경로상 지점 평문설명
> (`CODE/평문`, ZZZZ 여부 무관하게 평문 있는 지점 전부) → 구간별 `PAX/` → otherInfo 마지막.
> 기종(`-H160/M`)·Item 10 장비는 BE 마스터 확장(Phase 2) 후 정확 표기.

## 9. 후속 조정 안건

- **WTC / Equipment 컬럼**: aircraft_info 에 Item 9 WTC (L/M/H/J) 및 Item 10 Equipment 필드 추가 시 IcaoFplInput 에도 포함 → 전문 자동 조립 가능.
- **sarTime / remarks 전문 포함**: 현재는 저장만 하고 ATS 전문에는 미출력. 향후 Item 19 raw 섹션에 추가할지 검토.
- **status 컬럼 추가 여부**: 현재 본 스키마는 FPL status (DRAFT/FILED/APPROVED/ACTIVE/CLOSED) 를 미포함. BE 가 별도 컬럼/state machine 으로 관리할지, 본 스키마 안에 `status` 추가할지 합의.
- **version 충돌 정책**: 동시 편집 시 409 + `FPL_VERSION_CONFLICT` 권장 (낙관적 락).
- **자동채우기 helper 의 server-side 재구현**: 클라이언트가 derive 한 값을 보낸 후, 서버가 schedule/aircraft 최신값으로 재계산해 검증할지 결정.
