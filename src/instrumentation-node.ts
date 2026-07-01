// Node 런타임 전용 — process 레벨 핸들러 부착.
// instrumentation.ts 에서 NEXT_RUNTIME === "nodejs" 일 때만 동적 import 되므로,
// Edge 번들은 이 파일(및 process.on/exit)을 아예 보지 않는다 → Turbopack Edge 경고 소멸.
// (기존 instrumentation.ts 의 Node 핸들러를 동작 변경 없이 그대로 이동한 것)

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

// side-effect 전용 모듈이지만 top-level import/export 가 없으면 isolatedModules 가
// "모듈 아님"으로 판정해 동적 import 가 타입 에러가 난다 → 빈 export 로 모듈화.
export {};
