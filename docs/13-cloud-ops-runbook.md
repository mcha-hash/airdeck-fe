# AirDeck FE — 클라우드·인프라 트러블슈팅 런북

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.2.0      |
| 작성일      | 2026-07-01 |
| 최종 수정일 | 2026-08-11 |
| 작성자      | junghoon   |

### 참조 문서

- [배포 아키텍처](../deploy/README.md) — 1회 설정 절차(systemd 서비스, runner 설치)
- [dev 배포 워크플로](../.github/workflows/deploy.yml) — main push → **dev** 파이프라인
- [ops 승격 워크플로](../.github/workflows/release-please.yml) — 릴리스 머지 → **ops** 승격(`deploy-ops` 잡)
- [dev/ops 분리 절차서](./description/dev-ops-split.html) — 환경 분리 배경·함정·구축 절차

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용                                 |
| ----- | ---------- | -------- | ----------------------------------------- |
| 1.0.0 | 2026-07-01 | junghoon | 최초 작성 — 배포/인프라 알려진 이슈 7종 |
| 1.1.0 | 2026-08-10 | junghoon | dev/ops 2환경 분리 반영 — 박스 2대, 러너 레이블 분기, `/commit`=dev·`/release`=ops, API base origin 폴백 |
| 1.2.0 | 2026-08-11 | junghoon | 박스 접속 절차 문서화 — `aws_airdeck` 원클릭 SSH(§2.3), §1.4·[I-6] 정합 |

---

## 개요

이 문서는 AirDeck FE 배포/인프라 장애 발생 시 **팀(3인)이 빠르게 진단·복구할 수 있도록** 정리한 운영 가이드입니다. 재발 시 이 문서만 보면 대응 가능하도록 설계했습니다.

> **⚠️ 진단 전 반드시 먼저 확인: 어느 환경인가?**
> 2026-08-10 부터 **dev·ops 두 박스**가 동시에 존재합니다. 아래 모든 진단·복구 명령은 **접속한 박스에만** 적용됩니다.
> 장애 신고를 받으면 **URL 부터** 확인해 어느 환경인지 특정하고 그 박스로 접속하세요 (§1.4).
> 두 박스는 구성이 동일해 명령은 같지만, **엉뚱한 박스를 고치면 증상이 그대로입니다.**

---

## 1. 아키텍처 한눈에

### 1.1 요청 경로

**dev·ops 가 동일한 구조**입니다. 도메인과 박스만 다릅니다.

```
Browser (인터넷)
  ↓
Cloudflare (proxied/orange, SSL 모드 Full)
  ↓
nginx :443 (self-signed cert, server_name _)
  ├─ /keycloak       → 127.0.0.1:9099  (Keycloak 서버)
  ├─ /api, /swagger  → 127.0.0.1:8093  (Backend API, HTTPS)
  └─ / (그 외 전부) → 127.0.0.1:3000   (FE)
```

FE·API 가 **같은 출처**라 CORS 가 없고, FE 는 접속한 origin 을 그대로 API base 로 씁니다(§1.5).
그래서 위 그림 한 장이 두 환경 모두를 설명합니다.

### 1.2 FE 구성

| 항목 | 설명 |
| --- | --- |
| **컨테이너 런타임** | Podman 5.7 (rootless) |
| **이미지 저장소** | GHCR `ghcr.io/jh2305/airdeck` — **태그가 곧 환경** (`:dev`=dev, `:latest`=ops, `:<SHA>`=불변 참조) |
| **컨테이너 이름** | `airdeck-fe` (양 환경 동일) |
| **서비스 관리** | systemd user 서비스 `airdeck-fe.service` |
| **바인딩** | `--network host`, loopback 127.0.0.1:3000 (외부 비노출) |
| **자동 재시작** | `Restart=always` (배포 실패/취소 시에도 자동 복구) |
| **부팅 자동 기동** | `loginctl enable-linger kim.jungh` (linger 활성) |
| **배포 계정** | `kim.jungh` (양 환경 동일) |

> **박스별로 유일하게 다른 것은 systemd 유닛의 `ExecStart` 이미지 태그**입니다.
> dev 박스 = `ghcr.io/jh2305/airdeck:dev` · ops 박스 = `ghcr.io/jh2305/airdeck:latest`.
> 박스를 복제해 만들었다면 이 한 줄을 반드시 확인하세요 — 안 바꾸면 dev 가 ops 이미지를 띄웁니다.

### 1.3 배포 파이프라인

**커맨드 2개가 환경 2개에 1:1 대응**합니다. 운영 반영 경로는 `/release` 하나뿐입니다.

```
/commit  (main push)                                          ← 매번, 자동
  ├─ Test (jest 게이트)
  └─ deploy.yml
     ├─ build  (GitHub 호스티드) → GHCR push :dev + :<SHA>
     └─ deploy (runs-on [self-hosted, dev])
        └─ podman pull :dev → systemctl --user restart → curl 127.0.0.1:3000 검증

/release (릴리스 PR 머지)                                      ← 한 번씩, 확인 후
  └─ release-please.yml
     ├─ release-please  → vX.Y.Z 태그 + GitHub Release 발행
     └─ deploy-ops (runs-on [self-hosted, ops], release_created 일 때만)
        └─ :<SHA> 이미지 대기(최대 15분 폴링) → :latest 재태깅 + GHCR push → restart → curl 검증
```

> `release-please.yml` 자체는 **모든 main push 에서 실행**됩니다(릴리스 PR 생성·갱신). Actions 목록에
> 매 커밋 release-please 가 보이는 것은 정상이며, ops 로 나가는 것은 `deploy-ops` 잡뿐입니다
> (`release_created == 'true'` 일 때만 실행, 그 외에는 **skipped**).

