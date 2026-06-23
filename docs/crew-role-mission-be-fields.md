# 승무원 역할(crewRole)·임무(mission)·언매칭(hatecrew) — BE 계약 정정 요청

v0.104 에서 추가된 `crewRole` / `availableMission` / `hatecrew` 를 FE 가 화면에 반영하면서 발견한 **개념 분류 오해**를 정정 요청한다.
명명은 기존 camelCase 준수, 신규/변경 enum 은 nullable 허용.

## 0. 핵심 — 역할(role)과 임무(mission)는 다른 축이다

현재 BE 는 7개 코드(`C/F/S/T/H/O/DISP`)를 **`crewRole` enum 하나로 묶어** 내려준다. 그러나 운용상 이 코드들은 **서로 다른 두 축**이다:

| 축 | 의미 | 코드 집합 |
|---|---|---|
| **역할 (role / crewRole)** | 그 승무원이 *무엇인가* (좌석·직무) | **`C`(기장) / `F`(부기장) / `DISP`(운항관리사)** — 3종만 |
| **임무 (mission)** | 그 운항에서 *무엇을 수행하는가* (훈련·심사 맥락) | **`C / F / S / T / H / O / DISP`** — 7종 전체 |

> 예: "기장(role=C)이 교관(mission=T) 임무로 탑승", "부기장(role=F)이 학생(mission=S) 임무로 탑승".
> 즉 `S`(학생)·`T`(교관)·`H`(심사관)·`O`(관찰자) 는 **역할이 아니라 임무**다.

## 1. 요청 사항

### 1.1 `crewRole` enum 축소 — C/F/DISP 3종

- `crew_member.crewRole` 및 `CrewAssignRequest.role` 의 허용 enum 을 **`C`/`F`/`DISP`** 로 제한.
- 이전 `PIC`/`SIC`/`MECHANIC` 폐기(이미 v0.104 에서 코드 교체됨, FE 잔존 참조 정리 완료).
- `S/T/H/O` 는 `crewRole` 에서 제외(아래 mission 으로 이동).

### 1.2 `ScheduleCrewEntry.role` enum 동일 축소

- 현재 `"C"|"F"|"S"|"T"|"H"|"O"|"DISP"` union → **`"C"|"F"|"DISP"`** 로 축소.
- FE 는 배정 시 role 에 C/F/DISP 만 전송한다(직렬화 호환 — 현 union 의 부분집합).

### 1.3 `availableMission` / `mission` 의 코드 universe 명시

- `crew_member.availableMission` 과 `ScheduleCrewEntry.mission` / `CrewAssignRequest.mission` 의 값은 **`C/F/S/T/H/O/DISP` 7종** 중에서 선택.
- 가능하면 **`/api/v1/enums` 에 `mission`(또는 `missionType`) enum 을 등록**해 FE 가 동적 캐시할 수 있게 한다. 미등록 시 FE 는 `src/lib/status.ts` 의 `MISSION_TYPE` 상수(7종)로 임시 운영하다가 BE enum 등록 시 교체한다.

### 1.4 배정 검증 (이미 구현된 것으로 보임 — 확인만)

- `crew_list` 배정 시 `hatecrew` 충돌은 **409(SCH_032)** 로 거부 (swagger 주석 확인됨). FE 는 409 를 "언매칭 충돌" 전용 토스트로 처리한다.
- (선택) `mission` 이 해당 승무원의 `availableMission` 에 포함되는지 BE 가 검증하면 FE pre-filter 와 이중 안전.

## 2. FE 현재 상태 (이 요청 기준 선반영 완료)

| 항목 | FE 처리 |
|---|---|
| `CREW_ROLE` 상수 | `C/F/DISP` 로 교체 (`src/lib/status.ts`) |
| `MISSION_TYPE` 상수 | `C/F/S/T/H/O/DISP` 7종 신설 (BE enum 등록 시 교체 예정) |
| 승무원 폼 | `availableMission`(7종 토글 칩) + `hatecrew`(멀티선택 칩) 입력 추가 |
| 배정 UI | role=C/F/DISP, mission Select(해당 승무원 availableMission 으로 제한), singleton=C·F |
| 잔존 PIC/SIC 참조 | crew/charter/crew-schedule/dashboard 전수 마이그레이션. 단 **로그북 PIC/SIC 비행시간 컬럼·서명란 라벨은 규제 표준 용어라 보존** |

## 3. 미해결 / 협의 필요

- `mission` enum 의 BE 등록 여부(1.3). 등록 전까지 FE 상수 운영.
- `DISP`(운항관리사)는 좌석 크루가 아니므로 스케줄당 **복수 허용**(C·F 만 1명 제한). BE singleton 제약이 있다면 동기화 필요.
