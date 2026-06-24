# AirDeck FE — EC2 자동 배포 (Podman + 기존 nginx)

`main` 에 push 하면 GitHub Actions 가 **빌드 → GHCR push → EC2 컨테이너 교체** 까지 자동 수행한다 (Vercel 스타일).

## 이 EC2 의 실제 구성

풀스택이 한 서버에 있고, **nginx 가 443(TLS)을 종단**해 경로별로 프록시한다:

```
인터넷 → nginx :443 (self-signed /etc/nginx/ssl/airdeck.crt, server_name _)
          ├─ /keycloak       → 127.0.0.1:9099  (Keycloak)
          ├─ /api, /swagger… → 127.0.0.1:8093  (Backend, HTTPS)
          └─ /  (그 외 전부) → 127.0.0.1:3000  (이 FE ← 우리가 배포)
```

- FE 는 **80/443 을 건드리지 않는다.** rootless Podman 으로 `127.0.0.1:3000` 에만 뜨고, nginx 가 프록시한다.
- FE 와 API 가 **같은 출처**(`https://<EC2-IP>/` 와 `https://<EC2-IP>/api`) → **CORS 불필요, Caddy/Cloudflare 터널 불필요.**

```
git push (main)
  └─ GitHub Actions (.github/workflows/deploy.yml)
       ① docker build  (Dockerfile, --build-arg NEXT_PUBLIC_API_BASE_URL=https://<EC2-IP>)
       ② GHCR push     (ghcr.io/jh2305/airdeck:latest)
       ③ ssh → EC2 : podman pull && podman run --replace (127.0.0.1:3000)
```

---

## 1회 수동 절차

### 1. EC2 사전 준비 (대부분 완료 상태)

- Podman 5.x (rootless), 사용자 `kim.jungh`, nginx 가 `airdeck_fe → 127.0.0.1:3000` 프록시 중.
- ⚠️ rootless Podman uid/gid 매핑: 계정 기본 그룹과 세션 그룹이 일치해야 함 (`/etc/passwd` 기본 그룹 = `airdeck`). 불일치 시 `newuidmap` 에러 → `podman system migrate` 후 재시도.
- **컨테이너 재부팅 생존** (1회만):
  ```bash
  loginctl enable-linger kim.jungh        # 로그아웃/재부팅 후에도 user 서비스 유지
  systemctl --user enable podman-restart.service  # restart=always 컨테이너 부팅 시 복구
  ```
- GitHub Actions 접속용 SSH 키:
  ```bash
  ssh-keygen -t ed25519 -f ~/airdeck-deploy -N ""
  cat ~/airdeck-deploy.pub >> ~/.ssh/authorized_keys
  cat ~/airdeck-deploy        # ← 개인키, GitHub Secret EC2_SSH_KEY 로 등록
  ```

### 2. GitHub Secrets 등록

리포 → Settings → Secrets and variables → Actions:

| Secret | 값 |
| --- | --- |
| `EC2_HOST` | EC2 공인 IP |
| `EC2_USER` | `kim.jungh` |
| `EC2_SSH_KEY` | 위 개인키 전체 (`-----BEGIN ...`) |
| `NEXT_PUBLIC_API_BASE_URL` | `https://<EC2-IP>` (포트 없음 — nginx 443 경유) |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Mapbox public token |

> `GITHUB_TOKEN` 은 자동 제공 — GHCR push/pull 에 사용. 별도 등록 불필요.

### 3. 첫 배포

`main` 에 push 하거나 Actions 탭에서 `Deploy FE to EC2` 수동 실행.
완료 후 `https://<EC2-IP>/` 접속 확인 (self-signed 인증서라 브라우저 경고는 1회 수락).

EC2 에서 상태 확인:
```bash
podman ps
podman logs -f airdeck-fe
```

---

## 비고

- **GHCR 비공개**: 이미지는 비공개 push, EC2 는 배포 시 워크플로가 전달한 토큰으로 `podman login` 후 pull.
- **IP 사용(일단)**: `NEXT_PUBLIC_API_BASE_URL` 은 빌드타임에 박히므로, IP 가 바뀌면 재빌드(재배포) 필요. 추후 도메인 전환 시 이 값과 `server_name` 만 바꾸면 됨.
- **Vercel 과 병행**: 이 워크플로는 Vercel 자동배포와 독립. EC2 로 완전 이전하려면 Vercel GitHub 연동을 꺼서 중복 빌드 방지.
- **롤백**: `:<commit-sha>` 태그도 함께 push 됨 → `podman run -d --replace --name airdeck-fe -p 127.0.0.1:3000:3000 --restart=always ghcr.io/jh2305/airdeck:<sha>` 로 즉시 롤백.
