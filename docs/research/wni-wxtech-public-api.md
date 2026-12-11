# WNI WxTech Data API — 공개 문서 전수 조사 (2026-12-10)

- 문서: https://wxtech.weathernews.com/products/data/api/en/ (일문 `/products/data/api/`). 레퍼런스 29개 항목, 영문·일문 동일.
- **주의**: 이것은 *공개 판매 상품*의 문서다. 우리가 실제로 키를 가진 API 는 호스트·경로가 다르다 → [wni-actual-api.md](./wni-actual-api.md).
- 공통: 법인 계약(문의 → 견적 → 키 발급). 인증 헤더 — 일반 `X-API-Key`, sky 계열 `authorizationToken`, 유럽 `Api-Key`. **호스트명·레이트 리밋·SLA·재판매 조건은 문서에 없다.** 요금은 호출 수 단계형 월정액(서비스 페이지). 무료 체험은 페이지마다 30일/60일로 엇갈린다.

## 지상 예보·실황 (JSON, 일본 육지 한정이 대부분)

| API | 경로 | 요소 | 해상도/예보 | 지역 | 월 요금(세전) |
|---|---|---|---|---|---|
| 핀포인트 예보 | `/api/v1/ss1wx?lat&lon` | 날씨코드·기온·강수·기압·풍향풍속·습도·체감 | 1km, 1시간 간격 약 72h + 일별 10일 | 일본 | 3만엔~ |
| 실황 | `/api/v1/ss1wx/obs` | 위와 같음 | 1km, 10분 | 일본 | 3만엔~ |
| 5분 예보 | `/api/v1/ss1wx/kakuho` | 날씨코드·강수 | 5분 간격 1h, 10분 간격 3h | 일본 | 3만엔~ |
| 세계 예보 | `/api/v2/global/wx?latlon=lat/lon` | 날씨·기온·강수·기압·바람·습도·일사 | 5km, 72h + 14일 | 남극 제외 전 세계 | 5만엔~ |
| 과거 | `/api/v1/ss1obs?date` | 1시간값, 2018년 이후 | 1km | 일본 | 5만엔~ |
| 적설 예보·실황 | `/api/v1/ss1wx/snwdpt`, `/ss1obs/snwdpt` | 적설심 | 1km, 60h, 11~4월 | 일본 | 3만엔~ |
| 강수 레이더 타일 | `/api/v1/tile/prec` | 래스터 타일 | maxZoom 9, 과거 1h~예보 1h | 동경 118–150°, 북위 20–48° | 미기재 |
| MCP (베타) | `https://wxtech.weathernews.com/api/beta/ss1wx/mcp/`, `…/global/wx/mcp/` | 1km 일본, 5km 세계 | — | — | 미기재 |

지수 7종(정전 리스크, PM2.5, 꽃가루, 황사, 자외선, 열사병 WBGT, 건조)과 유럽 2km(단기·중기·지정 고도 바람 10–300m)도 있다 — 헬기 운항관리 관련성 낮음(WBGT 는 지상 요원 경고 정도).

## 고고도 sky 계열 (글로벌, 견적)

목록 JSON(BaseTime, ForecastTime, 서명 URL) → 파일(GRIB2/GeoJSON).
- WAFS 난기류·착빙·CB 0.25° (`/faa/wafs025/{egrr|kwbc}/{cb|ice|turb}` 등), WAFS 바람·기온 1.25°
- WNI 상공 악천후 `/wni/ascscale/{turb|ice|conv|cb}/{stf|ltf}/grib2` — 0.25°, 5,000–45,000ft 41층, 단기 6h / 장기 48h
- SIGMET `/sigmet/{faa|sadis|jma|noaa|caac}?receivedupto=1–24&element=sigmet|tc|va|airmet` (JSON)
- VAAC 화산재 `/volcano/vaac/geojson` (+6/12/18h 폴리곤)

## 저고도 묶음 (공개 레퍼런스에 없음, 견적)

https://wxtech.weathernews.com/products/data/services/low-altitude/ — 2026-08-20 "低高度気象データAPI" 출시(보도 기사 기준).
- 고해상도 예측: 250m, 고도 10m 간격 4,500m 까지, 10분 간격, 매시 갱신, 0–15h. 바람·기온·강수·하층운량·습도·이슬점·**시정·운저**. 일본 + 한국·대만·중국 일부.
- WNI VIS/CIG 예측: 5km, 30분 갱신, -1h~+24h.
- 핀포인트 LFM(500m 까지), WNI 실황 해석(10분), 아메다스, 일본 공항 METAR/TAF, 강수 레이더(-48h~+15h).
→ 우리가 키를 가진 `sky-drone-api /jma/lfm` 이 이 계열의 일부로 보인다(추측). 단 시정·운저 요소는 우리 키 API 에 없다.

## 화면형 서비스 (API 제공 여부 미기재)

FOSTER-Links·CoPilot·EFB(헬기·항공사), SkyAviators(항공사 대시보드), FlightPlanEditor, ウェザーニュース for business(낙뢰·라이브카메라), ソラテナPro(관측기, 렌탈 월 2.5만엔). → [wni-aviation-services.md](./wni-aviation-services.md)

## 확인 못 한 것

API 호스트, 레이트 리밋, SLA, 재판매 라이선스 / 저고도 API 사양·요금·한국 범위 경계 / METAR/TAF·낙뢰·태풍 API / 레이더 타일의 한반도 실제 데이터 / sky 계열 요금 / 보도자료 PDF 2건(2026-08-03, 08-20) 원문.
