# WNI 실제 계약 API — 사양과 호출 검증 (2026-12-10)

과거 UAM 프로젝트에서 WNI(Weathernews)로부터 받은 API 를 다시 쓸 수 있는지 확인한 결과다.

- 출처: `WNI API 종합.xlsx`(시트 "API", "API 사용명세"), 사양서 zip(`drive-download-20261210T140757Z-1-001.zip` → `wni-specs/*.xlsx` 11개). 둘 다 `D:\source\airdeck소개\` 에 있다.
- 키: 종합 엑셀 G열에 있다. PC 에서는 `D:\source\airdeck소개\local-run\wni.env` (`WNI_KEY_MAIN`, `WNI_KEY_SORATENA`, `WNI_TOKEN_SKY`(=MAIN), `WNI_SORATENA_DEVICE`) 로 옮겨 두었다. **값은 문서·커밋에 적지 않는다.**
- 실제 응답 샘플(키·서명 URL 제거): `D:\source\airdeck소개\local-run\wni-samples\` (LFM JSON, 강수 타일 PNG·목록·범례, 오류 본문)
- 호출 시각: 2026-12-10 14:11Z 전후, 전부 GET.

## 한눈에

| # | API | 호스트 | 인증 | 지금 키로 | 지역 |
|---|---|---|---|---|---|
| 001 | 고해상도 기상 예측 (LFM, 250m) | `sky-drone-api.weathernews.com` | 헤더 `authorizationToken` | **200 동작** | 일본·한국·대만·중국 일부 |
| 006 | 강수 나우캐스트·단시간 예보 타일 | `sky-drone-api-tile.weathernews.com` | 목록·범례만 `authorizationToken`, 타일은 인증 없음 | **200 동작** | 일본 기상청 레이더 기반 — **서울·수도권은 범위 밖** |
| 002 | KMA AWS 관측 | `sky-drone-api…/kma-aws/*` | `authorizationToken` | 403 | 한국 |
| 003 | 소라테나 관측기 | `soratena.weathernews.jp/api/v1/data[/latest]` | 헤더 `X-API-Key` (별도 키) | 인증 통과, 디바이스 `ST2DGE10-000262` 데이터 없음 (404 / 빈 배열) | 설치 지점 |
| 004 | 위성 영상 (Himawari) | `wrap.wni.com/api/V1/sat/...` | 쿼리 `user_key` | 403 `Authentication failed` | 전구·일본역 |
| 005-1/2 | 강수 레이더 GRIB2 (KMA 한국 / JMA 일본) | `sky-foss-api.weathernews.com/radar/{kma/korea|jma/japan}/grib2` | `authorizationToken` | 403 explicit deny | 한국 / 일본 |
| 007 | 낙뢰 (**JSON**, 엑셀의 "GRIB2" 는 오기) | `sky-foss-api…/wni/thunder/json` | `authorizationToken` | 403 | 전 지구 |
| 008 | ASC Scale (난기류·착빙·대류·CB) | `sky-foss-api…/wni/ascscale/{turb|ice|conv|cb}/{stf|ltf}/{grib2|geojson?fl=}` | `authorizationToken` | 403 | 전 지구, FL050~FL450 |
| 009 | VIS/SIG (시정·운고, 과거 1h~+24h, 30분 간격) | 미상 | 미상 | 사양서 없음 | 미상 |

**sky-foss-api 403 의 성격** (확인): 우리 키·SORATENA 키·무작위 가짜 키·없는 경로 모두 같은 403 `{"Message":"User is not authorized to access this resource with an explicit deny in an identity-based policy"}`. 헤더 없이는 401, `x-api-key` 헤더는 401 → 헤더 이름은 맞다. 같은 키가 `sky-drone-api` 에서는 통과 → 키 자체는 살아 있다.
추측: sky-foss-api 쪽 권한이 회수·만료됐다(과거 서명 URL 의 Expires 가 2023-12 무렵). **WNI 에 재발급·권한 복구를 요청해야 한다.**

## 001 고해상도 기상 예측 (LFM) — 지금 쓸 수 있는 핵심

- `GET /jma/lfm/index?elements=ugrd,vgrd,tmp,apcp,lcdc` → 요소별 basetime 24개(UTC `YYYYMMDDThh`), validtime +0~+10h (apcp 는 +1h 부터). 1시간마다 갱신, 발표 약 90분 뒤 취득 가능, 과거 24시간 보존.
- `GET /jma/lfm/data`
  - 필수: `elements`(2개까지 묶음 확인, 3개 이상은 미확인), `basetime`, `validtime`, `lat_start`/`lon_start`(북서단), `lat_end`/`lon_end`(남동단)
  - 고도: `altitude`(해면) 또는 `alt_surface`(지상) 중 하나 필수, 0~4,500m, 10m 단위 (사양서의 "10,000m" 는 이 키로 막힘)
  - 선택: `minutes`(0~50, 10분 단위), **`grid`(250|500|1000|2000) — 사양서에 없지만 동작**
  - 응답: `Data[].Contents` = 북서→남동 행 우선 1차원 배열, `RequestParameters` 의 `Lat_start_base`·`Lon_start_base`·`Lat_interval`·`Lon_interval`·`Height`(=행)·`Width`(=열). Appendix 의 "Height 는 열" 설명은 틀렸다. 응답 영역은 요청보다 블록 경계로 넓혀져 오므로 셀 위치는 base+interval 로 계산한다.
  - 단위: `ugrd`/`vgrd` m/s, `tmp` K, `apcp` mm(적산 기간 미기재), `lcdc` % (지상~2km 하층운량). `apcp`·`lcdc` 는 지상 한정.
  - 풍속 = sqrt(u²+v²), 풍향 = (atan2(-u,-v)+360) % 360
  - 오류: `400_005`(24시간 넘은 basetime), `400_010`(고도 범위), `400_020`(grid 값)
  - 실측: 김포 300m 점 요청 → 9×9 블록, 2.35 m/s 151°. 도쿄 `alt_surface=150` 200. 1°×1° 를 grid 250 으로 받으면 401×321(1.4MB), grid 2000 이면 51×41(45KB). 사양서의 "200㎢ 상한" 은 강제되지 않았다(1°×1° 까지만 확인).
- **없는 것**: 시정·운저 요소는 없다(VIS/SIG 는 별도 API, 사양서 없음).

## 006 강수 타일

- `GET /tile/rainfall/list[?from&to]`(인증) → 항목: dataName, 시각, `zoomlevel.MIN/MAX`, `area.ELON/WLON/Nlat/Slat` (사양서 표기와 대소문자 다름)
  - 관측 `JMA_OBS_RADAR_PRCINT_*` 줌 1~9 / 예보 `JMA_NOWCAS_PRCINT_HRES_*` 5분 간격 줌 1~9 / `WNI_KAKUHO_PRCRIN_1km`·`JMA_NOWCAS_RADAR_AMEDAS_PRCRIN` 줌 1~7 / `JMA_SRF_RADAR_AMEDAS_PRCRIN` 줌 1~5
  - 범위: 과거 48h ~ 미래 15h (±1h 는 5분 간격)
- `GET /tile/rainfall/colormap`(인증) → 251키, mm/h 추정: 0.25 연하늘 → 1 파랑 → 2 연두 → 4~12 초록 → 18 노랑 → 24~50 주황 → 75 빨강 → 100 자홍 → 150+ 보라
- `GET /tile/rainfall/image/{dataName}/{z}/{x}/{y}[.png]` — **인증 없음**, XYZ(좌상단 원점, 사양서의 "TMS" 는 틀림), 256px 팔레트 PNG, 투명 배경, 관측 범위 밖은 알파 16 회색, 범위 밖·줌 초과는 404. CORS `*`, ETag 있음, Cache-Control 없음.
- 실측: 서울 z7 타일의 99% 가 범위 밖. 부산 부근은 경계 안쪽으로 보인다.

## 002·003·004·005·007·008 사양 요점 (지금은 사용 불가)

- **002 KMA AWS**: `/kma-aws/point_list` → `Point_Data[]`(Lclid, 지점명, Altitude(m 로 보임), Lat, Lon, QC) / `/time_index?lclid=` / `/data?lclid=&validtime=YYYYMMDDThhmm`. 요소 WNDDIR·WNDSPD(m/s)·AIRTMP(℃)·RHUM·ARPRSS/SSPRSS(hPa)·PRCRIN_1HOUR/1DAY. 1분 관측. baseURL 이 사양서에 없다.
- **003 소라테나**: `latest?deviceId=` / `data?deviceId=&from&to`(KST, 최대 7일, 생략 시 최근 60분). 필드 `i,m,v(풍속),d(풍향),vx(최대순간),dx,t,r,p,l,r1m,rf10m,a`, 결측 -99. 429 제한 있음(수치 미기재). 유효한 deviceId 필요.
- **004 위성**: catalog → `/sat/{짧은 이름 HIMA8_…}/time_index.json` → `wrap.wni.com/api-nc/V1/sat/{validtime}/images/{z}_{y}_{x}.png`. 5분 갱신, COLOR/VIS/IR/WV/CLDTOP × 전구/일본역. 최대 줌 COLOR 7, VIS 8, 나머지 6.
- **005 레이더**: 목록 JSON `list[{BaseTime, URL}]` → 서명 URL 의 GRIB2. 요소·격자·주기는 사양서에 없다("API 보충설명서" 필요).
- **007 낙뢰**: 목록 → `GLOBAL_LIGHTNING_{시각}.json` 서명 URL. 요소 LATD, LOND, THNDR_ELCCRT(피크 전류), THNDR_TYPE(Flush=낙뢰, Pulse=구름간), THNDR_MULT_cg/ic, THNDR_HGT_ic.
- **008 ASC Scale**: 목록 `{"list":[{BaseTime, ForecastTime, UpdateTime, URL}]}`(UTC `YYYYMMDDhhmmss`) → 서명 URL. stf=FT0~6(1시간 간격), ltf=FT0~48. GeoJSON 은 `fl=050~450`(10단위). **헬기 주 고도(5,000ft 이하)는 최저층 FL050 한 층만 걸친다.** GeoJSON properties·등급 의미는 사양서에 없다.

## 과거 UAM 프로젝트의 사용 방식 (종합 엑셀 "API 사용명세")

- LFM: 한반도 전역 바람 파티클(1,000m 메시, 0~코리도 최고고도 50m 간격), 수직 차트·윈드시어(250m 메시), SID/코리도/STAR 웨이포인트별 apcp·ugrd·vgrd·lcdc·tmp → 윈드로즈(2,000m 메시).
- Drone API(AWS): 버티포트 근접 관측소 1분 주기 자동 수집.

## AirDeck 적용 (2026-12-10 결정·진행)

- 흐름: **백엔드가 WNI 를 호출·가공해 프론트에 제공**한다. 프론트가 WNI 를 직접 부르지 않는다.
- 지금 키로 만들 수 있는 것: 헬리포트 저고도 바람·기온·하층운량·강수(현재~+10h), 고도별 바람 프로파일, 편별 항로 지점의 순항 고도 바람과 정풍·측풍 성분, 항로 연직 단면(바람·기온), 강수 타일 지도 레이어(일본·남동해역).
- 백엔드 작업: worktree `D:\source\airdeck소개\airdeck-backend-wni`, 브랜치 `feat/wni-wxtech` (push 안 함). 설정 env `AIRDECK_WNI_ENABLED`, `AIRDECK_WNI_API_KEY` 등.
- **WNI 에 요청할 것**: sky-foss-api(레이더·낙뢰·ASC·SIGMET·화산재) 권한 복구, 위성 `user_key` 재발급, KMA AWS baseURL·권한, VIS/SIG 사양서, 레이더·낙뢰 GRIB2/JSON 보충설명서, 한국 영역 강수 타일 제공 여부, 유효한 소라테나 deviceId, 재판매(일본 판매) 라이선스 조건.
