// 프레임워크/런타임 레벨 silent death 가시화 (진단용).
// FE 가 "프로세스는 살아있는데 응답만 멈추는" hang 을 간헐적으로 겪는데 애플리케이션 코드에는
// 원인(서버측 무타임아웃 호출·blocking 루프 등)이 없음이 확인됨 → Next 16/React 19 standalone
// 런타임의 미처리 비동기 에러를 stderr(→ podman logs)에 남겨 다음 발생 시 원인을 잡는다.
//
// register() 는 서버 부팅 시 1회 실행되며 Node·Edge 양쪽에서 호출된다.
// Node 전용 process 핸들러는 별도 파일(instrumentation-node.ts)로 분리해 nodejs 런타임에서만
// 동적 import 한다 → Edge 번들이 process API 를 보지 않으므로 Turbopack Edge 경고가 뜨지 않는다.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
