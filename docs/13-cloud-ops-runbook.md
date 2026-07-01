# AirDeck FE — 클라우드·인프라 트러블슈팅 런북

| 항목        | 내용       |
| ----------- | ---------- |
| 버전        | 1.0.0      |
| 작성일      | 2026-07-01 |
| 최종 수정일 | 2026-07-01 |
| 작성자      | junghoon   |

### 참조 문서

- [배포 아키텍처](../deploy/README.md) — 1회 설정 절차(systemd 서비스, runner 설치)
- [배포 워크플로](../.github/workflows/deploy.yml) — CI/CD 파이프라인 정의

### 변경 이력

| 버전  | 날짜       | 작성자   | 변경 내용                                 |
| ----- | ---------- | -------- | ----------------------------------------- |
| 1.0.0 | 2026-07-01 | junghoon | 최초 작성 — 배포/인프라 알려진 이슈 7종 |

---

## 개요

이 문서는 AirDeck FE 배포/인프라 장애 발생 시 **팀(3인)이 빠르게 진단·복구할 수 있도록** 정리한 운영 가이드입니다. 재발 시 이 문서만 보면 대응 가능하도록 설계했습니다.

---

## 1. 아키텍처 한눈에

### 1.1 요청 경로

```
Browser (인터넷)
  ↓
Cloudflare (proxied/orange, SSL 모드 Full)
  ↓
nginx :443 (self-signed cert, 127.0.0.1:8093→BE, 127.0.0.1:9099→Keycloak, 127.0.0.1:3000→FE)
  ├─ /keycloak       → 127.0.0.1:9099  (Keycloak 서버)
  ├─ /api, /swagger  → 127.0.0.1:8093  (Backend API, HTTPS)
  └─ / (그 외 전부) → 127.0.0.1:3000   (FE)
```

### 1.2 FE 구성

| 항목 | 설명 |
| --- | --- |
| **컨테이너 런타임** | Podman 5.7 (rootless) |
| **이미지 저장소** | GHCR (`ghcr.io/jh2305/airdeck:latest`, commit SHA 태그도 보관) |
| **컨테이너 이름** | `airdeck-fe` |
| **서비스 관리** | systemd user 서비스 `airdeck-fe.service` |
| **바인딩** | `--network host`, loopback 127.0.0.1:3000 (외부 비노출) |
| **자동 재시작** | `Restart=always` (배포 실패/취소 시에도 자동 복구) |
| **부팅 자동 기동** | `loginctl enable-linger kim.jungh` (linger 활성) |
| **배포 계정** | `kim.jungh` |

### 1.3 배포 파이프라인

```
git push (main)
  ├─ build (GitHub 호스티드)
  │  └─ docker build → GHCR push (ghcr.io/jh2305/airdeck:latest, :<SHA>)
  │
  └─ deploy (EC2 self-hosted runner, 러너 계정 kim.jungh)
     └─ podman pull → systemctl --user restart airdeck-fe.service
        └─ systemd가 최신 :latest 이미지로 컨테이너 재생성
        └─ curl 검증 (127.0.0.1:3000 응답 확인)
```

### 1.4 인프라 위치

| 항목 | 정보 |
| --- | --- |
| **인스턴스 호스트명** | `ip-172-31-50-207` |
| **공인 IP** | `52.78.171.71` |
| **리전** | AWS (ap-northeast-2) |
| **SSH 접근** | 비활성 (self-hosted runner는 아웃바운드 방식) |
| **로컬 접근 방법** | AWS 콘솔 **Instance Connect** 또는 **Session Manager** |

---

## 2. 장애 분류 및 빠른 진단

### 2.1 Cloudflare 에러로 위치 특정

| 에러 코드 | 의미 | 원인 위치 | 다음 단계 |
| --- | --- | --- | --- |
| **502 Bad Gateway** | CF→nginx 성공, nginx→Node 실패 | **컨테이너/서비스 문제** (가장 흔함) | [2.2] 컨테이너 상태 확인 |
| **522 Connection timeout** | CF가 origin TCP 연결 실패 | SG/방화벽 또는 nginx 다운 | nginx 상태 + 보안그룹 규칙 확인 |
| **526 Invalid SSL Certificate** | self-signed 인증서 거부 (CF **Full strict** 모드) | nginx 인증서 문제 | CF SSL 모드 확인, nginx cert 재검사 |

