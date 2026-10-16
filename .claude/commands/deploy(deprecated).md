# 배포 Command

AirDeck 프론트엔드를 airdeck.across-system.kr (EC2) 서버에 배포한다.

### 작업 내용

- `bash scripts/deploy.sh` 를 실행한다.
- 실행 결과(성공/실패, 접속 URL, 에러 메시지)를 간결하게 보고한다.
- 에러가 발생하면 원인을 파악하고 수정 방안을 제시한다.
- `.env.deploy` 파일이 없으면 `.env.deploy.example` 을 참고해 생성하도록 안내한다.
