# docs/ 인덱스

| 문서 | 무엇을 담는가 | 언제 보나 |
|---|---|---|
| [1-domain-definition.md](./1-domain-definition.md) | 도메인 엔티티/상태/비즈니스 규칙 (B-001~022) | 신규 기능 설계, 상태 전환 로직, 도메인 용어 |
| [2-prd.md](./2-prd.md) | 제품 요구사항·기술 스택·권한 매핑·우선순위(P0~P2) | 기능 우선순위 판단, 초기 설계 의도 확인 |
| [4-project-structure.md](./4-project-structure.md) | 디렉토리/네이밍/테스트/환경변수/Status 배지 | 새 파일 생성, 컨벤션 확인, 테스트 작성 |
| [5-user-scenario.md](./5-user-scenario.md) | 모듈별 사용자 시나리오(US-XXX) + 비즈니스 규칙 매핑 | 테스트 케이스 작성, 기능 동작 명세 확인 |
| [6-erd.md](./6-erd.md) | DB 스키마 (BE 진실 원천) | 엔티티 필드·관계·PK/FK·CASCADE 정책 |
| [7-execution-plan.md](./7-execution-plan.md) | Phase 0~7 진행 상황, BE 연동 체크리스트 | 무엇이 미구현인지, BE 의존 점검 |
| [9-style-guide.md](./9-style-guide.md) | OKLCH 색상·컴포넌트 패턴·§7 구조화 입력 규칙·§7 PdfPreviewDialog·§7 아이콘 버튼 접근성·§7 배지 색 시맨틱·§8 서브내비게이션 스크롤 페이드·§11 뷰포트 vs 컨테이너 쿼리 | UI 작업 (특히 §7 폼 필드 컴포넌트 선택, 신규 문서 PDF 생성·업로드 구현, 반응형 레이아웃 선택) |
| [i18n-glossary.md](./i18n-glossary.md) | 80여 용어 한영 번역 기준 (PAX·승객, 필터 All·전체, 로딩 메시지, 상태 배지 enum vs 라벨, 문서 약자) + 말줄임표 표기 규정(ASCII `...`) | 다국어 UI 작업 (문자열 번역, 용어 일관성 유지, 새 용어 추가 시) |
| [10-domain-relations.md](./10-domain-relations.md) | FE 폼 작성용 도메인 관계·상태 전환 요약 | 상세 폼 구현, PM 관점 체크포인트 |
| [12-fpl-icao-doc4444.md](./12-fpl-icao-doc4444.md) | FPL ICAO Doc 4444 매핑·JSON Schema·ATS 전문(telegram) 조립(§8) | FPL 관련 작업 (항공 표준 매핑, ATS 전문 양식 필요 시) |
| [13-cloud-ops-runbook.md](./13-cloud-ops-runbook.md) | 배포/인프라 장애 진단·복구 (dev/ops 2환경, 아키텍처, 박스 접속 `aws_airdeck`, 이슈 7종 카탈로그, 진단 명령) | 사이트 다운·502 에러·배포 실패 시, EC2 박스에 붙어야 할 때 (팀 3인용 실행 매뉴얼) |
| [14-performance-optimization.md](./14-performance-optimization.md) | 저사양 PC 성능 개선안 카탈로그 (번들·런타임렌더·네트워크·상세/PDF·SSR/CSR 5축 + P0~P2 로드맵) — **§3 에 A~R 18개 항목별 이행 상태 표기**(완료 10·조치중 1·미착수 7) | 성능 작업 착수, "이건 이미 고쳤나?" 확인, 무거운 페이지 원인 추적, 리팩토링 우선순위 판단 |
| [15-test-plan.md](./15-test-plan.md) | 테스트 자산 현황(Jest 178파일 / E2E 7스펙 인벤토리·공백 진단)·레벨 정의·E2E 시나리오 P0~P2·CI 테스트 게이트 실상(`test.yml` → `deploy.yml` `workflow_run` 체이닝)·3인 팀 운영 원칙·단계별 진행 상태 | 테스트 작성 우선순위 판단, CI 게이트 구조 확인·확장 시, 신규 E2E 스펙 착수 시 |
| [16-refactoring.md](./16-refactoring.md) | 구조 진단 기반 개선 실행 지시 (P0 CI 게이트·회귀 테스트·문서 정비·i18n 상수화) + **코드 분할 재작업 금지 기록**(§7) + 파일 소유권 맵·작업 규칙 | 리팩토링 착수 시, 성능/번들 작업 착수 전(§7 확인), 여러 세션이 동시에 코드 수정할 때 충돌 회피 |
| [aip-weather-be-issues.md](./aip-weather-be-issues.md) | BE 협의 요청 (Open-Meteo 돌풍 모델 혼합·일일 한도 소진·헬리포트 좌표 오등록·KMA_METAR 장애) | 기상 API 통합 이슈 추적, 기상값 정확성 검증, 폴백 전략 협의 |

## description/ — 인프라·배포 상세 (HTML)

브라우저로 여는 시각 문서. 장애 대응의 1차 진입점은 위 `13-cloud-ops-runbook.md` 이고, 아래는 배경·구조 설명이다.

| 문서 | 무엇을 담는가 | 언제 보나 |
|---|---|---|
| [dev-ops-split.html](./description/dev-ops-split.html) | dev/ops 환경 분리 — 구축 결과·핵심 함정 6종·재사용 절차 | 새 환경(또는 새 서브시스템) 구축, 분리 배경 확인 |
| [deploy-route.html](./description/deploy-route.html) | 배포 경로 전체 — `/commit`→dev, `/release`→ops 파이프라인 단계별 상세 | 배포가 어디서 멈췄는지 추적, 워크플로 수정 전 |
| [cloudflare-edge.html](./description/cloudflare-edge.html) | 엣지·DNS 정본 — A레코드 표, SSL 모드, Cloudflare 에러 코드 | DNS 추가·변경, 5xx/52x 에러 원인 판별 |
| [airdeck-overview.html](./description/airdeck-overview.html) | 제품 전반 개요 | 온보딩, 외부 설명 |

## archive/

`archive/` 안의 파일은 historical 참조용 (재생산 가능한 산출물·구버전). **active 개발 시 참조 금지.**

## 명명 규칙

번호 prefix 는 등록 순서일 뿐 의미 있는 카테고리 분류 아님 (11 누락 — archive 또는 미배정).