### 2.2 빠른 진단 순서 (박스 접근 후)

**EC2 접근:**

- AWS 콘솔 → EC2 → Instances → 선택 → **Connect** → **EC2 Instance Connect** (키/포트 불필요)
  - 또는 **Systems Manager** → **Session Manager** → Start session
- 또는 로컬 터미널에서: `ssh -i <key>.pem ubuntu@52.78.171.71` (보안그룹 22번 임시 개방 필요)
- 로그인 후: `sudo -iu kim.jungh` 또는 `sudo machinectl shell kim.jungh@` (이 박스엔 machinectl 없음)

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
| **Instance Connect** (권장) | AWS 콘솔 → Instances → 선택 → **Connect** 탭 → EC2 Instance Connect (키/포트 불필요) |
| **Session Manager** | AWS 콘솔 → Systems Manager → Session Manager → Start session (IAM 권한 필요) |
| **SSH (임시)** | 보안그룹 inbound 22번 임시 개방 → `ssh -i <key>.pem ubuntu@52.78.171.71` → 작업 후 룰 삭제 |

**박스 내 rootless 명령 실행:**

```bash
# Instance Connect 또는 Session Manager로 접속 후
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

### 4.1 정상 복구 (권장)

```bash
# EC2 접근 (kim.jungh 세션)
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
  ghcr.io/jh2305/airdeck:latest
```

### 4.3 롤백

```bash
# 이전 커밋의 이미지로 복귀
# (commit SHA 태그는 GHCR에 보관됨)
export XDG_RUNTIME_DIR=/run/user/$(id -u)

podman run -d \
  --replace \
  --name airdeck-fe \
  --network host \
  -e HOSTNAME=127.0.0.1 \
  --restart=always \
  ghcr.io/jh2305/airdeck:<commit-sha>

# 또는 서비스로 롤백 (이미지 명시 필요)
# 주의: 서비스 유닛을 직접 수정할 수 없으므로 podman generate systemd 로 재생성 필요
```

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
nslookup airdeck.pullsky.com 8.8.8.8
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

```
git push main
  ↓
[GitHub 호스티드] build
  ├─ docker build (NEXT_PUBLIC_* 주입)
  ├─ GHCR push: ghcr.io/jh2305/airdeck:latest, :<SHA>
  └─ 완료 시 deploy 잡 트리거
      ↓
[EC2 self-hosted] deploy
  ├─ podman login ghcr.io (GITHUB_TOKEN)
  ├─ podman pull ghcr.io/jh2305/airdeck:latest
  ├─ systemctl --user restart airdeck-fe.service
  │  (systemd가 최신 :latest 이미지 로드해 컨테이너 재생성)
  ├─ sleep 4
  ├─ curl 127.0.0.1:3000 (검증)
  └─ 성공 시 완료, 실패 시 잡 fail + 상태 로그 출력
```

### 6.2 배포 정책

| 항목 | 정책 | 이유 |
| --- | --- | --- |
| **cancel-in-progress** | `false` (비활성) | `podman run --replace` 비원자성 → 취소 시 컨테이너 증발 [I-1] |
| **재시도** | 수동 (자동 재시도 없음) | 실패 원인 파악 후 수동 개입 권장 |
| **롤백** | 이전 커밋 SHA 태그 활용 | `GHCR` 에 모든 커밋의 이미지 보관 |
| **검증** | curl 직접 확인 (레디니스 프로브 없음) | 간단하고 명확한 방식 |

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
# 옵션 1: GitHub Actions에서 수동 실행
# GitHub 리포 → Actions → Deploy FE to EC2 → Run workflow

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

# 3. 롤백 (임시 구동)
podman run -d --replace --name airdeck-fe --network host \
  -e HOSTNAME=127.0.0.1 --restart=always \
  ghcr.io/jh2305/airdeck:<SHA>

# 4. (영구적) git revert 후 정상 배포
git revert <SHA>
git push main  # 정상 배포 흐름 재개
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
6. **필요시 [I-5] nginx/SSL 점검**

---

**최종 수정:** 2026-07-01 (junghoon)
