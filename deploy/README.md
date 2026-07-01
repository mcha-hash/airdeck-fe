# AirDeck FE — EC2 자동 배포 (self-hosted runner + Podman)

`main` 에 push 하면 GitHub Actions 가 **빌드 → GHCR push → EC2 컨테이너 교체** 까지 자동 수행한다 (Vercel 스타일).

## 이 EC2 의 실제 구성

풀스택이 한 서버에 있고, **nginx 가 443(TLS)을 종단**해 경로별로 프록시한다:

```
인터넷 → nginx :443 (self-signed /etc/nginx/ssl/airdeck.crt, server_name _)
          ├─ /keycloak       → 127.0.0.1:9099  (Keycloak)
          ├─ /api, /swagger… → 127.0.0.1:8093  (Backend, HTTPS)
          └─ /  (그 외 전부) → 127.0.0.1:3000  (이 FE ← 우리가 배포)
```

- FE 와 API 가 **같은 출처**(`https://airdeck.pullsky.com/` 와 `https://airdeck.pullsky.com/api`) → CORS·Caddy·터널 불필요.

```
git push (main)
  └─ build  (GitHub 호스티드)  : docker build → GHCR push (ghcr.io/jh2305/airdeck)
  └─ deploy (EC2 self-hosted runner) : podman pull → podman run --replace (--network host, 127.0.0.1:3000)
```

**self-hosted runner** 라 인바운드 SSH·SSH 키·보안그룹 22번 개방이 **전혀 필요 없다** (러너가 EC2 에서 아웃바운드로 작업을 받아 로컬에서 podman 실행).

---

## 1회 수동 절차

### 1. EC2 — self-hosted runner 설치

리포 → **Settings → Actions → Runners → New self-hosted runner → Linux / X64** 에 표시되는 명령을 **EC2 에서 `kim.jungh` 계정으로** 실행한다 (토큰 포함):

```bash
mkdir -p ~/actions-runner && cd ~/actions-runner
curl -o actions-runner.tar.gz -L <UI 에 표시된 다운로드 URL>
tar xzf actions-runner.tar.gz
./config.sh --url https://github.com/JH2305/AirDeck --token <UI 에 표시된 토큰>
#   - runner 이름/그룹/레이블: 기본값 Enter (기본 레이블에 self-hosted 포함됨)
```

서비스로 등록(부팅 시 자동 시작, `kim.jungh` 로 실행):
```bash
sudo ./svc.sh install kim.jungh
sudo ./svc.sh start
sudo ./svc.sh status     # active(running) 확인
```

### 2. Podman 사전 조건 (이미 적용됨)

- rootless Podman uid/gid 매핑 정상 (`/etc/passwd` 기본 그룹 = `airdeck`, `podman system migrate` 완료).
- 재부팅 생존: `loginctl enable-linger kim.jungh` + `systemctl --user enable podman-restart.service`.
  - linger 가 켜져 있어야 러너 서비스 컨텍스트에서 `/run/user/1002` 가 존재해 rootless podman 이 동작한다.

### 2-1. 컨테이너 = systemd user 서비스 (`airdeck-fe.service`) — 필수

컨테이너를 CI 잡이 `podman run --replace` 로 직접 관리하면, 배포가 **실패/취소**될 때 `--replace` 가
기존 컨테이너를 먼저 제거한 뒤 새 컨테이너 생성 전에 중단되어 **컨테이너가 통째로 사라지고 사이트가
다운**된다(2026-07-01 실제 발생: `--health-on-failure` 플래그 오류로 `podman run` exit125 → 증발).
→ 컨테이너를 **systemd user 서비스**로 승격해 CI 잡 수명에서 분리하고, 배포는 서비스 재시작으로만 수행한다.
서비스가 유닛 정의를 영속 보관하고 `Restart=always` 로 자가복구하므로 "증발" 이 원천 차단된다.

1회 등록 (박스에서 `kim.jungh` 로, 컨테이너가 떠 있는 상태에서):
```bash
export XDG_RUNTIME_DIR=/run/user/$(id -u)
# 이 podman 빌드에는 Quadlet 제너레이터가 없어 podman generate systemd 사용(deprecated 지만 동작)
podman generate systemd --new --name --restart-policy=always airdeck-fe \
  > ~/.config/systemd/user/airdeck-fe.service
systemctl --user daemon-reload
systemctl --user enable --now airdeck-fe.service
systemctl --user status airdeck-fe.service   # active (running) 확인
```
생성된 유닛의 사본은 `deploy/airdeck-fe.service` 에 참조/복구용으로 보관.
이후 배포(`deploy.yml`)는 `podman pull` + `systemctl --user restart airdeck-fe.service` 로 수행한다.

### 3. GitHub Secrets (빌드용 2개만)

리포 → Settings → Secrets and variables → Actions:

| Secret | 값 |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `https://airdeck.pullsky.com` (포트 없음 — nginx 443 경유) |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Mapbox public token |

> `GITHUB_TOKEN` 은 자동 제공 — GHCR push/pull 에 사용.
> SSH 방식에서 쓰던 `EC2_HOST`/`EC2_USER`/`EC2_SSH_KEY` 는 **더 이상 불필요** (삭제 가능).

### 4. 첫 배포

`main` 에 push 하거나 Actions 탭에서 `Deploy FE to EC2` 수동 실행.
완료 후 `https://airdeck.pullsky.com/` 접속 확인 (self-signed 라 브라우저 경고 1회 수락).

EC2 에서 상태 확인:
```bash
podman ps
podman logs -f airdeck-fe
```

---

## 비고

- **IP 사용(일단)**: `NEXT_PUBLIC_API_BASE_URL` 은 빌드타임에 박힘 → IP 바뀌면 재빌드(재배포). 추후 도메인 전환 시 이 값 + nginx `server_name` 만 변경.
- **Vercel 과 병행**: 이 워크플로는 Vercel 자동배포와 독립. 완전 이전 시 Vercel GitHub 연동을 꺼서 중복 빌드 방지.
- **롤백**: `:<commit-sha>` 태그도 push 됨 → `podman run -d --replace --name airdeck-fe --network host -e HOSTNAME=127.0.0.1 --restart=always ghcr.io/jh2305/airdeck:<sha>`.
- **포트 바인딩 주의**: rootless `-p` 호스트 포워더(rootlessport)는 CI 작업 종료와 함께 죽어 호스트:3000 이 끊긴다. 그래서 `--network host -e HOSTNAME=127.0.0.1` 로 loopback 직접 바인딩(외부 비노출, nginx 만 접근).
- **러너 상태**: 리포 Settings → Actions → Runners 에서 Idle/Active 확인. 오프라인이면 `sudo ~/actions-runner/svc.sh status`.
