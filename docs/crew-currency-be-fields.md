# 운항승무원 자격유지(Currency/Recency) — BE 엔드포인트·필드 요청

운항승무원의 **법적 자격유지(currency)** 현황을 FE 에서 시각화하기 위한 BE 계약.
야간·계기 요건은 과거 일출/일몰·IFR 실적 로깅이 필요해 **FE 가 계산할 수 없고 BE 가 산출**해야 한다.
명명은 기존 컨벤션(camelCase) 준수, 신규 응답 필드는 nullable 허용.

## 0. 법적 요건 (계산 기준)

| 요건 | 윈도우 | 충족 조건 |
|---|---|---|
| ① 최근비행경험 (recentFlight) | 최근 **90일** | 이착륙 **3회 이상** |
| ② 야간비행 (nightFlight) | 최근 **90일** | **야간** 이착륙 **1회 이상** |
| ③ 계기비행 (instrument) | 최근 **6개월(180일)** | 계기비행 **6시간 이상** AND 계기접근 **6회 이상** |

> 윈도우 일수·충족 기준은 위 값으로 고정하되, BE 응답이 `windowDays`/`required*` 를 함께 내려주면 FE 가 하드코딩 없이 표시한다(추후 규정 변경 대비).

---

## 1. 데이터 소스 — 운항스케줄은 `flightRule` 만, 실적은 crew currency 로 집계

**`operational_schedule` 에는 `flightRule` 1개만 추가**한다. 이착륙·야간·계기시간·계기접근 등 자격유지 카운트는 **운항스케줄 컬럼이 아니라 승무원 쪽(crew currency)에 누적**되며, BE 가 운항 완료(`status = FINISHED`) 시 `flightRule` + 기존 스케줄 필드(`flightDate`/`ata`/`flightTimeMinutes`/`crew[]`/도착지)로 **파생해 적재**한다.

### 1.1 operational_schedule 추가 컬럼 (단 1개)

| 컬럼명 | 타입 | nullable / default | 입력 방식 | 설명 |
|---|---|---|---|---|
| `flightRule` | string(enum) | nullable / **`VFR`** | 기입(미지정 시 VFR) | 실제 적용 비행규칙(VFR/IFR/SVFR). 헬기는 대부분 시계비행이므로 **미지정 시 `VFR` 기본**. 연동 FPL `flightRules` 가 있으면 그 값(`I→IFR`/`V→VFR`)으로 초기화하되, FPL 미연동 운항은 `VFR` 디폴트 → 운항관리사가 IFR/SVFR 일 때만 변경. crew currency 파생의 분류 기준 |

### 1.2 카테고리 — `flightRule` (enum)

`src/lib/status.ts` 의 `Record<string, StatusConfig>` 로 FE 관리(스타일 가이드 §7). 권장 집합:

| 코드 | ko | en | 비고 |
|---|---|---|---|
| `VFR` | 시계비행 | VFR | Visual Flight Rules |
| `IFR` | 계기비행 | IFR | Instrument Flight Rules |
| `SVFR` | 특별시계비행 | Special VFR | 관제권 내 기상최저치 미만 시계비행 |

> **다른 카테고리는 왜 없나**:
> - ICAO Doc 4444 Field 8a 표준은 `I`/`V`/`Y`(IFR→VFR)/`Z`(VFR→IFR) 4종이며 프로젝트 FPL 이 이미 보유(`FLIGHT_RULES_OPTIONS`, `src/lib/flightplan-options.ts`). schedule `flightRule` 은 이 중 `I→IFR`, `V→VFR` 로 매핑하고 `Y`/`Z` 혼합은 주된 규칙으로 보정. (FPL 과 완전 일관을 원하면 `flightRule` 도 `I`/`V`/`Y`/`Z` 그대로 채택 가능 — 단 Y/Z 는 '비행계획 제출' 구성이라 사후 실적 로그엔 부자연.)
> - `SVFR`(특별시계)·`NVFR`(야간시계)·`DVFR`(방공식별구역) 은 ICAO Field 8 이 아닌 운영·관제 개념. currency 목적상 모두 VFR 계열(계기 0)이라 무의미.
> - **`NVFR` 은 의도적으로 제외**: 야간 이착륙은 `flightRule` 이 아니라 `ata`+일몰로 §1.3 에서 별도 파생한다(NVFR 카테고리는 중복·혼선 유발). `DVFR` 은 국내 무관.
> - 결론: currency 가 실제로 구분하는 건 **IFR ↔ 비IFR** 뿐. 표시·기록 편의로 `VFR`/`IFR`/`SVFR` 3종 권장.