**재빌드가 아니라 재태깅**입니다. 같은 빌드 산출물이 `:dev`(dev)와 `:latest`(ops)에 걸리므로
dev·ops 는 **동일 아티팩트**를 공유합니다. 검증이 선행되는 것은 앞선 기능 커밋들이고,
릴리스 머지 커밋이 더하는 것은 버전 숫자(`package.json`·`CHANGELOG`·manifest)뿐입니다.

> **ops 배포가 왜 별도 워크플로가 아닌가:** GitHub 은 재귀 트리거 방지를 위해 `GITHUB_TOKEN` 으로 만든
> 태그·릴리스에 대해 `push: tags` / `release: published` 워크플로를 **발화시키지 않습니다**. 그래서
> `deploy-ops` 를 `release-please.yml` **안의 잡**으로 둡니다. 별도 워크플로로 분리하면 영원히 안 돕니다.

### 1.4 인프라 위치 — 박스 2대

| 항목 | **ops (운영)** | **dev (개발)** |
| --- | --- | --- |
| **공개 URL** | `airdeck.across-system.kr` | `dev-airdeck.across-system.kr` |
| **인스턴스 호스트명** | `ip-172-31-50-207` | `ip-172-31-58-240` |
| **공인 IP (origin)** | `52.78.171.71` | `43.201.187.104` |
| **러너 이름 / 레이블** | `ip-172-31-50-207` / **`ops`** | `airdeck-dev` / **`dev`** |
| **이미지 태그** | `:latest` | `:dev` |
| **배포 트리거** | `/release` | `/commit` |
| **리전** | AWS (ap-northeast-2) | AWS (ap-northeast-2) |
| **SSH 접근** | 인바운드 22 **상시 차단** (러너는 아웃바운드) | 동일 |
| **인스턴스 Name 태그** | `kal_instance` | `kal_instance_dev` |
| **로컬 접근 방법** | `aws_airdeck` (§2.3, 권장) · 또는 AWS 콘솔 **Instance Connect**/**Session Manager** | `aws_airdeck -Target dev` · 이하 동일 |

> **러너 레이블은 필수입니다.** self-hosted 러너는 **모두** `self-hosted` 레이블을 자동으로 갖기 때문에,
> 레이블 없이 `runs-on: self-hosted` 로 두면 두 박스 중 **아무 곳이나** 잡힙니다. 러너를 새로 등록하거나
> 재등록할 때 `--labels dev` / `--labels ops` 를 빠뜨리면 배포가 엉뚱한 환경으로 갑니다.
>
> 어느 러너가 실제로 배포했는지는 이렇게 확인합니다:
> ```bash
> gh api repos/JH2305/AirDeck/actions/runs/<run-id>/jobs --jq '.jobs[] | "\(.name) runner=\(.runner_name)"'
> ```

### 1.5 API base 결정 — 번들에 도메인이 없다

FE 는 `NEXT_PUBLIC_API_BASE_URL` 이 **설정돼 있지 않으면 `window.location.origin` 을 API base 로 씁니다**
(`src/lib/api/base-url.ts` 의 `getBaseUrl()`). 배포 이미지는 이 값을 **빌드타임에 주입하지 않습니다.**

| 왜 이렇게 하는가 | 결과 |
| --- | --- |
| 도메인이 번들에 인라인되면 환경마다 **별도 빌드**가 필요 → dev·ops 가 다른 아티팩트 | origin 폴백으로 **단일 이미지**가 양쪽에서 동작 → 재태깅 승격 성립 |
| 도메인 변경 시 전체 재빌드·재배포 | **A레코드만 교체**하면 됨 (재빌드 불필요) |

**전제:** FE·BE 가 nginx 뒤 **같은 출처**여야 합니다. BE 를 별도 도메인으로 분리하면 이 전제가 깨지므로
그때는 `NEXT_PUBLIC_API_BASE_URL` 주입을 되살려야 합니다.

**진단 팁:** "dev 인데 운영 데이터가 보인다" 는 신고를 받으면, 브라우저 개발자도구 Network 탭에서
API 요청 호스트를 확인하세요. 접속한 도메인과 **다른** 호스트로 나가고 있다면 origin 폴백이 아니라
어딘가에 도메인이 박힌 구버전 이미지가 떠 있는 것입니다.

---

## 2. 장애 분류 및 빠른 진단

### 2.1 Cloudflare 에러로 위치 특정

| 에러 코드 | 의미 | 원인 위치 | 다음 단계 |
| --- | --- | --- | --- |
| **502 Bad Gateway** | CF→nginx 성공, nginx→Node 실패 | **컨테이너/서비스 문제** (가장 흔함) | [2.2] 컨테이너 상태 확인 |
| **522 Connection timeout** | CF가 origin TCP 연결 실패 | SG/방화벽 또는 nginx 다운 | nginx 상태 + 보안그룹 규칙 확인 |
| **526 Invalid SSL Certificate** | self-signed 인증서 거부 (CF **Full strict** 모드) | nginx 인증서 문제 | CF SSL 모드 확인, nginx cert 재검사 |

### 2.2 빠른 진단 순서 (박스 접근 후)

**0단계 — 어느 박스인지 특정:** 신고된 URL 로 환경을 가릅니다.

| URL | 환경 | 접속할 인스턴스 |
| --- | --- | --- |
| `airdeck.across-system.kr` | **ops** | `ip-172-31-50-207` (`52.78.171.71`) |
| `dev-airdeck.across-system.kr` | **dev** | `ip-172-31-58-240` (`43.201.187.104`) |

**EC2 접근:** 로컬 PowerShell 에서 한 줄이면 끝납니다 — 상세는 **§2.3**.

```powershell
aws_airdeck              # ops 박스로 접속
aws_airdeck -Target dev  # dev 박스로 접속
```

콘솔 경로(Instance Connect / Session Manager)는 [I-6] 표 참조.

**진단 전 자기 확인 — 지금 어느 박스에 있나:**

```bash
hostname                                                    # ip-172-31-50-207(ops) / ip-172-31-58-240(dev)
grep -o 'ghcr.io/jh2305/airdeck:[a-z0-9]*' ~/.config/systemd/user/airdeck-fe.service
#   :latest → ops 박스 · :dev → dev 박스
```

**진단 체크리스트:**

```bash
# 1단계: 컨테이너 존재 확인
podman ps -a --filter name=airdeck-fe
# 출력: "airdeck-fe Up ..." (떠있음) 또는 비어있음 (증발) 또는 "Exited" (크래시)

# 2단계: 서비스 상태 확인
systemctl --user status airdeck-fe.service
# 출력: "active (running)" 또는 "failed", "inactive"

# 3단계: FE 직접 응답 테스트
curl -m5 -v http://127.0.0.1:3000/
# 출력: 200 OK (정상) 또는 Connection refused (컨테이너 미실행)

# 4단계: 컨테이너 로그 확인
podman logs --tail 80 airdeck-fe
# 런타임 에러, port 충돌, 메모리 부족 등 진단

# 5단계: nginx 상태 확인
sudo nginx -T                # 설정 파일 검증
sudo systemctl status nginx
sudo tail -30 /var/log/nginx/error.log  # 최근 에러

# 6단계: 시스템 자원 확인
free -h                      # 메모리
df -h                        # 디스크
dmesg -T | grep -i oom       # OOM 킬러 활동 기록
```

### 2.3 박스 접속 — `aws_airdeck` 원클릭 SSH (권장)

박스 접속을 막는 두 가지가 있습니다. **인바운드 22번은 상시 차단**이고([I-6]), 개발자 PC 공인 IP 는 **DHCP 라 수시로 바뀝니다.**
`aws_airdeck` 는 이 둘을 한 번에 처리합니다 — **지금 내 공인 IP 를 보안그룹 22번에 갱신한 뒤 그대로 SSH 접속**.

**입력 → 스크립트가 받는 값**

| 입력 | 스크립트가 받는 값 |
| --- | --- |
| `aws_airdeck` | `Id=kim.jungh`, `Target=ops` |
| `aws_airdeck -Target dev` | `Id=kim.jungh`, `Target=dev` |
| `aws_airdeck -Target dev -NoConnect` | `Target=dev`, `NoConnect=True` — **IP 만 갱신하고 접속은 안 함** |

함수가 `-Id kim.jungh -Folder C:\Work\AWS_AIRDECK` 를 채워 넣고 **나머지 인자는 스크립트로 그대로 전달**합니다.
그래서 위처럼 `-Target` 만 얹으면 되고, 아래 "기타 옵션" 도 똑같이 얹어 쓸 수 있습니다.

**실체 — 리포 밖에 있습니다 (커밋 금지)**

| 항목 | 경로 / 값 |
| --- | --- |
| PowerShell 함수 | `$PROFILE` (현 환경: `C:\Users\<user>\OneDrive\문서\WindowsPowerShell\Microsoft.PowerShell_profile.ps1`) |
| 실행 스크립트 | `C:\Work\AWS_AIRDECK\DHCPSSHConnect.ps1` |
| 더블클릭 런처 | `C:\Work\AWS_AIRDECK\DHCPSSHConnect.bat` — 인자 없이 실행하면 Id·폴더·타깃을 순서대로 물어봄 |
| SSH 키 | `C:\Work\AWS_AIRDECK\kalInstanceKey.pem` |
| AWS CLI 프로파일 | `airdeck` (`~/.aws/config`, region `ap-northeast-2`) |
| 대상 보안그룹 | `sg-0537f931ad27b1fc3` 의 22번 규칙 |

**동작 순서**

1. `aws.exe` 탐색 — PATH → 기본 설치 경로 순. **없으면 AWSCLIV2.msi 를 받아 자동 설치**합니다.
2. `Name` 태그로 대상 인스턴스의 공인 IP 를 조회 (`-Target ops` → `kal_instance` · `dev` → `kal_instance_dev`)
   - **IP 를 하드코딩하지 않습니다.** 인스턴스를 재시작해 공인 IP 가 바뀌어도 스크립트를 고칠 필요가 없습니다.
3. `checkip.amazonaws.com` 으로 내 공인 IP 를 확인 → `<내IP>/32`
4. SG 22번에 `Description=<Id>` 로 규칙 추가 + **같은 `Id` 로 등록돼 있던 옛 IP 규칙 제거** (규칙 누적 방지)
5. `ssh -i kalInstanceKey.pem kim.jungh@<조회된 IP>` 접속. `-NoConnect` 면 접속하지 않고 명령만 출력합니다.

> **붙는 계정이 곧 배포 계정입니다.** `ubuntu` 가 아니라 **`kim.jungh` 로 바로** 들어가므로 [I-6] 의
> `sudo -iu kim.jungh` 단계가 필요 없습니다. 로그인 셸이라 `XDG_RUNTIME_DIR` 도 보통 잡혀 있어
> `podman ps` · `systemctl --user status airdeck-fe.service` 가 즉시 동작합니다.
> "Failed to connect to systemd user session bus" 가 나오면 [I-6] 의 export 2줄을 먼저 실행하세요.

**기타 옵션:** `-ServerHost <ip|host>` (태그 조회를 건너뛰고 직접 지정) · `-NameTag <tag>` · `-GroupId` · `-Profile` · `-KeyName`

**안 될 때**

| 증상 | 원인 / 조치 |
| --- | --- |
| `SSH key not found: ...` | `-Folder` 가 틀렸거나 `kalInstanceKey.pem` 이 없음 |
| `No running instance with Name tag '...'` | 인스턴스가 중지 상태이거나 Name 태그가 바뀜. 프로파일 리전이 `ap-northeast-2` 인지도 확인 |
| `... matches N running instances` | 같은 Name 태그를 단 인스턴스가 둘 이상 → `-ServerHost` 로 직접 지정 |
| `describe-instances failed` · 자격증명 오류 | `airdeck` 프로파일 액세스 키 만료 → `aws configure --profile airdeck` 로 재설정 |
| SG 갱신은 됐는데 SSH 만 멈춤 | 조회된 IP 가 맞는지 확인 후 콘솔 **Session Manager** 로 우회 ([I-6]) |

> **키·자격증명은 절대 리포에 넣지 않습니다.** `.pem` 과 액세스 키는 `C:\Work\AWS_AIRDECK` 에만 두고,
> 이 문서에는 **경로만** 적습니다.

---

## 3. 알려진 이슈 카탈로그

각 항목은 **[증상] / [원인] / [해결(상태)] / [진단 명령]** 형식으로 구성합니다.

### [I-1] 컨테이너 증발 (배포 실패/취소 시 사이트 다운)

**상태:** ✅ 해결 (2026-07-01, systemd user 서비스 승격으로 원천 차단)

**증상:**
- 랜덤 502 Bad Gateway, timeout
- "재배포하면 5분 뒤 복구, 안 하면 죽어있음"
- `podman ps` 컨테이너 0개

**원인:**
- 구 방식: CI 잡이 `podman run --replace --health-on-failure=kill ...` 사용
  - `--replace`: 기존 컨테이너 제거 → 새 컨테이너 생성 (비원자적)
  - CI 잡 실패(예: Dockerfile 오류 exit125) 또는 취소(`cancel-in-progress`) → "기존 제거됨 + 새것없음" 상태로 사이트 다운
  - `--restart=always`도 없는 컨테이너를 못 살림
- ⚠ **착각:** 초기에 "프로세스 hang"으로 오진했으나 실측상 컨테이너 자체 부재였음

**해결:**
- **systemd user 서비스 승격** (§[배포 아키텍처](../deploy/README.md) §2-1)
  - 유닛 정의 영속 보관 + `Restart=always` → 배포 실패/취소해도 자가복구
  - CI 잡은 단순히 `podman pull` + `systemctl --user restart` 만 수행 (비원자성 책임 제거)

**진단 명령:**
```bash
podman ps -a                    # 컨테이너 비어있는지 확인
podman events --since 100m      # 지난 100분 간 "container remove" 후 "create" 없는지 확인
gh run list --workflow=deploy.yml | head -5  # 최근 배포가 failed/cancelled 있는지 확인
```

---

### [I-2] rootlessport CI 사망 (호스트 포트 포워드 실패)

**상태:** ✅ 해결 (2026-06-24)

**증상:**
- 502, 컨테이너 Up인데 `host:3000` 끊김
- 컨테이너는 구동되었으나 nginx 프록시 실패

**원인:**
- rootless Podman의 포트 포워더 `rootlessport`는 **CI 잡 종료와 함께 죽음**
- `-p 127.0.0.1:3000:3000` 사용 시 rootlessport가 loopback 포워드를 관리하는데, 잡이 종료되면 프로세스 제거됨

**해결:**
- `--network host -e HOSTNAME=127.0.0.1` 사용
  - 컨테이너가 호스트 네트워크 네임스페이스 직접 사용 (loopback 직접 바인딩)
  - rootlessport 포워더 우회, 외부 비노출(loopback이라 호스트 내부에서만 접근)

**영향:**
- systemd 서비스와 CI 양쪽에서 이 플래그 적용됨 (배포/로컬 일관성)

---

### [I-3] 배포 exit125 "cannot set on-failure action to kill without a health check"

**상태:** ⚠️ 회피됨 (우선순위 낮음, [I-1] 해결로 자동복구됨)

**증상:**
- 배포 잡 실패, `podman run` exit125 에러
- Dockerfile HEALTHCHECK 문제로 추정

**원인:**
- buildx 빌드 이미지에 Dockerfile의 `HEALTHCHECK` 명령이 podman이 읽을 수 있게 OCI 이미지에 실리지 않음
- podman이 `--health-on-failure=kill` 플래그를 거부 (health check 없으니까)

**해결:**
- Dockerfile에서 `--health-on-failure=kill` 플래그 제거
- **우선순위 낮음:** systemd `Restart=always`로 크래시 자동복구되므로 healthcheck 기반 자동복구 불필요

**근본원인 분석 (buildx provenance):**

buildx v0.10+ 기본 동작: `docker/build-push-action@v6` 에서 `provenance` 미지정 시 provenance attestation을 첨부 → 단일 플랫폼이라도 일반 매니페스트 대신 **OCI 이미지 인덱스**를 GHCR에 push. OCI image-spec의 config는 `Healthcheck` 필드 미지원 (Healthcheck는 Docker schema v2 config 전용 확장) → buildx가 config를 OCI 미디어타입으로 직렬화하면 Healthcheck 조용히 누락 → podman이 OCI config 읽어 healthcheck 없음 판단 → `--health-on-failure=kill` 거부(exit125).

**기술 채무(Technical Debt):**
- 수정안: build-push-action에 `provenance: false` 추가 → OCI 인덱스 대신 Docker schema v2 단일 매니페스트 push (Healthcheck 보존)
- 트레이드오프: SLSA provenance/SBOM 미첨부 (3인 내부 앱엔 실익 무)
- **판정: 스킵 정답.** 현재 상태(Dockerfile에 HEALTHCHECK 없음, systemd 유닛에 --health-on-failure 없음) 유지. container `Restart=always` + deploy.yml `curl` 검증으로 충분. 나중에 hang 감지가 실제로 필요해지면 그때 `provenance: false` 적용.

**참고:**
- 현재 Dockerfile에 `HEALTHCHECK` 없음 (의도한 설계)
- 컨테이너는 systemd 자동복구가 healthcheck 기반 자동복구보다 간단·명확

---

### [I-4] CI 러너에서 `systemctl --user` 연결 실패 가능

**상태:** ✅ 해결 (환경변수 명시)

**증상:**
- 배포 단계 `systemctl --user restart` 실패
- "Failed to connect to systemd user session bus"

**원인:**
- CI 런타임(non-login 셀)이 `$XDG_RUNTIME_DIR` 및 `$DBUS_SESSION_BUS_ADDRESS` 미설정
- systemd --user 가 세션 버스에 접근 불가

**해결:**
- 배포 스크립트(deploy.yml)에 명시적 설정:
  ```bash
  export XDG_RUNTIME_DIR=/run/user/$(id -u)
  export DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus
  ```
- linger 활성 전제 (이미 설정됨: `loginctl enable-linger kim.jungh`)

**적용:**
- `.github/workflows/deploy.yml` 에 반영됨 (§[I-4] 참조)

---

### [I-5] rootless Podman GID/newuidmap 에러

**상태:** ✅ 해결 (2026-06-24)

**증상:**
- `podman run` 또는 `podman exec` 실패
- "newuidmap: Target process owned by different user"

**원인:**
- 루트로 실행한 podman 명령이 rootless user(`kim.jungh`)와 충돌
- 또는 gid 매핑 미완료

**해결:**
```bash
sudo usermod -g airdeck kim.jungh       # passwd 기본 그룹을 airdeck으로 일치
podman system migrate                   # uid/gid 매핑·낡은 pause 프로세스 리셋
```

**현재 상태:** 박스에 적용 완료

---

### [I-6] 박스 직접 접근 — SSH 22번 차단

**상태:** ✅ 정상 (인바운드 22 미개방 의도)

**상황:**
- self-hosted runner는 **아웃바운드** 방식 → 인바운드 22 불필요
- 따라서 보안그룹 inbound 22번 **기본 차단** (의도한 설계)

**필요시 접근 방법:**

| 방법 | 절차 |
| --- | --- |
| **`aws_airdeck`** (권장·평상시) | 로컬 PowerShell 에서 `aws_airdeck` / `aws_airdeck -Target dev`. 내 공인 IP 를 SG 22번에 자동 갱신하고 `kim.jungh` 로 SSH — 상세 **§2.3** |
| **Session Manager** (콘솔 대안) | AWS 콘솔 → Systems Manager → Session Manager → Start session (인바운드 포트 불필요, IAM 권한 필요) |
| **Instance Connect** | AWS 콘솔 → EC2 → Instances → 선택 → **Connect** 탭 → EC2 Instance Connect (리전 **ap-northeast-2**. 아래 주의 참고) |
| **SSH (수동)** | 보안그룹 inbound 22번을 직접 임시 개방 → `ssh -i <key>.pem kim.jungh@<박스 IP>` → 작업 후 룰 삭제. `aws_airdeck` 가 이 과정을 자동화한 것이므로 스크립트가 안 될 때만 |

> **Instance Connect 가 안 붙을 때:** 브라우저에서 바로 붙는 것처럼 보이지만 실제로는 **AWS 측 IP 대역에서
> 인스턴스의 22번 포트로** 접속합니다. 보안그룹이 22를 완전히 차단하면 실패합니다. 서울 리전 대역
> `13.209.1.56/29` 을 22번에 허용하거나, **인바운드를 전혀 열지 않는 Session Manager** 를 쓰세요
> (SSM Agent + `AmazonSSMManagedInstanceCore` IAM 역할 필요). 22번 상시 차단 방침에는 후자가 맞습니다.

**박스 내 rootless 명령 실행:**

```bash
# ⚠️ aws_airdeck(§2.3)로 붙었다면 이미 kim.jungh 이므로 이 블록은 건너뛴다.
# Instance Connect 또는 Session Manager로 접속했을 때만:
sudo -iu kim.jungh
# 또는 (이 박스엔 machinectl 없음)
export XDG_RUNTIME_DIR=/run/user/$(id -u)
export DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus

# 그 후 podman/systemctl 명령 실행
podman ps
systemctl --user status airdeck-fe.service
```

---

### [I-7] 간헐 502 — Node keepAlive 기본 5s (하드닝 권장)

**상태:** ⚠️ 진행 중 (하드닝 제안, 완전히 차단 불가)

**증상:**
- 산발적 502 Bad Gateway (특히 트래픽 적을 때)
- nginx 에러 로그: `upstream prematurely closed connection while reading response header`
- curl은 가끔 성공, 가끔 실패

**원인:**
- Next.js standalone `server.js`가 `KEEP_ALIVE_TIMEOUT` env를 읽는데(`.next/standalone/server.js` → `start-server.js`), 미설정 시 `server.keepAliveTimeout`을 세팅 안 함 → Node 기본 **5초**
  - nginx가 upstream keepalive를 켜면(`proxy_http_version 1.1` + `proxy_set_header Connection ""`) 유휴 커넥션을 풀에 두고 재사용하는데, Node가 5초 뒤 그 커넥션을 **먼저 닫아** 재사용 시점에 레이스(reset) 발생
  - ⚠ nginx가 upstream keepalive를 **안 쓰면**(매 요청 새 커넥션, `Connection: close`) 이 레이스 자체가 성립 불가

**해결:**

1. **Dockerfile에 명시:**
   ```dockerfile
   ENV KEEP_ALIVE_TIMEOUT=65000
   ```
   - Node의 keepalive 타임아웃을 65초로 설정 (nginx 기본값보다 큼)
   - 닫는 주체를 nginx(프록시)로 고정 → 타이밍 레이스 제거

2. **nginx 설정 확인:**
   ```bash
   sudo nginx -T | grep -i keepalive
   ```
   - `proxy_http_version 1.1` (업스트림 keepalive 전제)
   - `proxy_set_header Connection ""` (기본 close 헤더 제거)
   - upstream `keepalive N` (연결 풀 크기)
   - upstream의 `keepalive_timeout` (이 값이 Node 65s보다 작으면 조건부)

3. **현재 상태:**
   - Dockerfile: `ENV KEEP_ALIVE_TIMEOUT=65000` 반영됨 (어느 경우든 무해한 하드닝)
   - nginx: **미확인** — `sudo nginx -T`로 upstream keepalive 사용 여부 먼저 확인. 안 쓰면 이 env는 inert(무해)이고, 과거 로그의 `upstream prematurely closed`는 정상운영 레이스가 아니라 [I-1] 배포 교체 순간의 것일 수 있음

**진단 명령:**
```bash
# 간헐 502 발생 시
curl -v http://127.0.0.1:3000/  # 로컬 테스트 (외부보다 stable)
for i in {1..10}; do curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/; done
# 한두 개가 5xx면 [I-7] 의심

sudo tail -30 /var/log/nginx/error.log | grep upstream
```

**효과 조건:**
- nginx가 upstream keepalive 활성화된 경우에만 조건부 효과 (설정 기본값)
- Dockerfile 배포 후 재기동 필요

---

## 4. 긴급 복구

> **먼저 §2.2 의 0단계로 어느 박스인지 특정하고 그 박스에 접속하세요.** 아래 명령은 모두
> **접속한 박스에만** 적용됩니다. 이미지 태그(`:latest`/`:dev`)를 환경에 맞게 바꿔 쓰세요.

### 4.1 정상 복구 (권장)

환경 무관하게 동일합니다 — 유닛이 각자 자기 태그를 물고 있기 때문입니다.

```bash
# EC2 접근 (aws_airdeck → kim.jungh 세션, §2.3)
systemctl --user restart airdeck-fe.service

# 검증
systemctl --user status airdeck-fe.service
curl -m5 http://127.0.0.1:3000/
```

### 4.2 서비스가 깨졌을 때 임시 구동

```bash
# ⚠️ 임시 조치 — 어디까지나 긴급용
# systemd 서비스와 이름 충돌 가능 → 이후 서비스 복귀 필수

export XDG_RUNTIME_DIR=/run/user/$(id -u)
export DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus

podman run -d \
  --replace \
  --name airdeck-fe \
  --network host \
  -e HOSTNAME=127.0.0.1 \
  --restart=always \
  ghcr.io/jh2305/airdeck:latest    # ⚠️ dev 박스에서는 :dev 로 바꿀 것
```

### 4.3 롤백 — 로컬 태그 갈아끼우기 (권장)

유닛은 `:latest`(ops) / `:dev`(dev) 라는 **이동 태그**를 물고 있습니다. 그래서 유닛을 고칠 필요 없이
**로컬에서 그 태그를 이전 `:<SHA>` 에 다시 붙이고 재시작**하면 롤백됩니다. `deploy-ops` 잡이 승격할 때
쓰는 것과 정확히 같은 방식이라, systemd 관리 체계를 벗어나지 않습니다.

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
export DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus

# 되돌릴 커밋 SHA 의 이미지를 받아 환경 태그에 재부착
podman pull ghcr.io/jh2305/airdeck:<commit-sha>
podman tag  ghcr.io/jh2305/airdeck:<commit-sha> ghcr.io/jh2305/airdeck:latest   # dev 박스면 :dev

systemctl --user restart airdeck-fe.service
curl -m5 -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
```

**되돌릴 SHA 찾기:** GitHub Actions 의 해당 배포 run 또는 `git log --oneline` 에서 직전 커밋 해시를 씁니다.
`:<SHA>` 태그는 `deploy.yml` 의 build 잡이 매 커밋마다 GHCR 에 올려두므로 과거 버전이 남아 있습니다.

> **주의:** 이 롤백은 **로컬 태그만** 바꿉니다. GHCR 의 `:latest` 는 그대로이므로, 다음 `/release` 가
> 돌면 다시 최신으로 덮입니다. 근본 원인을 고친 커밋을 올려 정식 릴리스하는 것이 최종 해결입니다.

### 4.4 컨테이너를 직접 띄우는 롤백 (비권장 · 최후 수단)

systemd 가 완전히 망가진 경우에만 씁니다. `podman run` 은 서비스 관리 밖이라 재부팅·배포 시 충돌합니다.

```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
podman run -d --replace --name airdeck-fe --network host \
  -e HOSTNAME=127.0.0.1 --restart=always \
  ghcr.io/jh2305/airdeck:<commit-sha>
```

복구 후에는 반드시 `systemctl --user restart airdeck-fe.service` 로 서비스 관리 체계에 되돌립니다.

---

## 5. 진단 명령 모음

### 5.1 컨테이너 (Podman)

```bash
# 상태 확인
podman ps -a --filter name=airdeck-fe
podman ps -a --filter name=airdeck-fe --format '{{.ID}} {{.Status}}'

# 상세 정보
podman inspect airdeck-fe --format '{{json .State}}' | jq .

# 로그 (최근 80줄)
podman logs --tail 80 airdeck-fe
podman logs --tail 80 -f airdeck-fe  # 실시간 추적

# 이벤트 (지난 100분)
podman events --since 100m | grep airdeck-fe

# 실행 중 명령
podman exec airdeck-fe ps aux
podman exec airdeck-fe netstat -tlnp  # 포트 바인딩 확인
```

### 5.2 서비스 (systemd --user)

```bash
# 상태 확인
systemctl --user status airdeck-fe.service
systemctl --user is-active airdeck-fe.service   # 간단히 active/inactive

# 로그 (저널)
journalctl --user-unit airdeck-fe.service -n 50
journalctl --user-unit airdeck-fe.service -f   # 실시간

# 재시작
systemctl --user restart airdeck-fe.service
systemctl --user stop airdeck-fe.service
systemctl --user start airdeck-fe.service

# 서비스 파일 위치
cat ~/.config/systemd/user/airdeck-fe.service
```

### 5.3 FE 직접 테스트

```bash
# 응답 확인
curl -m5 -v http://127.0.0.1:3000/
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:3000/

# 반복 테스트 (불안정성 확인)
for i in {1..20}; do
  curl -s -o /dev/null -w "[$i] %{http_code}\n" http://127.0.0.1:3000/
  sleep 0.5
done

# DNS 해석 확인
nslookup airdeck.across-system.kr 8.8.8.8
```

### 5.4 nginx

```bash
# 설정 검증
sudo nginx -T

# 상태
sudo systemctl status nginx
sudo systemctl restart nginx  # 필요시

# 에러 로그 (최근 30줄)
sudo tail -30 /var/log/nginx/error.log
sudo tail -f /var/log/nginx/error.log  # 실시간

# 접근 로그 (최근 20줄)
sudo tail -20 /var/log/nginx/access.log

# 업스트림 상태 (upstream block 내 주석 또는 status 모듈)
sudo nginx -T | grep -A 5 upstream
```

### 5.5 시스템 자원

```bash
# 메모리
free -h
free -h -s 5  # 5초마다 갱신

# 디스크
df -h
du -sh ~/

# 프로세스
top -b -n 1 | head -15
ps aux | grep -E 'podman|node|nginx'

# 메모리 부족 기록 (OOM 킬러)
dmesg -T | grep -i oom | tail -10

# 네트워크
netstat -tlnp | grep 3000
ss -tlnp | grep 3000
```

### 5.6 CI/배포 파이프라인

```bash
# GitHub CLI (로컬 또는 박스에서 gh 설치되어 있으면)
gh run list --workflow=deploy.yml | head -10
gh run view <run-id> --log-failed
gh run view <run-id> --log

# 이미지 태그 확인 (박스에서)
podman images ghcr.io/jh2305/airdeck
podman images --filter dangling=true  # 미사용 이미지
```

---

## 6. 배포 파이프라인 요약

### 6.1 정상 흐름

**dev 경로 — `/commit` (매번)**

```
git push main
  ↓
[GitHub 호스티드] Test (jest 게이트) — 실패 시 여기서 중단
  ↓
[GitHub 호스티드] build
  ├─ docker build (NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN 만 주입 — API base 는 주입 안 함, §1.5)
  ├─ GHCR push: ghcr.io/jh2305/airdeck:dev, :<SHA>
  └─ 완료 시 deploy 잡 트리거
      ↓
[dev EC2 · runs-on [self-hosted, dev]] deploy
  ├─ podman login ghcr.io (GITHUB_TOKEN)
  ├─ podman pull ghcr.io/jh2305/airdeck:dev
  ├─ systemctl --user restart airdeck-fe.service
  ├─ sleep 4 → curl 127.0.0.1:3000 (검증)
  └─ 성공 시 완료, 실패 시 잡 fail + 상태 로그 출력
```

**ops 경로 — `/release` (한 번씩)**

```
릴리스 PR 머지 (main push)
  ↓
[GitHub 호스티드] release-please → vX.Y.Z 태그 + GitHub Release 발행
  ↓  (release_created == true 일 때만)
[ops EC2 · runs-on [self-hosted, ops]] deploy-ops
  ├─ ghcr.io/jh2305/airdeck:<SHA> 가 올라올 때까지 폴링 (15초 × 최대 60회 = 15분)
  │   └─ 같은 커밋의 dev 빌드가 만드는 이미지라, 위 dev 경로와 만나는 지점
  ├─ podman tag :<SHA> → :latest  +  podman push :latest   (재빌드 없음)
  ├─ systemctl --user restart airdeck-fe.service
  ├─ sleep 4 → curl 127.0.0.1:3000 (검증)
  └─ 성공 시 완료
```

> **머지 직후 바로 안 끝나는 것이 정상입니다.** `deploy-ops` 는 dev 빌드를 기다립니다
> (실측: v0.9.2 승격 시 20회 폴링 ≈ 5분).
> 실패 메시지가 *"dev 빌드 이미지를 15분 내에 찾지 못했습니다"* 면 원인은 ops 가 아니라
> **Test 또는 dev 빌드 실패**입니다 — `gh run list --workflow deploy.yml` 쪽 로그를 먼저 보세요.

### 6.2 배포 정책

| 항목 | 정책 | 이유 |
| --- | --- | --- |
| **cancel-in-progress** | `false` (비활성) | `podman run --replace` 비원자성 → 취소 시 컨테이너 증발 [I-1] |
| **재시도** | 수동 (자동 재시도 없음) | 실패 원인 파악 후 수동 개입 권장 |
| **롤백** | 환경 태그를 이전 SHA 에 재부착 (§4.3) | GHCR 에 모든 커밋의 `:<SHA>` 이미지 보관 |
| **검증** | curl 직접 확인 (레디니스 프로브 없음) | 간단하고 명확한 방식 |
| **환경 분기** | 러너 레이블 (`dev` / `ops`) | 브랜치를 나누지 않고 main 단일 유지 — 3인 팀에 브랜치 운영 부담 회피 |
| **ops 승격** | 재빌드 없이 `:<SHA>` → `:latest` 재태깅 | dev·ops 가 동일 아티팩트를 공유해야 검증 의미가 성립 (§1.5) |
| **운영 반영 경로** | `/release` **단독** | 버전 태그가 붙은 빌드만 ops 에 존재 → CHANGELOG 로 추적 가능 |

### 6.3 빌드 타임 요소

| 항목 | 설명 |
| --- | --- |
| **release-times.json** | GitHub Releases 에서 published_at 추출 → What's New 버전별 시각 표기 |
| **NEXT_PUBLIC_*** | 빌드타임 주입 → 번들에 박힘 (런타임 변경 불가) |
| **캐시** | GitHub Actions cache (gha) 사용 |

---

## 7. 자주 묻는 질문 (FAQ)

### Q1: 빠른 "재배포" 방법은?

```bash
# 옵션 1: GitHub Actions에서 수동 실행 — ⚠️ dev 전용이며 Test 게이트를 우회한다
# GitHub 리포 → Actions → "Deploy FE to dev EC2" → Run workflow
#
# ops 에는 수동 재배포 워크플로가 없다(release-please.yml 에 workflow_dispatch 미설정).
# ops 를 되살리려면 박스에서 `systemctl --user restart airdeck-fe.service` 또는 §4.3 롤백.

# 옵션 2: 박스에서 직접
systemctl --user restart airdeck-fe.service
```

### Q2: 컨테이너 로그를 실시간으로 보려면?

```bash
podman logs -f airdeck-fe
```

### Q3: 특정 커밋으로 롤백하려면?

```bash
# 1. 해당 커밋 SHA 확인
git log --oneline | head -5

# 2. 그 SHA 태그로 바로 pull 시도 (deploy.yml 이 매 push 마다 :<SHA> 태그도 push 함. 없으면 pull 실패)
podman pull ghcr.io/jh2305/airdeck:<SHA>

# 3. 롤백 — 환경 태그를 그 SHA 에 재부착하고 서비스 재시작 (§4.3 권장 방식)
#    ⚠️ podman run 으로 직접 띄우지 말 것: systemd 유닛이 관리하던 컨테이너를 탈취해
#       이후 systemctl restart 와 충돌한다. 부득이한 경우만 §4.4.
podman tag ghcr.io/jh2305/airdeck:<SHA> ghcr.io/jh2305/airdeck:latest   # dev 박스면 :dev
systemctl --user restart airdeck-fe.service
curl -m5 -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/

# 4. (영구적) git revert 후 정상 배포
git revert <SHA>
git push        # 정상 배포 흐름 재개 (dev). ops 반영은 이후 /release 로.
```

### Q4: nginx는 왜 self-signed 인증서를 쓰는가?

- Cloudflare 앞단 (trusted origin)이므로 자체 서명해도 무방
- CF → nginx 간은 **SSL 모드 Full** (CF가 인증서 검증하지 않음)
- 브라우저는 CF의 CA 서명 인증서로만 통신 (nginx 인증서 노출 없음)

### Q5: 포트 3000이 충돌하면?

- 현재 `--network host` 사용 → loopback 127.0.0.1:3000 만 바인딩
- 외부 프로세스가 3000을 쓸 수 없음 (내부 nginx 프록시 통신만 가능)
- 충돌 가능성: 로컬 개발 환경 또는 다른 컨테이너 (박스는 FE만 구동)

---

## 8. 유지보수 노트

### 신규 이슈 추가 시

새로운 장애를 경험하면 [I-N] 형식으로 **섹션 3. 알려진 이슈 카탈로그** 에 행 추가:

```markdown
### [I-{N}] 제목

**상태:** (✅ 해결 / ⚠️ 진행 중 / ❌ 미해결)

**증상:**
- ...

**원인:**
- ...

**해결:**
- ...

**진단 명령:**
\`\`\`bash
...
\`\`\`
```

예제는 [I-1] ~ [I-7] 참조.

### 상호 참조

- [배포 아키텍처](../deploy/README.md) ← 1회 설정·systemd 서비스 세부 정보
- [배포 워크플로](../.github/workflows/deploy.yml) ← CI/CD 정의

---

## 참고: 기본 환경 재설정 (완전 초기화 시)

이 섹션은 **박스 처음부터 구축**할 때만 참조. 일반 운영은 [배포 아키텍처](../deploy/README.md) §1회 수동 절차 를 따를 것.

1. **self-hosted runner 설치** (deploy/README.md §1)
2. **Podman 사전 조건** (deploy/README.md §2)
3. **systemd user 서비스 등록** (deploy/README.md §2-1)
4. **GitHub Secrets** (deploy/README.md §3)
5. **첫 배포** (deploy/README.md §4)
6. **필요시 nginx/SSL 점검** (§2.1 Cloudflare 에러 코드 표 · [I-7])

---

**최종 수정:** 2026-08-11 (junghoon)
