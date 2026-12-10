# 프레젠테이션 시나리오용 화면 조사 (2026-12-10)

프레젠테이션 재생기가 가리키는 화면 요소와 셀렉터. 셀렉터는 언어에 따라 바뀌지 않는 `data-testid` / `data-demo-region` / Radix `id$="-trigger-…"` 만 쓴다(aria-label 은 언어별로 달라 쓰지 않는다). 시나리오 정의: `src/lib/presentation/scenarios.ts`.

## 공통

- 왼쪽 메뉴: `[data-slot="sidebar-content"] a[href="/경로"]` (문서 메뉴는 접혀 있어 `/documentation/management` 를 먼저 눌러 펼친다)
- 목록·상세 패널: `[data-demo-region="panel-left"]`, `[data-demo-region="panel-right"]`
- 현재 탭 내용: `… [role="tabpanel"][data-state="active"]`
- 기존 시연 바(Shift+D)가 쓰던 지목 대상(`data-demo-region` 다수)은 이미 검증된 것이라 재사용했다.

## 날씨·외부 정보

| 화면 | 요소 | 셀렉터 | 데이터 출처 |
|---|---|---|---|
| 대시보드 | 시간별 기상 줄(강수·기온·바람·일출/일몰) | `[data-demo-region="dashboard-weather-strip"]` (추가) | `/api/v1/aip/weather/hourly` → Open-Meteo(저장본 우선) |
| 대시보드 | 공항 선택 / 항목 | `weather-airport-select`, `weather-airport-{ICAO}` (추가) | 같음 |
| 대시보드 | 노선 날씨 카드 | `[data-demo-region="dashboard-route-weather"]` (추가) | 같음, 판정은 프론트 `lib/flight-weather-impact.ts` |
| 대시보드 | 편별 행 → 항로 지도 창 | `route-weather-row` → `route-weather-dialog` (추가) | Mapbox 토큰 필요 |
| 지도 | METAR/TAF 원문 | `route-metar-taf-button` / `-popover` (추가) | `/aip/metar/{icao}`, `/aip/taf/{icao}` → 기상청 AMO, 실패 시 NOAA AWC |
| 지도 | 출발·도착 NOTAM | `route-notam-button` / `-popover` (추가) | `/aip/notam?location=` → aim.koca.go.kr |
| NOTAM 화면 | 공항 목록 / 공항 버튼 / 항목 / 상세 | `[data-demo-region="notam-search"]`, `notam-airport` (추가), `notam-item`, `notam-detail` (추가) | `/aip/notam?fir=RKRR` |
| 운항 스케줄 › 브리핑 탭 | 항로 NOTAM / PDF | `briefing-notam-section`, `briefing-preview-pdf-button` → `briefing-preview-dialog` | `POST /aip/notam/route` (회랑 10NM) |

- 로컬 수집 상태(2026-12-10): 기상청 AMO 연결 시간 초과 → NOAA 로 METAR 18곳 중 10곳, TAF 10곳 / NOTAM 1,214건 / Open-Meteo 34지점. 외부 소스는 키 불필요. Open-Meteo 는 하루 호출 한도가 있다.
- "기상 새로고침" 버튼은 없다(대시보드 새로고침은 날씨를 다시 읽지 않는다).
- 외부 바로가기(AMO, UBIKAIS 등)는 새 탭 링크라 시연에서 누르지 않는다.

## 전세 운송 (`/charter-reservation`)

- 처음 보기는 타임라인. 상태 막대 `reservation-status-cards`, 보기 전환 카드 `reservation-view-card`, 카드 `reservation-card-{id}`, 새 예약 `[data-demo-region="charter-intake"]`(쓰기 권한 필요).
- 상세 탭: `[role="tab"][id$="-trigger-{profile|flight|schedules|system}"]`. "운항 스케줄 추가" `[data-demo-region="charter-schedule-add"]` 는 스케줄 탭을 열어야 생긴다(접힌 상태, 펼침 `toggle-add-schedule-form`).
- 스케줄 표 행 `schedule-row-{scheduleId}` → 같은 화면에서 `schedule-edit-dialog`. ↗ 버튼은 새 탭이라 재생기가 따라갈 수 없다 → 다음 단계에서 `/schedule?id=…` 로 이동.
- 지난 편은 기본으로 숨겨진다 → 시나리오 대상은 "이번 달 목록에 보이고 앞으로 운항이 남은 예약"으로 고른다.
- 새 예약을 실제로 만드는 시연은 입력 동작(type/fill) 확장, 셀렉터 6곳 추가, 데이터 정리 방안이 필요해 하지 않았다. 저장 후 탭 개수가 두 배로 보일 수 있다(코드 추정).
- 기간 필터 불일치: 페이지 기본값은 이번 달, 필터 화면 표시는 앞으로 30일.

## 운항 스케줄 · 비행계획서 (`/schedule`)

- 운항 행 `schedule-row-{id}` (추가, `key={schedule.id}` 인 `<tr>` 에만). 주소에 `?id=` 를 넣으면 화면이 스스로 선택해 "눌러서 열었다" 가 안 보이므로 `?date=` 만 쓴다.
- 상세 탭 `[role="tab"][id$="-trigger-{basic|ops|crew|pax|fpl|ofp|wb|briefing}"]`.
- FPL 탭: 빈 상태 `fpl-empty-state`, 생성 `fpl-create-button`(사전 검증: 기장 배정 + 기체·출발·도착·ETD), 자동 채우기 `fpl-autofill-button`, 구역 `fpl-section-{1..7}`(추가), 항목 `fpl-field-{key}`(추가), PDF `fpl-preview-pdf-button` → `fpl-preview-dialog`.
- 자동 채움 출처(`lib/flightplan-derive.ts`): 스케줄(출발·도착·EOBT·DOF·비행규칙) / 기체(순항 속도) / 승무원 배정(기장 이름) / 중량평형(이륙 연료 `load.fuelKg`).

## 운항 편성 · 승무원 배정 (참고, 시나리오에서는 뺐음)

- 하루 자동배정 `crew-auto-assign-day-button` → 다이얼로그(서버 호출 없는 미리보기). **"적용 (N)" 만 저장**, 취소·Esc 는 저장 없음. 좌석 칸 `crew-auto-assign-seat-trigger` / `-popover`.
- 승무원 탭: `crew-tab-auto-assign-button` 은 **누르는 즉시 저장**(시연 금지), `crew-tab-recommend-button` 은 패널 열기만, `crew-tab-recommend-confirm-button` 은 저장.
- 자동 배정 후보 계산이 보는 것: 재직, 좌석 자격, 면허·신검 만료, 동승 금지, 시간대 겹침, 최근 30일 비행시간. **휴식·근무한도·자격유지는 후보 계산에 들어가지 않는다**(승무원 스케줄 화면에서 별도 표시).
- 승무원 스케줄 `crew-schedule-timeline`: 휴식 블록(빗금), 근무한도 열(초록/주황/빨강). 막대·이름 칸에는 셀렉터가 없다.
