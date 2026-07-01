// 프레임워크/런타임 레벨 silent death 가시화 (진단용).
// FE 가 "프로세스는 살아있는데 응답만 멈추는" hang 을 간헐적으로 겪는데 애플리케이션 코드에는
// 원인(서버측 무타임아웃 호출·blocking 루프 등)이 없음이 확인됨 → Next 16/React 19 standalone
// 런타임의 미처리 비동기 에러를 stderr(→ podman logs)에 남겨 다음 발생 시 원인을 잡는다.
//
// register() 는 서버 부팅 시 1회 실행되며 Node·Edge 양쪽에서 호출된다.
// process 핸들러는 Node 런타임에서만 부착한다.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // unhandledRejection: 조용히 삼켜지던 rejection 을 로그로만 노출.
  // 크래시 동작은 바꾸지 않는다(현재 RestartCount=0 이라 부작용 없음). 먼저 관찰 후 필요 시 종료 추가.
  process.on("unhandledRejection", (reason) => {
    console.error(
      `[instrumentation] ${new Date().toISOString()} unhandledRejection:`,
      reason,
    );
  });

  // uncaughtException: 프로세스를 "정의되지 않은 상태"로 방치하면 그 자체가 hang 원인이 되므로,
  // 로그를 남긴 뒤 깨끗이 종료 → --restart=always + --health-on-failure 가 수십 초 내 자동 복구.
  process.on("uncaughtException", (err) => {
    console.error(
      `[instrumentation] ${new Date().toISOString()} uncaughtException:`,
      err,
    );
    process.exit(1);
  });
}
