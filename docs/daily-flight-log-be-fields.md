# Daily Flight Log — Tier 1 신규 필드 요청 (BE)

운항관리사 관점에서 "그날 운항 전체"를 담기 위한 `DailyFlightLog` 확장 필드.
`DailyFlightLogRequest` 와 `DailyFlightLogResponse` **양쪽에 동일하게** 추가 요청.
모든 신규 필드는 **nullable**. 명명은 기존 컨벤션(camelCase, `dutyDispatcher` / `standbyCrew`) 준수.

---

## 1. 근무자 (Duty Roster)

### dispatcherShifts
- 타입: `string` (JSON 배열 직렬화 — 기존 `standbyCrew` 와 동일 패턴)
- nullable: true
- 설명: 운항관리사 교대조. 교대 코드 + 근무시간 + 담당자.
- 요소 구조: `{ "shift": string, "timeRange": string, "name": string }`
  - shift: 교대 코드 (A / L / P / D1)
  - timeRange: 근무시간 (예: "0730~1630")
  - name: 담당 운항관리사
- 예시: `[{"shift":"A","timeRange":"0730~1630","name":"정기종"},{"shift":"L","timeRange":"0730~1730","name":"이동윤"}]`

### flightCrewRoster
- 타입: `string` (JSON 배열 직렬화)
- nullable: true
- 설명: 운항승무원 편조. 구분별 탑승 승무원.
- 요소 구조: `{ "category": string, "crew": string }`
  - category: 구분 (MORNING / AFTERNOON / CHARTER / TRAINING)
  - crew: 승무원 (예: "현형일/박경민")
- 예시: `[{"category":"MORNING","crew":"현형일/박경민"},{"category":"AFTERNOON","crew":"황광원/안진호"}]`

> 비고: 구조화 2종은 `standbyCrew` 처럼 JSON 문자열로 직렬화. BE 가 nested DTO 를 선호하면 객체 배열로 받아도 무방(FE 가 맞춤).
> 기존 `dutyDispatcher` / `dutyManager` / `standbyCrew` 는 유지 (당직 책임자 / 매니저 / 대기 승무원).

---

## 2. 운항 실적 — 노선별 특이사항 (Operations Notes)

### regularRouteNotes
- 타입: `string`
- nullable: true
- 설명: 정기 노선 특이사항.
- 예시: `"정상 운항"`

### trainingCheckNotes
- 타입: `string`
- nullable: true
- 설명: 훈련 및 심사 비행 특이사항.
- 예시: `"NIL"`

### charterNotes
- 타입: `string`
- nullable: true
- 설명: 전세 운항 특이사항.
- 예시: `"NIL"`

> 비고: 기존 `issues` 는 "그 외 특이사항" 의미로 정착 (FE 라벨만 조정, 컬럼 변경 없음).

---

## 3. 기상 (Weather) — 분리

### departureWeather
- 타입: `string`
- nullable: true
- 설명: 출발지 기상.
- 예시: `"NIL"`

### enrouteDestWeather
- 타입: `string`
- nullable: true
- 설명: 목적지·항로 기상.
- 예시: `"NIL"`

> 비고: 기존 `weatherSummary` 처리 BE 결정 필요.
> 권장: deprecate 후 두 필드로 대체. 마이그레이션 시 기존 `weatherSummary` 값은 `departureWeather` 로 이관.

---

## 4. NOTAM (기존 유지)

### notamInfo
- 타입: `string` (기존)
- nullable: true
- 설명: 특이 NOTAM. 신규 컬럼 아님 — 그대로 사용.

---

## 요약 (신규 컬럼 7개)

- `dispatcherShifts` : string (JSON)
- `flightCrewRoster` : string (JSON)
- `regularRouteNotes` : string
- `trainingCheckNotes` : string
- `charterNotes` : string
- `departureWeather` : string
- `enrouteDestWeather` : string

추가 후 swagger 갱신 → FE `npm run gen:api` 재생성 시 자동 반영. BE 머지 완료되면 FE(생성/뷰 다이얼로그 · PDF · documentation)에 연동.
