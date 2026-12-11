# WNI 항공·헬기·드론 서비스와 일본 공공 항공 데이터 (2026-12-10)

목적: WNI(Weathernews)와 협업해 그쪽 데이터를 연동하고 **일본에 판매**한다(사업 목표). 그 관점에서 WNI 의 항공 관련 상품과 일본에서 연동이 필요한 공공 데이터를 정리했다.

## WNI 항공·헬기 서비스

| 이름 | 기능 (공식 페이지 확인) | 연동 방식 | URL |
|---|---|---|---|
| FOSTER-Links | 헬기·소형기 운항관리 화면. 시정·운고로 IMC 가능 구역 지도, 비행고도 이하 운량 리스크, 고개 라이브카메라 900곳+, 임의 항로 연직 단면, 레이더·낙뢰·METAR/TAF, 96h 예보, 태풍 영향 | 전용 웹 화면 (API 언급 없음) | wxtech.weathernews.com/industries/helicopter/ |
| FOSTER-CoPilot | 기내 동태관리(이리듐), 위치 추적, 항로 이탈·통신 두절 경보, 기상 iPad·문자 채팅 | 전용 단말 + 웹/앱 | 위 페이지, global.weathernews.com/innovation/foster-copilot/ |
| FOSTER-GA / NAV | 운항 가부 판단 / 기내 태블릿 (2015~2017 보도자료) | 현행 페이지에 없음 | jp.weathernews.com 보도자료 |
| SkyAviators | 항공사 통합 대시보드, METAR/TAF 기반 주의 공항, AI 공항 리스크 48h, 태풍·화산재·낙뢰·난기류, PDF | 웹 | …/products/sky/aviators/ |
| FlightPlanEditor | ATC 비행계획 경로상 악기상·난기류·화산재를 지도·단면에 표시 | 미확인 | …/products/sky/flightplan-editor/ |
| FOSTER-EFB | 조종사 브리핑 문서 묶음, 오프라인 | PC/iPad | …/industries/airline/ |
| ソラテナPro | 소형 IoT 관측기, 7요소 1분 관측, 임계값 경보 | 클라우드(보도자료상 API) | …/products/soratena/ |

- 실적: 일본 내 헬기 700기 이상 지원(2026-07 공지), 中日本航空 닥터헬기 16기지에서 Links·CoPilot 사용.
- **FOSTER-Links 는 AirDeck 의 날씨 화면과 기능이 겹친다.** 협업 구도는 "WNI 데이터 API + AirDeck 예약·편성·배정·서류" 가 자연스럽다(추측).

## 일본 공공 항공 데이터

- **기상청 항공기상**: `data.jma.go.jp/airinfo/` 에 METAR/TAF, SIGMET, 국내·하층 악기상 예상도(하층 상세판 3시간마다 64영역). 운항자용 MetAir(웹), 기계 수신은 기상업무지원센터 실비 배신(요금·조건 미확인).
- **NOTAM/AIP**: AIS JAPAN → SWIM 포털 `top.swim.mlit.go.jp/swim` 로 이관(2025-01-10 운용 개시, 2026-03-04 부터 디지털 서비스 순차). 디지털 NOTAM·AIP(AIXM 5.1.1) 구독형·Web API. 초기 이용자는 항공 관계자 한정 — 외국 법인 자격 미확인.
- **VFR 최저 기상** (지자체 교재 기준, 법령 원문 미확인): 관제권 내 시정 5,000m, 3,000m 미만 비관제 공역 1,500m, 구름과 위 150m·아래 300m·수평 600m. 지표 300m 이하는 시정 1,500m + 구름 회피 + 지표 시인. 관제권 비행장은 지상 시정 5,000m·운고 300m.

## AirDeck 기능별 적용 대응

| AirDeck 기능 (현재 소스) | WNI 로 대체·보강 | 달라지는 점 |
|---|---|---|
| ① 공항별 시간별 기상 (Open-Meteo) | LFM 250m (실제 키), 공개 ss1wx 1km | 공항이 아니라 헬리포트·장외 이착륙장 좌표로 |
| ② 편별 노선 판정 (Open-Meteo 지상값, 판정은 프론트 `flight-weather-impact.ts`) | LFM 고도별 바람, (사양 미확보) 시정·운고 | 비행 고도의 바람, 정풍·측풍 성분. 시정·운고가 들어오면 VMC/IMC 판정 |
| ③ 지도 강수·바람 레이어 (Open-Meteo 격자) | 강수 타일(실제 키, 일본 한정), LFM 격자 | 실황+초단기 예보 타일, 고도 선택 바람 |
| ④ METAR/TAF (기상청 AMO → NOAA) | 저고도·고고도 묶음의 METAR/TAF (사양 비공개) | 소스 일원화 |
| ⑤ NOTAM (aim.koca.go.kr) | WNI 해당 없음 → 일본은 SWIM 디지털 NOTAM | 구조화된 좌표·유효시간 |
| ⑥ 브리핑 PDF | SIGMET·VAAC(현재 403), 항로 바람 값 | 자동 기입 항목 확대 |
| ⑦ SIGWX 차트 (수동 캡처) | ASC Scale·WAFS (현재 403, FL050 이상) | 보조 도식. 헬기 고도는 LFM 로 보완 |

## 새 기능 후보

헬리포트별 운항 가부 타임라인(VIS/CIG + VFR 기준) · 저고도 항로 연직 단면 · 악기상 회피 대체 항로 비교 · 낙뢰 접근 경보 · 헬리포트 현장 관측기 표시 · 착빙 고도(0℃ 고도) · 화산재·SIGMET 항로 저촉 검사 · 예약 단계 결항 가능성(과거 기상) · 항로 라이브카메라 · 태풍 시 기체 대피 권고.

## 2026-12-10 사용자 선택 (적용할 것, 11건)

일본 헬리포트 시간별 기상 · 현재 기상 · 5분 강수 예보 · 강수 레이더 · SIGMET/AIRMET · 화산재 · 상공 악천후 도식 · 저고도 편별 판정 · 헬리포트 운항 가부 타임라인 · 항로 단면도 · METAR/TAF 일원화.
(제외: 세계 5km 예보, 낙뢰, 소라테나, 과거 데이터 결항 가능성.) 선택 페이지: https://claude.ai/artifact/LcmNakoVZNTFBAAY61JcfJ
