# Changelog

이 파일은 [release-please](https://github.com/googleapis/release-please) 가 Conventional Commits 를 기반으로 자동 관리합니다.

## [0.9.3](https://github.com/JH2305/AirDeck/compare/v0.9.2...v0.9.3) (2026-10-16)


### 새 기능

* **briefing:** 브리핑 NOTAM 선택 첨부 — 탭 목록 체크한 항목만 PDF 에 포함 ([994326a](https://github.com/JH2305/AirDeck/commit/994326a11f547fe8618b26b27bd7b5ad9417dd18))
* **briefing:** 브리핑 시트 METAR 보정·차트 저장·OFP/W&B 합본·NOTAM 축소 적용 ([db96a0d](https://github.com/JH2305/AirDeck/commit/db96a0dcaf82c68a63ad458ee9bc77dfa34910ea))
* **briefing:** 첨부 차트 브라우저(IndexedDB) 보관소 + BE 저장 요청서 ([1d8cdd4](https://github.com/JH2305/AirDeck/commit/1d8cdd4c8fb6ec63bc2fca0793e04834e5b7c610))
* **demo:** 시연 흐름 바 — 배지 클릭 시 화면 지목 스포트라이트·설명 말풍선 ([1c2932e](https://github.com/JH2305/AirDeck/commit/1c2932e1e5e3a9a7dc86f880cfdbaf859559b2bc))
* **fpl:** 이전 FPL 불러오기 — 같은 구간 목록에서 선택해 복사 ([072f7b6](https://github.com/JH2305/AirDeck/commit/072f7b6226de06716a1ad67ef72bf6079841dbfd))
* **notam:** 경로 NOTAM 조회 비행규칙 전달·순항고도 필터·브리핑 전용 회랑 ([925ff44](https://github.com/JH2305/AirDeck/commit/925ff4472aa367eacea53ab2f3059394b5eb53a5))
* **ofp:** OFP 입력값 저장·복원 + 이전 OFP 불러오기 ([a8fa2f2](https://github.com/JH2305/AirDeck/commit/a8fa2f21bd2d7abbcf6d46860e65ea7bcdf26185))
* **pdf:** PDF 합본 유틸(mergePdfBlobs) + 문서 파일 Blob 조회 ([dcfbfe2](https://github.com/JH2305/AirDeck/commit/dcfbfe2eda1bf085e170c07bb3b7f4f127696945))
* **schedule:** 연결편 확정을 후보 배지·기체 그룹 헤더에서 바로 ([fdd62f3](https://github.com/JH2305/AirDeck/commit/fdd62f369daab838adc79ad3107625746cb2f9ef))
* **schedule:** 이착륙 수행자 입력란을 엔진시각·연료량 아래 별도 카드로 이동 ([2b16178](https://github.com/JH2305/AirDeck/commit/2b16178692b5765c063f9cca97e4e530d258cd1e))
* **schedule:** 장기전세 운항 승객 명단 메일을 첨부 대신 본문 표기로 발송 ([9822fd7](https://github.com/JH2305/AirDeck/commit/9822fd77b92a86bc247986b3cd74bd178645c5e2))
* **ui:** LNB 하단 대한항공 로고 + NOTAM 한글 용어를 "항공고시보" 로 통일 ([b0b288a](https://github.com/JH2305/AirDeck/commit/b0b288a621e2498b34998bdfabb29a79c577de66))
* **weather:** 헬기장 → METAR 조회 관측소 후보 선정 로직 ([0d576f1](https://github.com/JH2305/AirDeck/commit/0d576f12c8ffdc705308b8f23b2b5478744b982c))


### 버그 수정

* **charter:** 스케줄 편집의 마스터 PK 필드를 콤보박스로 교체 ([f263a64](https://github.com/JH2305/AirDeck/commit/f263a64165b024860aa851e0fce1dc7c47e594b6))
* **crew:** 승무원 시간 집계가 전부 "-" 로 표시되던 문제 ([ac2eab5](https://github.com/JH2305/AirDeck/commit/ac2eab5781548dd332be7dd0c0813a7c9bc67ce1))
* **fleet-schedule:** 교관·심사관·학생 + 기장 편조를 부기장 미배정으로 오탐하지 않음 ([9a92a02](https://github.com/JH2305/AirDeck/commit/9a92a0256472b4a2242c60176864bd5e35d895d6))
* **ofp:** OFP 입력값은 확정 저장 시에만 저장 — PDF 작성마다 버전 누적 방지 ([1fa93e6](https://github.com/JH2305/AirDeck/commit/1fa93e69bd429d4389469a3b0c25e8e4c2dca37f))
* **pdf:** 줄바꿈 콜백 5종을 한글 인식 버전으로 통일 ([358eb44](https://github.com/JH2305/AirDeck/commit/358eb448f069c9b9b7346d53847b766c9d876149))
* **wb:** W&B 매니페스트 PDF를 그래프 포함 1장으로 출력 ([a75697e](https://github.com/JH2305/AirDeck/commit/a75697e3e74264014354e0323583b7f48216c045))
* 로그인 화면 테마·글자크기 고정 + dev 프록시 기본값을 dev BE 로 ([90e91be](https://github.com/JH2305/AirDeck/commit/90e91be66f87e2b7dd3dc9754a9ded318e600aa9))
* 자격 만료 판정의 "오늘" 이 UTC 기준이라 새벽에 하루 밀리던 문제 ([5cb5a1b](https://github.com/JH2305/AirDeck/commit/5cb5a1b559c775deb25daf773e17767c67fd9c0b))


### 성능 개선

* **crew-schedule:** 근무한도 조회를 화면에 표시되는 승무원으로 한정 ([9349dea](https://github.com/JH2305/AirDeck/commit/9349dea1ad6a80b68889150e9213e61c68ca4084))

## [0.9.2](https://github.com/JH2305/AirDeck/compare/v0.9.1...v0.9.2) (2026-08-10)


### 새 기능

* **deploy:** dev/ops 환경 분리 — /commit=dev · /release=ops 파이프라인 ([caf4016](https://github.com/JH2305/AirDeck/commit/caf4016669084f5071fa291f00b2ac471aeab226))

## [0.9.1](https://github.com/JH2305/AirDeck/compare/v0.9.0...v0.9.1) (2026-08-10)


### 새 기능

* 실적 조회 탭 신설 + 사용자 설정(테마·글자 크기) 실제 적용 ([3dbfdd8](https://github.com/JH2305/AirDeck/commit/3dbfdd82a94969bec78c1ff9a753b9e237177fef))


### 버그 수정

* **ui:** What's New 에 마크다운 별표가 그대로 노출되던 문제 ([9fcb015](https://github.com/JH2305/AirDeck/commit/9fcb01515bcb197d9c2a86ee68053d53d17971b6))

## [0.9.0](https://github.com/JH2305/AirDeck/compare/v0.1.10...v0.9.0) (2026-08-06)


* 베타 배포 버전을 0.9.0 으로 지정 ([4bfbb9c](https://github.com/JH2305/AirDeck/commit/4bfbb9c901894ec71008153e5ac7c59418db72d3))


### 새 기능

* **crew:** 승무원 스케줄 타임라인 드래그 편집 — 확정 대기·다중 선택 ([6527e2b](https://github.com/JH2305/AirDeck/commit/6527e2ba03dffe2bd2cc420b6498d83ec2b24c2a))
* **crew:** 자격유지 이륙 횟수·만료일 반영 + 이착륙 근거 이력 ([190cd01](https://github.com/JH2305/AirDeck/commit/190cd0168fe0820672b0fe40fd11ac0577d1cca7))
* **map:** NOTAM 공역을 시리즈별 색상·라벨로 구분 표시 ([89bf034](https://github.com/JH2305/AirDeck/commit/89bf0342f9db041f6234c10fc31bb8b68becebab))
* **schedule:** 운항관리사 허가 게이트 + 이착륙 수행자 기록 ([29693ef](https://github.com/JH2305/AirDeck/commit/29693ef63e425ef1542ebc799f4879c28d0e85f6))
* **schedule:** 일자별 승무원 자동배정 다이얼로그 + 연결편 후보 레일 ([b43db3d](https://github.com/JH2305/AirDeck/commit/b43db3d79d755bc74853e66d22a2ec617fc46e44))


### 버그 수정

* **auth:** 세션 만료 토스트가 보이지 않던 문제 ([7aabeda](https://github.com/JH2305/AirDeck/commit/7aabedaeddc7159e2caf14b4e5a5dd3f4983093a))
* **charter:** mutateAsync 미처리 예외로 인한 unhandled rejection 방지 ([f3d398c](https://github.com/JH2305/AirDeck/commit/f3d398c8be03923741e433e2e361ecf9a4d6282a))
* **crew:** 드롭 직후 스테이징 화살표가 그려지지 않던 문제 ([75ee553](https://github.com/JH2305/AirDeck/commit/75ee5537647fcdd0ddcd3624910028a8637a61e2))
* **crew:** 수동 좌석 지정 시 같은 편 중복 배정 경고 ([f98417a](https://github.com/JH2305/AirDeck/commit/f98417a1d4519e8ddc17c6a3c2a6d9ca65cd1117))
* **crew:** 타임라인 화살표를 기단 스케줄 UI 컨벤션에 맞춤 ([a3a35c7](https://github.com/JH2305/AirDeck/commit/a3a35c7383bb8f5f644ad035db40735c1592a6ed))
* **dashboard:** 그리드뷰 승무원을 신분이 아닌 임무 기준으로 표시 ([ee013e7](https://github.com/JH2305/AirDeck/commit/ee013e70ba0d48e3316ee83e7cb91c6397cbbd5b))
* **dashboard:** 노선 날씨 조회 실패 표시 + 중복 요청 제거 ([2ea46d5](https://github.com/JH2305/AirDeck/commit/2ea46d5269ac5cd7571ce00eb01ed5bdc429ea03))
* **e2e:** 하이드레이션 전 클릭으로 로그인이 실패하던 문제 ([2efea15](https://github.com/JH2305/AirDeck/commit/2efea150aed71ac8e73f36c43042bc2ed3742407))
* **i18n:** 번역 누락 해소 + 화면 간 용어 통일 ([638f4ce](https://github.com/JH2305/AirDeck/commit/638f4ce042f2f9f3648920a00bb7b1752cc50b04))
* **i18n:** 하드코딩 영문 문구 6곳 t() 번역 적용 ([ce11a1a](https://github.com/JH2305/AirDeck/commit/ce11a1a3ecba39402877f8154715dd84c5975bfd))
* **notam:** QCODE 해설 사전을 실측 전수 기준으로 교체 + 코드 표기 해설 ([4a8d274](https://github.com/JH2305/AirDeck/commit/4a8d2741bfd0c7f2a0053670891ded8fa8c99388))
* **ofp,crew:** 근무한도 초과 미표시·FPL 지시자 오기·기체 제원 폴백 수정 ([7500592](https://github.com/JH2305/AirDeck/commit/7500592c65d0f33dbf0d903d992246f03daa6d2c))
* **ofp:** 기체 제원을 BE 기체 마스터에서도 조회 ([ca6b38b](https://github.com/JH2305/AirDeck/commit/ca6b38b45b2c2d5898ad8ad80c81a25d471c4716))
* **pdf:** PDF blob 형식 검증 + 문서 뷰어 로딩 로직 공용 훅화 ([55b5861](https://github.com/JH2305/AirDeck/commit/55b5861c6b57ba22ff7873a0b086bd03d6163f11))
* **schedule:** 이착륙 수행자에 기장 기본값 채우기 ([2b0d371](https://github.com/JH2305/AirDeck/commit/2b0d37116fd9a3c3d291fe82cb887b962297eac4))
* **schedule:** 입력 이력에 출두·브리핑 시각 추가 ([17dd6c6](https://github.com/JH2305/AirDeck/commit/17dd6c669bbde2d5f1aee44fd1a018ed828ea6ff))
* **test:** reverse geocode 테스트가 실행 환경 .env 에 의존하던 문제 ([291f06f](https://github.com/JH2305/AirDeck/commit/291f06f569c4fe403002688b5ee55eff3ec94392))
* **test:** tz 테스트가 ICU 로케일 데이터 버전에 의존하던 문제 ([5c00195](https://github.com/JH2305/AirDeck/commit/5c0019572f0f501fbf9479a6fa405093a84a14b3))
* **ui:** DatePickerHybrid label-input 연결 누락(a11y) 수정 ([16dd86d](https://github.com/JH2305/AirDeck/commit/16dd86d13f8e82e1751d77d1293d4789c4344b27))
* **ui:** 실화면 점검에서 발견된 레이아웃·접근성 결함 정리 ([f374b34](https://github.com/JH2305/AirDeck/commit/f374b3459bf84e6e3dd06b3536da93877cdb8d93))

## [0.1.10](https://github.com/JH2305/AirDeck/compare/v0.1.9...v0.1.10) (2026-08-03)


### 새 기능

* **dashboard:** 운항 타임라인 블록에 호버 툴팁 + 이동 안내 ([7409ea0](https://github.com/JH2305/AirDeck/commit/7409ea0a4867abd67273cb9d0aab110f47dd30e3))
* **dashboard:** 허가 만료 알림 확대 — 운항·군 허가 추가, 알림 일수 설정 연동 ([b9349d9](https://github.com/JH2305/AirDeck/commit/b9349d9d1c6a53f75db734519a87dfcbef585036))
* **resource:** 이착륙장 허가 통합 목록 화면 + 허가서 문서 경로 입력 ([72bf0c8](https://github.com/JH2305/AirDeck/commit/72bf0c826eb3ab2b422ba30c8c3f4c7ca707a276))
* **schedule:** 취소 사유 상시 노출 + ATD/ATA·엔진 시각 입력 이력 조회 ([0c0abc7](https://github.com/JH2305/AirDeck/commit/0c0abc7e1146779fb45822ebd6e5943830b3b45d))
* 기단·장외 문서 5종 신설 — generic 공용 패널·첨부 섹션 공용화 ([b3ccdff](https://github.com/JH2305/AirDeck/commit/b3ccdff12b288c54ee0b0c67e08c4bea0d2dfe05))
* 연결편 브리핑 1건화 + NOTAM 경로 저촉 연동 — 지도 표시·커넥터 기준 정리 ([1bcc290](https://github.com/JH2305/AirDeck/commit/1bcc2901ad49fb8a0908e244f7678f8026b9e4cf))


### 버그 수정

* **api:** 403 응답을 코드 대신 권한 안내 문구로 표시 ([81cd406](https://github.com/JH2305/AirDeck/commit/81cd406354a2855bcc1714956891532c74042105))
* **fpl:** ATS 전문 정확도 교정 — UTC 시각·재이륙 시각·Item 19 지시자 ([dfd1328](https://github.com/JH2305/AirDeck/commit/dfd1328f2a5f6503e2fc883588bd4bdd50f71d67))
* **map:** 노선 날씨에서 바람 오버레이가 시작되지 않던 문제 ([ebccc13](https://github.com/JH2305/AirDeck/commit/ebccc13996de2c9b52b959cfae924a3bf36bb9dd))
* **schedule:** 연결편 승무원 배정 — 전 구간 자동배정·중복 배정 가드 ([50a7abc](https://github.com/JH2305/AirDeck/commit/50a7abcd64772cc3164a127dff6ba00362aa4d73))

## [0.1.9](https://github.com/JH2305/AirDeck/compare/v0.1.8...v0.1.9) (2026-07-30)


### 새 기능

* NOTAM 화면 3분할 개편 — 지도 신설·공역 하이라이트 양방향 연동·필터 상시화 ([8fcb28a](https://github.com/JH2305/AirDeck/commit/8fcb28acd0ae2c8a48bb94c3e9b3b707c826db8c))

## [0.1.8](https://github.com/JH2305/AirDeck/compare/v0.1.7...v0.1.8) (2026-07-29)


### 새 기능

* NOTAM 겹친 원 병합 팝업 + 저고도 점선 구분 + 목록 소스 통일 + 팝업 X 개선 ([6f6fd5e](https://github.com/JH2305/AirDeck/commit/6f6fd5e68455dc00af85a30bbc847c9fb4352013))
* NOTAM 유효(active)분만 표시 — 운항일 etd~eta 구간 필터 ([b64089d](https://github.com/JH2305/AirDeck/commit/b64089d0834632cd37abe549198a0362b5bb41e7))
* NOTAM 전용 조회 화면 신설 + 표시 결함 일괄 수정 ([f9ae0c1](https://github.com/JH2305/AirDeck/commit/f9ae0c1c016791a60104c1f92fb7e2fb87c9d159))
* 공역 NOTAM 팝업에 실제 본문(E라인)·고도대·유효기간 표시 ([0bc4f19](https://github.com/JH2305/AirDeck/commit/0bc4f19b0712b0ce5251095b9a9ad83fd91136c3))
* 노선 미리보기 날씨 소스 BE 이관 + METAR/TAF·NOTAM 병기 + 공역 NOTAM 오버레이 ([8690fcb](https://github.com/JH2305/AirDeck/commit/8690fcbeb9a0ea76f36ef7e6ca879a6e4ec6d71a))
* 승객 이메일 선택항목화 + 장기전세 명단 양식 + 구간 통합 발송 ([5e39354](https://github.com/JH2305/AirDeck/commit/5e39354a41a3a427ffa549765e27cfbb786b93cd))
* 승무원 배정 개편 — 연결편 일괄 적용·자동배정·후보 추천 패널 ([cc141d3](https://github.com/JH2305/AirDeck/commit/cc141d368db7010d9d3b8e6fcccdcbff7e1d400c))
* 연결편 확정 시 사전 검증·상태 확정 연동 + 콜사인 자동 기입 ([92962b6](https://github.com/JH2305/AirDeck/commit/92962b6b45536eed42ded56bd28f887112e43a24))


### 버그 수정

* NOTAM 공역 원이 맵·항로를 가리는 불투명 blob 해소 ([197b12a](https://github.com/JH2305/AirDeck/commit/197b12a1024cfa57a2ced8d5715176a94c3792ab))
* NOTAM 중복 제거 — 취소(NOTAMC)·교체된 원본 걸러 in-force 만 표시 ([415a0cd](https://github.com/JH2305/AirDeck/commit/415a0cd976dceee37e6c677fc2866840bf90f3be))

## [0.1.7](https://github.com/JH2305/AirDeck/compare/v0.1.6...v0.1.7) (2026-07-13)


### 새 기능

* FPL ATS 전문 ICAO Doc 4444 준수 (한글 깨짐 제거 + Item 18 표준화) ([06cfe02](https://github.com/JH2305/AirDeck/commit/06cfe02e1a5d3339537b262b1747e5bb3f34f49f))
* OFP PDF 미리보기 링크 모델 배선 + 생성/저장본 분리 + 단독편 자동생성 ([38180a4](https://github.com/JH2305/AirDeck/commit/38180a46d09e96951b8abc293bde91ac2245ea13))
* OFP 저장본 버전 이력 Popover + PDF 작성 다이얼로그 UI 정리 ([ec4be62](https://github.com/JH2305/AirDeck/commit/ec4be62a614e3d5db741d3b88d892b697b7f9499))
* 승무원 복사 버튼 → 신규 등록 폼에 역할·자격 자동 입력 ([ffd270d](https://github.com/JH2305/AirDeck/commit/ffd270dd594776b8e3b1400989931a2813af6f23))
* 승무원 타임라인 휴식시간 누진창 반영 + 블록 시간 표시 ([c0a60f4](https://github.com/JH2305/AirDeck/commit/c0a60f4eeafccd6ddfdb58594b1964d899d79d5c))


### 버그 수정

* 기체 상세 패널 신규 등록 크래시(React Compiler) 수정 + 필드 라벨 한영 변환 ([96a6056](https://github.com/JH2305/AirDeck/commit/96a6056cbb4bd546843c764133da3438cee5e0e1))
* 승무원 결손 배지 판정을 role→mission(좌석) 기준으로 변경 ([fa98d88](https://github.com/JH2305/AirDeck/commit/fa98d88d9f1f374919d1903643756ddbf00cbd91))

## [0.1.6](https://github.com/JH2305/AirDeck/compare/v0.1.5...v0.1.6) (2026-07-07)


### 새 기능

* FPL ATS 전문 양식 + 연결편(trip) 확정·해제·시각화 + 스케줄 비행규칙 ([25414fe](https://github.com/JH2305/AirDeck/commit/25414fe0e4770f89b3d335258ef72a928e4e20d8))
* OFP PDF 서버 렌더 배선 (미리보기·확정·반려) + sync-api ([65b069e](https://github.com/JH2305/AirDeck/commit/65b069e2ee7f7228079286f6095a244aaa701061))
* OFP 전용 탭 분리 + 비행규칙 basic 탭 동기화 + 모바일 테마 토글 ([c9f60b9](https://github.com/JH2305/AirDeck/commit/c9f60b95d66e433832d60445041a2b42a2da290e))

## [0.1.5](https://github.com/JH2305/AirDeck/compare/v0.1.4...v0.1.5) (2026-07-06)


### 새 기능

* fleet·crew 타임라인에 연결편(연속 운항) 커넥터 시각화 ([3c9f748](https://github.com/JH2305/AirDeck/commit/3c9f74892221d0fdade476345ef3f69cf95e8753))
* sync-api 후속 BE 신규 능력 UI 반영 (자격유지·OFP·일괄삭제/확정·연결편) ([3989686](https://github.com/JH2305/AirDeck/commit/39896867520887c63190b987398a462003fe4431))
* 대시보드 우측 패널 뷰 전환 + 그날 노선 날씨 보드(지도 드릴다운) ([d218506](https://github.com/JH2305/AirDeck/commit/d2185065572c0aee29793025ac2d84537c769d5e))
* 확인 다이얼로그 Enter=확인·Esc=취소 단축키 + 키보드 힌트 표시 ([cd5aa2a](https://github.com/JH2305/AirDeck/commit/cd5aa2a61f8af347c4ebce9824154154c78b7c37))


### 버그 수정

* FE 컨테이너 hang 자동복구(HEALTHCHECK+health-on-failure) + 미처리 예외 로깅 ([8580381](https://github.com/JH2305/AirDeck/commit/85803810c833270dd074b1ac51e086047c4d4684))
* instrumentation-node isolatedModules 빌드 오류 복구 — export {} 추가 ([1d36e4c](https://github.com/JH2305/AirDeck/commit/1d36e4c629bc67e1278de06d68746bf4c0e0bf9d))
* What's New 다이얼로그 자동 오픈 제거 — 헤더 버전 클릭 시에만 표시 ([9268d4f](https://github.com/JH2305/AirDeck/commit/9268d4f776b7e5db322c6d77e8a398f9165d7a24))
* What's New 중복 버전 key 경고 — version+idx 로 유니크화 ([7ce3b5a](https://github.com/JH2305/AirDeck/commit/7ce3b5a0f12dca6babccf87ce0b427d0a18460b8))
* 노선 날씨 보드 모바일 겹침 해소 + 대시보드 스크롤바 가장자리 정렬 ([9cd1897](https://github.com/JH2305/AirDeck/commit/9cd18972f78ef2c6d9375ab0015d1bd644b8426e))
* 대시보드 근무시간 한도 KPI fan-out 제거(승무원별 duty-limits N콜) ([435268d](https://github.com/JH2305/AirDeck/commit/435268d50ce98fd42645d4603682f546d5484989))
* 스케줄 상세 문서상태 칩 행 한 줄화 + 헤더 전체 폭 배치 ([2baee74](https://github.com/JH2305/AirDeck/commit/2baee7431813f285d0d35d7ad767527b2991d5ec))


### 성능 개선

* 네트워크 폴링·자동 무효화 위생 — 스테디 트래픽 완화 ([2b11304](https://github.com/JH2305/AirDeck/commit/2b11304dc3afa205ca4125687eeb8d73beb9879b))
* 저사양 PC 대응 P0 최적화 — 코드분할·타임라인 tick 격리·마스터 캐시 ([680aee4](https://github.com/JH2305/AirDeck/commit/680aee47d2d8d7a9d22f032674221b837065cf9d))
* 저사양 PC 대응 P1 코드분할 — 지도·차트·PDF 지연 로딩 ([7f7d390](https://github.com/JH2305/AirDeck/commit/7f7d390807fed4f91d683c40c0beb1b3e678ca12))

## [0.1.4](https://github.com/JH2305/AirDeck/compare/v0.1.3...v0.1.4) (2026-06-30)


### 새 기능

* 세부페이지 모바일 반응형 적용 + 운항일지 교대조·편조 행편집기 ([22338e1](https://github.com/JH2305/AirDeck/commit/22338e1e25db5e57cd18fbaf29205fb8eac97000))
* 헬기장 Type A/B 정비·승무원 휴식 단일화·예약 콤보박스 searchable화 ([2f5d9b2](https://github.com/JH2305/AirDeck/commit/2f5d9b202ce2e69215a285ec82b3281121965cfb))

## [0.1.3](https://github.com/JH2305/AirDeck/compare/v0.1.2...v0.1.3) (2026-06-30)


### 새 기능

* What's New 모든 버전에 릴리스 시각 표기(빌드 시 GitHub Releases published_at 맵 생성) ([f74d1f9](https://github.com/JH2305/AirDeck/commit/f74d1f918464dd82ebd2561aba771f6acfcc7f0f))

## [0.1.2](https://github.com/JH2305/AirDeck/compare/v0.1.1...v0.1.2) (2026-06-30)


### 새 기능

* 문서 관리 페이지 datagrid·카드뷰·페이지네이션·PDF 미리보기 재구성 ([68c78c3](https://github.com/JH2305/AirDeck/commit/68c78c3927fba5ab3af60b46b09eef1544e4fa83))
* 세션 강제 로그아웃 + 문서 휴지통 BE 연동(gen:api) ([097bc32](https://github.com/JH2305/AirDeck/commit/097bc3257d009446e51281fc9bfeded405f1078c))


### 버그 수정

* .dockerignore 가 CHANGELOG.md 제외해 배포 빌드 실패하던 문제 수정 ([6300664](https://github.com/JH2305/AirDeck/commit/63006646328a03dfa5c5cc158ecd4fbb1195c7a1))

## [0.1.1](https://github.com/JH2305/AirDeck/compare/v0.1.0...v0.1.1) (2026-06-30)


### 새 기능

* What's New 최신 항목에 배포 시각 표시(날짜+시각) ([28a1784](https://github.com/JH2305/AirDeck/commit/28a1784d4e5cc4663736e5fa0ca403208e2cb965))

## [0.1.0](https://github.com/JH2305/AirDeck/compare/v0.1.0...v0.1.0) (2026-06-30)


* 알파 버전 정책 — feat/fix 모두 patch(0.1.x), 첫 릴리스 0.1.0 고정 ([43a8c80](https://github.com/JH2305/AirDeck/commit/43a8c80955ab6c3032c89aa90d424fbc84217a85))


### 새 기능

* LNB 페이지 전환 시 즉시 로딩 스켈레톤(loading.tsx) 추가 ([0c4ad6c](https://github.com/JH2305/AirDeck/commit/0c4ad6cebc571ccd089e570bcb45eddcd156d1d8))
* 인앱 앱 버전 표시 + What's New 다이얼로그 ([c77d433](https://github.com/JH2305/AirDeck/commit/c77d43366e32e6609e2ac6cdc6e3009a2f8dcc62))


### 버그 수정

* release-please 를 config 파일 기반(manifest) 모드로 전환 ([4652a1c](https://github.com/JH2305/AirDeck/commit/4652a1c4947ec3ff3f696175f38a7f638c9f2415))
* 배포 이미지에 CHANGELOG.md 포함(What's New 비어보임 수정) ([2f97e1e](https://github.com/JH2305/AirDeck/commit/2f97e1eb46fb26580f31d6e527d946681af3b79e))
* 운항 미확정 툴팁을 상태 배지 빨간 표식에만 노출 ([39f26ad](https://github.com/JH2305/AirDeck/commit/39f26ada197231a1b500ec0b30c4d4567e11add7))

## [0.1.0](https://github.com/JH2305/AirDeck) (2026-06-30)

### 새 기능

* 초기 릴리스 기준점. 이후 변경 이력은 release-please 가 자동 기록합니다.
