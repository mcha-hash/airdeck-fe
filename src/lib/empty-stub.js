// pdfjs-dist 의 optional `canvas` import 를 빈 모듈로 매핑하기 위한 stub.
// Turbopack 의 resolveAlias 가 빈 객체 / false 직접 지원하지 않아 실제 파일이 필요.
// 사용처: next.config.ts 의 turbopack.resolveAlias.canvas 매핑.
module.exports = {};