### 1.3 crew currency 집계 — BE 파생 규칙

운항 완료 시 **배정 조종사별로 1건의 비행 실적**이 crew currency 에 더해진다. `operational_schedule` 에 카운트 컬럼을 두지 않고, BE 가 다음 규칙으로 파생:

| currency 입력 | 운항 완료 시 파생 규칙 | 요건 |
|---|---|---|
| 이착륙 횟수 | 완료 운항 1건 = 1회 (다구간이면 leg 수) | ① |
| 야간 이착륙 | `ata` + 도착 헬리포트 일몰 기준 야간이면 1회 (BE 자동 판정) | ② |
| 계기비행 시간 | `flightRule=IFR` 이면 `flightTimeMinutes` 가산, 아니면 0 | ③ |
| 계기접근 횟수 | `flightRule=IFR` 이면 1회(착륙당), 아니면 0 | ③ |

> **롤링 윈도우 보존 필수**: 90/180일 트레일링 합산을 위해 currency 는 **단순 누적 카운터가 아니라 "일자별 비행 이벤트"** 위에서 계산돼야 한다(과거 분이 윈도우 밖으로 빠지는 것을 반영). 그 일자별 이벤트 소스는 **이미 `operational_schedule`**(`flightDate`+`crew_list`+`status`+`flightRule`)이다 — §2/§3 엔드포인트가 이를 윈도우로 집계해 응답.

### 1.4 저장 구조 — `crew_experience` 와의 관계 / 새 테이블 필요 여부

- **`crew_experience` 재사용 불가**: 이 테이블은 `start_date`~`end_date` **기간 범위 + 누적 합계**(증명서용 경력 블록)다. 어느 날 착륙했는지 모르므로 "최근 90일" 롤링 윈도우를 못 만든다. **currency 와 granularity 가 다르다** → 그대로 두고(비행경력증명서 용도) currency 는 별개로 산출.
- **새 핵심 테이블 불필요(권장 v1)**: currency 가 필요로 하는 "운항 1건 = 날짜별 이벤트" 로그는 **이미 `operational_schedule`** 이다. currency 는 그 위의 **계산된 뷰**(엔드포인트 집계)로 구현. 핵심 신규 컬럼은 `flightRule` 1개뿐.
- **선택적 신규 저장소** — 다음이 필요해질 때만:
  1. **성능 캐시/머티리얼라이즈드 뷰**: 매 요청 JSONB(`crew_list`) 조회 + 과거 일몰 계산 비용이 크면 일자별 파생 결과를 미리 적재.
  2. **파생 스냅샷**: 운항 완료 시점의 야간 판정·당시 규칙을 freeze.
  3. **수동 보정 테이블**: §1.3 의 `instrumentMinutes`/`approachCount` override 저장.

> **파생 정밀도(확인 필요)**: 위처럼 "IFR 운항 = 전체 비행시간이 계기시간 / IFR 착륙 = 접근 1회"로 파생하면 단순하지만, 실제(IMC 구간만 계기시간, 접근 0~다회)와 차이날 수 있다. 정밀이 필요하면 `instrumentMinutes`·`instrumentApproachCount` 를 **운항별 선택 수동 입력**으로 두고 값이 있을 때만 파생값을 override. **권장: 1차는 파생, 추후 수동 보정 옵션 추가.**

### 1.5 귀속(크레딧) 정책 — BE/운항 결정 필요

실적을 **누구의 자격유지로 귀속**할지: PIC 만인지, PIC·SIC 둘 다인지(조종간 조작 기준). 본 계약은 "배정 조종사별 귀속"을 가정하되 세부 규칙은 BE/운항이 정의(집계 시점에 적용).

---

## 2. 엔드포인트 ① — 승무원별 자격유지 (상세 화면용)

```
GET /api/v1/crew-members/{employeeNo}/currency
```
- 경로 컨벤션은 기존 `GET /api/v1/crew-members/{id}/flight-hours` 와 동일.
- `{employeeNo}` = `crew_member.employee_no` 자연키(= `CrewMemberResponse.id` shim).

### 응답: `CrewCurrencyResponse`

