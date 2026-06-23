# 승객 객실 존(Cabin Zone, FWD/MID/AFT) — BE 필드 요청

W&B(중량·평형) Sheet 의 무게중심(CG) 정확도를 위해 **승객별 탑승 존**을 PAX 단계에서 지정·저장한다.
현재는 W&B 가 존별 **인원수(count)만** 저장해 "누가 어느 존에" 정보가 소실된다(개별 승객↔존 매핑 불가).
명명은 기존 컨벤션(camelCase) 준수, 신규 응답 필드는 nullable 허용.

## 0. 배경 — 왜 필요한가

- 헬기 객실은 종방향 스테이션(전/중/후 = FWD/MID/AFT)별 **arm(모멘트 암)이 다르다**. 같은 인원이라도 어느 존에 앉느냐로 CG 가 크게 변한다(`wb-aircraft-data.ts` 의 존별 arm 상수 참조).
- 현행 W&B 계산기는 `paxFwd/paxMid/paxAft` 를 **수동 number 입력**하고 BE 에는 `load.paxZones=[{zone,count}]` 로 **count 만** 저장한다 → 개별 승객의 존 선호가 보존되지 않는다.
- PAX 탭에서 승객마다 존을 지정하면 W&B 가 이를 **집계해 자동 채움** → 입력 이중화 제거 + CG 정확도 향상.

## 1. 추가 필드 (단 1개, 승객 엔트리에)

`operational_schedule` 의 승객 JSONB 엔트리(`SchedulePassengerEntry`)와 추가 요청(`PassengerAddRequest`)에 동일 필드 1개를 추가한다.

| 필드 | 타입 | nullable / default | 설명 |
|---|---|---|---|
| `cabinZone` | string(enum) | nullable / **null** | 승객 탑승 객실 존. `FWD`/`MID`/`AFT`. 미지정(null)이면 W&B 가 기존 "총원 순차 분배(FWD→MID→AFT)" 로 fallback |

- `SchedulePassengerEntry.cabinZone` (응답에 포함)
- `PassengerAddRequest.cabinZone` (추가/수정 요청에 포함)
- 좌석 번호(`seatNo`, 자유 텍스트 "1A")는 **그대로 유지** — 존(zone)은 별개의 구조화 필드. seatNo 에서 존을 추론하지 않는다.

### 1.1 enum — `cabinZone`

`src/lib/status.ts` 의 `CABIN_ZONE` (`Record<string, StatusConfig>`) 로 FE 관리(스타일 가이드 §7).

| 코드 | ko | en | 비고 |
|---|---|---|---|
| `FWD` | 전방 | Forward | 객실 전방 스테이션 |
| `MID` | 중앙 | Mid | 객실 중앙 스테이션 |
| `AFT` | 후방 | Aft | 객실 후방 스테이션 |

> 일부 VIP 기체(예: HL9687/HL9698)는 FWD 좌석이 없다(arm 0). FE 가 기체 variant 의 `seats.{fwd,mid,aft}` 로 **선택 가능한 존을 제약**하고, 존별 인원 ≤ 좌석수 정합성을 검증한다(BE 는 enum 유효성만).

## 2. W&B 연동 — count 파생 (BE 무변경, FE 처리)

`load.paxZones` 의 저장 구조(`[{zone,count}]`)는 **그대로 유지**한다. 변경점은 FE 가 count 를 **수동 입력 대신 승객들의 `cabinZone` 으로 집계**한다는 것뿐:

```
paxFwd = 승객 중 cabinZone==="FWD" 수
paxMid = 승객 중 cabinZone==="MID" 수
paxAft = 승객 중 cabinZone==="AFT" 수
(cabinZone=null 승객은 기존 순차 분배로 채움)
```

> **체중은 변경 없음**: W&B 는 현행대로 **계절 표준중량(여름 75kg / 겨울 77kg)** 을 사용한다. 개별 `passengerWeight` 를 moment 계산에 반영하지 않는다(항공사 standard weight 방식 유지). 본 요청은 **존 배정만** 다룬다.

## 요약 (BE 작업)

1. `SchedulePassengerEntry.cabinZone` + `PassengerAddRequest.cabinZone` 추가 (enum `FWD`/`MID`/`AFT`, nullable, default null).
2. enum 유효성 검증만. count 집계·존 제약·정합성은 FE.
3. swagger 갱신 → FE `npm run gen:api` 재생성으로 타입 자동 반영.

## FE 후속 (BE 머지 후 wire-up)

- **PAX 탭**(`schedule-pax-tab.tsx`): `seatNo` 옆 존 Select(`CABIN_ZONE`) **활성화** + 명단 칩에 존 표기. 현재는 골격(임시 FE 타입)으로 선구축됨.
- **W&B 계산기**(`wb-manifest-calculator.tsx`): 저장본 없을 때의 hydration 을 "총원 순차 분배" → **승객 `cabinZone` 집계**(`aggregateCabinZones`, `src/lib/cabin-zone.ts`)로 교체. ⚠️ 기존 hydration race 주의(useEffect deps 정제).
- **작성 타이밍**: W&B 작성은 예정 출발 **2시간~1시간 30분 전** 권장 — `src/lib/wb-timing.ts` advisory 배지로 안내(차단 아님). BE 무관, 이미 구현.