```jsonc
{
  "employeeNo": "P001",
  "asOf": "2026-06-22",            // 계산 기준일(보통 today, Asia/Seoul)
  "recentFlight": {
    "windowDays": 90,
    "required": 3,                  // 이착륙 필요 횟수
    "count": 5,                     // 윈도우 내 이착륙 횟수
    "lastDate": "2026-06-18",       // 가장 최근 이착륙 일자 (없으면 null)
    "met": true,                    // count >= required
    "currentUntil": "2026-08-30"    // 신규 비행 없을 때 자격이 유지되는 마지막 날(아래 정의). 미충족이면 null
  },
  "nightFlight": {
    "windowDays": 90,
    "required": 1,                  // 야간 이착륙 필요 횟수
    "count": 1,
    "lastDate": "2026-06-15",
    "met": true,
    "currentUntil": "2026-09-13"
  },
  "instrument": {
    "windowDays": 180,
    "requiredHours": 6,
    "requiredApproaches": 6,
    "hours": 6.5,                   // 윈도우 내 계기비행 시간(소수 시간)
    "approaches": 7,                // 윈도우 내 계기접근 횟수
    "lastDate": "2026-06-10",
    "met": true,                    // hours>=requiredHours AND approaches>=requiredApproaches
    "currentUntil": "2026-09-20"    // 두 조건 중 먼저 깨지는 날 (둘 다 충족 유지되는 마지막 날)
  }
}
```

### `currentUntil` 정의 (D-N·만료 판정의 근거)
신규 비행이 없다고 가정할 때 자격유지가 **유지되는 마지막 날짜**.
- 이착륙형(①②): `required` 번째로 최근인 (야간)이착륙 일자 `+ windowDays`. 즉 그 날이 지나면 윈도우 내 카운트가 `required` 미만으로 떨어진다.
- 계기(③): 시간 조건이 깨지는 날과 접근 조건이 깨지는 날 중 **이른 날**.
- 현재 미충족(`met=false`)이면 `currentUntil=null`.

> **상태/임박은 FE 가 파생**한다(면허·신검 만료 D-N 패턴과 동일):
> `EXPIRED = !met`, `WARNING = met && currentUntil 이 N일 이내`, `VALID = 그 외`.
> WARNING 임계(N)는 FE 상수로 관리(초안 15일). BE 는 met·count·currentUntil 원자료만 제공.

---

## 3. 엔드포인트 ② — 자격유지 요약 (대시보드 위젯용)

대시보드 "자격유지 임박/만료 승무원" 위젯이 N+1 호출 없이 한 번에 받기 위함.

```
GET /api/v1/crew-members/currency-summary
```
- 대상: ACTIVE 승무원 전체(또는 `?status=` 필터). 정렬은 FE 처리.

### 응답: `CrewCurrencySummaryItem[]`

```jsonc
[
  {
    "employeeNo": "P001",
    "crewName": "홍길동",
    "recentFlight": { "met": true,  "currentUntil": "2026-08-30" },
    "nightFlight":  { "met": false, "currentUntil": null },
    "instrument":   { "met": true,  "currentUntil": "2026-07-02" }
  }
]
```
- 각 요건은 `{ met, currentUntil }` 만 포함(경량). FE 가 최악 상태·D-N·정렬을 계산.

---

## 요약 (BE 작업)

1. **소스**: `operational_schedule` 에 `flightRule`(VFR/IFR/SVFR) 1개 추가. 운항 완료 시 BE 가 이착륙·야간·계기시간·계기접근을 §1.3 규칙으로 **파생해 crew currency 일자별 로그에 적재**(야간 판정에 과거 일출/일몰 필요).
2. **엔드포인트 ①** `GET /crew-members/{employeeNo}/currency` → `CrewCurrencyResponse`.
3. **엔드포인트 ②** `GET /crew-members/currency-summary` → `CrewCurrencySummaryItem[]`.
4. swagger 갱신 → FE `npm run gen:api` 재생성으로 타입 자동 반영.

## FE 후속 (BE 머지 후 구현)

- **승무원 상세**(`crew-detail-panel` 프로필 탭): 자격유지 섹션 — 3요건 신호등(정상/임박/만료) + 충족 카운트(예 `3/3`, `1/1`, `6h·6/6`) + D-N. 기존 `daysUntilExpiry`·`StatusBadge`·3-grid 미니카드 패턴 재사용. 신규 `CURRENCY_STATUS` (`src/lib/status.ts`).
- **대시보드 위젯**(`kpi-row`): 자격유지 임박/만료 승무원 KPI 카드 + Popover 리스트 — 기존 면허·신검 만료임박 위젯(`CrewExpiryList`) 골격 재사용.
- i18n 양방향(`t({ko,en})`), §7 Tooltip 표준 적용.
